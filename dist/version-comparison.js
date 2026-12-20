// src/version-comparison.ts
import { panic, TaggedError } from "better-result";
import { folioAIBlockIdStability } from "./ai-edits/block-identity.js";
import {
  FolioDocxReviewer
} from "./ai-edits/headless.js";
import {
  alignFolioContentBlocks,
  alignFolioContentStructure,
  createFolioContentAlignmentWorkSession,
  exceedsFolioContentLcsBudget
} from "./compare/content-alignment.js";
import {
  compareAlignedFolioContent,
  createContentComparisonWorkSession,
  FolioContentInlinePresentationProjectionError
} from "./compare/content.js";
import {
  pairFolioDocumentStories
} from "./document-stories.js";
import {
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  isFolioDocumentPrivacyTransform,
  PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM
} from "./docx/metadataPrivacy.js";
var FOLIO_VERSION_COMPARISON_SCOPES = Object.freeze(["text", "formatting", "metadata"]);
var isFolioVersionComparisonScope = (value) => FOLIO_VERSION_COMPARISON_SCOPES.some((scope) => scope === value);
var InvalidFolioVersionComparisonOptionsErrorBase = TaggedError("InvalidFolioVersionComparisonOptionsError");

class InvalidFolioVersionComparisonOptionsError extends InvalidFolioVersionComparisonOptionsErrorBase {
}
var FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS = FOLIO_DOCUMENT_PRIVACY_TRANSFORMS;
var isFolioVersionComparisonPrivacyTransform = (value) => isFolioDocumentPrivacyTransform(value);
var INLINE_FORMAT_PROPERTIES = {
  bold: true,
  italic: true,
  underline: true,
  strike: true,
  fontFamily: true,
  fontSizePt: true,
  color: true
};
var PARAGRAPH_FORMAT_PROPERTIES = {
  indentation: true,
  styleId: true,
  outlineLevel: true,
  numbering: true,
  alignment: true,
  spacing: true
};
var exceedsLcsBudget = exceedsFolioContentLcsBudget;
var createLcsBudget = () => {
  const session = createFolioContentAlignmentWorkSession();
  return { remainingCells: session.remainingLcsCells };
};
var alignFolioBlocks = (baseBlocks, revisedBlocks, lcsBudget = createLcsBudget()) => {
  const workSession = createFolioContentAlignmentWorkSession({
    lcsCells: lcsBudget.remainingCells
  });
  const events = alignFolioBlocksInSession({
    baseBlocks,
    revisedBlocks,
    workSession
  });
  lcsBudget.remainingCells = workSession.remainingLcsCells;
  return events;
};
var alignFolioBlocksInSession = ({
  baseBlocks,
  revisedBlocks,
  workSession
}) => alignFolioContentBlocks(baseBlocks, revisedBlocks, {
  workSession,
  stableIdMismatch: "pair",
  idStability: folioAIBlockIdStability
});
var legacySegments = (segments) => segments.map(({ type, text }) => ({ type, text }));
var ownStringKeys = (value) => Object.keys(value);
var legacyFormattingProperties = (formatting) => {
  const properties = [];
  for (const property of ownStringKeys(PARAGRAPH_FORMAT_PROPERTIES)) {
    if (formatting.paragraph?.[property] !== undefined) {
      properties.push(property);
    }
  }
  for (const property of ownStringKeys(INLINE_FORMAT_PROPERTIES)) {
    if (formatting.ranges.some(({ formatting: range }) => range[property] !== undefined)) {
      properties.push(property);
    }
  }
  return properties;
};
var legacyVersionChangeProperties = ({
  blockProperties,
  formatting
}) => {
  const properties = [...blockProperties];
  if (formatting) {
    properties.push(...legacyFormattingProperties(formatting));
  }
  return properties;
};
var createSummaryCounts = () => ({
  added: 0,
  deleted: 0,
  modified: 0,
  formatChanged: 0,
  moved: 0,
  metadataChanged: 0,
  unchanged: 0
});
var addSummaryCounts = (target, source) => {
  target.added += source.added;
  target.deleted += source.deleted;
  target.modified += source.modified;
  target.formatChanged += source.formatChanged;
  target.moved += source.moved;
  target.metadataChanged += source.metadataChanged;
  target.unchanged += source.unchanged;
};
var excludedTextEventUnitCount = (event) => {
  switch (event.type) {
    case "unchanged":
    case "formatting":
    case "modified":
      return null;
    case "movedFrom":
      return 0;
    case "deleted":
    case "inserted":
    case "movedTo":
      return 1;
    case "split":
      return event.revisedBlocks.length;
    case "merge":
      return event.baseBlocks.length;
    default: {
      const unreachable = event;
      return panic("Unhandled scoped neutral comparison event", {
        event: unreachable
      });
    }
  }
};
var compareStoryBlocks = ({
  baseStory,
  revisedStory,
  baseBlocks,
  revisedBlocks,
  firstMoveGroupId,
  includeText,
  includeFormatting,
  workSession
}) => {
  const steps = alignFolioContentStructure({
    baseBlocks,
    revisedBlocks,
    workSession: workSession.alignment,
    stableIdMismatch: "pair",
    idStability: folioAIBlockIdStability
  });
  const compared = compareAlignedFolioContent({
    baseBlocks,
    revisedBlocks,
    steps,
    workSession,
    idStability: folioAIBlockIdStability,
    maxChanges: Number.MAX_SAFE_INTEGER
  });
  if (compared.isErr()) {
    if (compared.error instanceof FolioContentInlinePresentationProjectionError) {
      return panic("Version comparison requires an alignable inline formatting projection", {
        cause: compared.error
      });
    }
    return panic("A version comparison exceeded an unreachable internal result limit", {
      cause: compared.error
    });
  }
  const changes = [];
  const counts = createSummaryCounts();
  const baseBlockById = new Map;
  if (!includeText && includeFormatting) {
    for (const block of baseBlocks) {
      baseBlockById.set(block.id, block);
    }
  }
  const baseHandle = (block) => {
    if (!baseStory) {
      return panic("A neutral comparison event requires a base story handle");
    }
    return { story: baseStory, blockId: block.id };
  };
  const revisedHandle = (block) => {
    if (!revisedStory) {
      return panic("A neutral comparison event requires a revised story handle");
    }
    return { story: revisedStory, blockId: block.id };
  };
  const addModified = ({
    baseBlock,
    revisedBlock,
    segments,
    blockProperties,
    formatting
  }) => {
    const changedProperties = legacyVersionChangeProperties({
      blockProperties,
      formatting: includeFormatting ? formatting : undefined
    });
    counts.modified++;
    changes.push({
      type: "modified",
      blockId: revisedBlock.id,
      kind: revisedBlock.kind,
      segments: legacySegments(segments),
      ...changedProperties.length > 0 && { changedProperties },
      baseHandle: baseHandle(baseBlock),
      revisedHandle: revisedHandle(revisedBlock)
    });
  };
  const addFormattingOrUnchanged = ({
    baseBlock,
    revisedBlock,
    formatting
  }) => {
    const changedProperties = includeFormatting && formatting ? legacyFormattingProperties(formatting) : [];
    if (changedProperties.length === 0) {
      counts.unchanged++;
      return;
    }
    counts.formatChanged++;
    changes.push({
      type: "formatChanged",
      blockId: revisedBlock.id,
      kind: revisedBlock.kind,
      text: revisedBlock.text,
      changedProperties,
      baseHandle: baseHandle(baseBlock),
      revisedHandle: revisedHandle(revisedBlock)
    });
  };
  const addDeleted = (block) => {
    counts.deleted++;
    changes.push({
      type: "deleted",
      blockId: block.id,
      kind: block.kind,
      text: block.text,
      baseHandle: baseHandle(block)
    });
  };
  const addInserted = (block) => {
    counts.added++;
    changes.push({
      type: "added",
      blockId: block.id,
      kind: block.kind,
      text: block.text,
      revisedHandle: revisedHandle(block)
    });
  };
  for (const event of compared.value.events) {
    if (!includeText && includeFormatting && event.type === "movedTo" && event.formatting) {
      const baseBlock = baseBlockById.get(event.baseBlockId);
      if (!baseBlock) {
        return panic("A moved comparison event requires its base block", {
          blockId: event.baseBlockId
        });
      }
      addFormattingOrUnchanged({
        baseBlock,
        revisedBlock: event.revisedBlocks[0],
        formatting: event.formatting
      });
      continue;
    }
    if (!includeText) {
      const excludedUnitCount = excludedTextEventUnitCount(event);
      if (excludedUnitCount !== null) {
        counts.unchanged += excludedUnitCount;
        continue;
      }
    }
    switch (event.type) {
      case "unchanged":
        counts.unchanged++;
        break;
      case "formatting":
        addFormattingOrUnchanged({
          baseBlock: event.baseBlocks[0],
          revisedBlock: event.revisedBlocks[0],
          formatting: event.formatting
        });
        break;
      case "modified": {
        const baseBlock = event.baseBlocks[0];
        const revisedBlock = event.revisedBlocks[0];
        if (includeText && (baseBlock.text !== revisedBlock.text || event.changedProperties.length)) {
          addModified({
            baseBlock,
            revisedBlock,
            segments: event.segments,
            blockProperties: event.changedProperties,
            formatting: event.formatting
          });
          break;
        }
        addFormattingOrUnchanged({
          baseBlock,
          revisedBlock,
          formatting: event.formatting
        });
        break;
      }
      case "deleted":
        addDeleted(event.baseBlocks[0]);
        break;
      case "inserted":
        addInserted(event.revisedBlocks[0]);
        break;
      case "movedFrom": {
        const block = event.baseBlocks[0];
        changes.push({
          type: "movedFrom",
          blockId: block.id,
          kind: block.kind,
          text: block.text,
          moveGroupId: firstMoveGroupId + event.moveId - 1,
          baseHandle: baseHandle(block)
        });
        break;
      }
      case "movedTo": {
        const block = event.revisedBlocks[0];
        const changedProperties = legacyVersionChangeProperties({
          blockProperties: event.changedProperties ?? [],
          formatting: includeFormatting ? event.formatting : undefined
        });
        changes.push({
          type: "movedTo",
          blockId: block.id,
          kind: block.kind,
          text: block.text,
          moveGroupId: firstMoveGroupId + event.moveId - 1,
          ...event.segments && { segments: legacySegments(event.segments) },
          ...changedProperties.length > 0 && { changedProperties },
          revisedHandle: revisedHandle(block)
        });
        counts.moved++;
        break;
      }
      case "split": {
        const baseBlock = event.baseBlocks[0];
        const [firstRevised, secondRevised] = event.revisedBlocks;
        addModified({
          baseBlock,
          revisedBlock: firstRevised,
          segments: workSession.diffText(baseBlock.text, firstRevised.text),
          blockProperties: [],
          formatting: undefined
        });
        addInserted(secondRevised);
        break;
      }
      case "merge": {
        const [firstBase, secondBase] = event.baseBlocks;
        const revisedBlock = event.revisedBlocks[0];
        addModified({
          baseBlock: firstBase,
          revisedBlock,
          segments: workSession.diffText(firstBase.text, revisedBlock.text),
          blockProperties: [],
          formatting: undefined
        });
        addDeleted(secondBase);
        break;
      }
      default: {
        const unreachable = event;
        panic("Unhandled neutral content comparison event", {
          event: unreachable
        });
      }
    }
  }
  return { baseStory, revisedStory, changes, summaryCounts: counts };
};
var DEFAULT_COMPARISON_SCOPES = Object.freeze([
  "text",
  "formatting"
]);
var resolveComparisonScopes = (options) => {
  const include = options.include ?? DEFAULT_COMPARISON_SCOPES;
  if (include.length === 0 || include.some((scope) => !isFolioVersionComparisonScope(scope))) {
    throw new InvalidFolioVersionComparisonOptionsError({
      message: "Version comparison requires at least one recognized scope",
      option: "include",
      receivedValue: include
    });
  }
  return new Set(include);
};
var resolvePrivacyTransforms = (transforms) => {
  if (!Array.isArray(transforms) || transforms.some((transform) => !isFolioVersionComparisonPrivacyTransform(transform))) {
    throw new InvalidFolioVersionComparisonOptionsError({
      message: "Version comparison received an unrecognized privacy transform",
      option: "privacy.transforms",
      receivedValue: transforms
    });
  }
  const requested = new Set(transforms);
  return FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS.filter((transform) => requested.has(transform));
};
var applyFolioVersionDiffPrivacy = (diff, options) => {
  const requestedTransforms = resolvePrivacyTransforms(options.transforms);
  const appliedTransformSet = new Set([
    ...diff.privacyReport.appliedTransforms,
    ...requestedTransforms
  ]);
  const appliedTransforms = FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS.filter((transform) => appliedTransformSet.has(transform));
  const removedPropertySet = new Set;
  for (const transform of appliedTransforms) {
    for (const property of PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM[transform]) {
      removedPropertySet.add(property);
    }
  }
  const actuallyRemovedPropertySet = new Set([
    ...diff.privacyReport.removedMetadataProperties,
    ...diff.metadataChanges.filter(({ property }) => removedPropertySet.has(property)).map(({ property }) => property)
  ]);
  const removedMetadataProperties = FOLIO_DOCUMENT_METADATA_PROPERTIES.filter((property) => actuallyRemovedPropertySet.has(property));
  const metadataChanges = diff.metadataChanges.filter(({ property }) => !removedPropertySet.has(property));
  return {
    ...diff,
    metadataChanges,
    privacyReport: { appliedTransforms, removedMetadataProperties },
    summaryCounts: {
      ...diff.summaryCounts,
      metadataChanged: metadataChanges.length
    }
  };
};
var normalizeMetadataValue = (properties, property) => {
  const value = properties?.[property];
  return value instanceof Date ? value.toISOString() : value ?? null;
};
var compareMetadata = (base, revised) => {
  const changes = [];
  for (const property of FOLIO_DOCUMENT_METADATA_PROPERTIES) {
    const baseValue = normalizeMetadataValue(base, property);
    const revisedValue = normalizeMetadataValue(revised, property);
    if (baseValue !== revisedValue) {
      changes.push({ property, baseValue, revisedValue });
    }
  }
  return changes;
};
var compareDocxVersions = async (base, revised, options = {}) => {
  const scopes = resolveComparisonScopes(options);
  const reviewerOptions = options.session === undefined ? {} : { session: options.session };
  const [baseReviewer, revisedReviewer] = await Promise.all([
    FolioDocxReviewer.fromBuffer(base, reviewerOptions),
    FolioDocxReviewer.fromBuffer(revised, reviewerOptions)
  ]);
  const changes = [];
  const stories = [];
  const counts = createSummaryCounts();
  const baseStories = baseReviewer.listStories().map(({ handle }) => handle);
  const revisedStories = revisedReviewer.listStories().map(({ handle }) => handle);
  let nextMoveGroupId = 1;
  const comparisonWorkSession = createContentComparisonWorkSession();
  for (const pair of pairFolioDocumentStories(baseStories, revisedStories)) {
    const baseBlocks = pair.baseStory ? baseReviewer.readReviewedStory({
      story: pair.baseStory,
      view: "final"
    })?.snapshot.blocks ?? [] : [];
    const revisedBlocks = pair.revisedStory ? revisedReviewer.readReviewedStory({
      story: pair.revisedStory,
      view: "final"
    })?.snapshot.blocks ?? [] : [];
    const storyDiff = compareStoryBlocks({
      ...pair,
      baseBlocks,
      revisedBlocks,
      firstMoveGroupId: nextMoveGroupId,
      includeText: scopes.has("text"),
      includeFormatting: scopes.has("formatting"),
      workSession: comparisonWorkSession
    });
    stories.push(storyDiff);
    for (const change of storyDiff.changes) {
      changes.push(change);
    }
    addSummaryCounts(counts, storyDiff.summaryCounts);
    nextMoveGroupId += storyDiff.summaryCounts.moved;
  }
  const metadataChanges = scopes.has("metadata") ? compareMetadata(baseReviewer.getDocumentProperties(), revisedReviewer.getDocumentProperties()) : [];
  counts.metadataChanged = metadataChanges.length;
  const diff = {
    changes,
    stories,
    metadataChanges,
    privacyReport: {
      appliedTransforms: [],
      removedMetadataProperties: []
    },
    summaryCounts: counts
  };
  return options.privacy ? applyFolioVersionDiffPrivacy(diff, options.privacy) : diff;
};
export {
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS,
  FOLIO_VERSION_COMPARISON_SCOPES,
  InvalidFolioVersionComparisonOptionsError,
  alignFolioBlocks,
  alignFolioBlocksInSession,
  applyFolioVersionDiffPrivacy,
  compareDocxVersions,
  exceedsLcsBudget,
  isFolioVersionComparisonPrivacyTransform,
  isFolioVersionComparisonScope
};
