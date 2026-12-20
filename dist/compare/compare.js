// src/compare/compare.ts
import { panic, Result } from "better-result";
import { Fragment } from "prosemirror-model";
import {
  COMPARISON_STORY_CONTENT,
  getFolioDocxComparisonAccess,
  openComparisonReviewer
} from "../ai-edits/headless.js";
import {
  noteReferenceOf,
  withComparisonNoteReferenceEdits
} from "../ai-edits/note-references.js";
import {
  alignedNoteReferenceLabels,
  detachFolioAIEditSnapshotExternalHyperlinks,
  numberingReferenceKeysOf,
  relabelFolioAIEditSnapshotNoteReferences,
  sourceDocumentOf,
  storyTablesOf
} from "../ai-edits/snapshot.js";
import { projectTableGeometry } from "../ai-edits/table-geometry.js";
import {
  tableTemplateCanCrossPackageLosslessly
} from "../ai-edits/table-template.js";
import {
  createScopedWordDiffOptions
} from "../ai-edits/word-diff.js";
import { FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION } from "../document-operations.js";
import { pairFolioDocumentStories } from "../document-stories.js";
import { isAltChunkMarkup } from "../docx/altChunk.js";
import {
  isOpaqueNestedRowMarkup,
  opaqueRevisionCarrierName
} from "../docx/opaqueCarrier.js";
import { sectionReferenceHistory } from "../docx/sectionReferenceHistory.js";
import { sameCanonicalInlinePresentation } from "../internal/compare/inline-presentation.js";
import { revisionIdSeedAbove } from "../prosemirror/plugins/revisionIds.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { createContentComparisonWorkSession } from "./content.js";
import {
  finalSectionAgrees,
  rendersAsAbsentReference,
  unionReferences
} from "./headerFooterPresence.js";
import { importStyleClosureWithNumbering } from "./import-style-closure.js";
import { describeInlineAtomRefusal } from "./inline-atoms-model.js";
import { MISSING_NOTE_DETAIL, sameInlineAtoms } from "./inline-atoms.js";
import { authoredInlineProvenanceDifference } from "./inline-provenance.js";
import { alignNoteIdentities } from "./note-alignment.js";
import {
  planStoryCompare
} from "./plan.js";
import { withFixedPackageDates } from "./reproducible-package.js";
import { compareSectionBoundaryProperties } from "./section-boundary-properties.js";
import {
  CompareDocxApplyError,
  CompareDocxFinalParagraphMarkError,
  CompareDocxOperationLimitError,
  compareDocxParseError,
  CompareDocxRoundTripError,
  compareDocxSerializeError,
  InvalidCompareDocxOptionsError
} from "./types.js";
import {
  classifyGeometryMismatch,
  classifyProjectionMismatch,
  revisedFinalParagraphMarks
} from "./verification.js";
var MAX_COMPARE_OPERATIONS = 1e4;
var parseSide = async (buffer, { side, author, session }) => await Result.tryPromise({
  try: async () => await openComparisonReviewer(buffer, {
    author,
    ...session === undefined ? {} : { session }
  }),
  catch: (cause) => compareDocxParseError(side, cause)
});
var snapshotContainsUnsupportedCarrier = (snapshot) => {
  let found = false;
  sourceDocumentOf(snapshot).descendants((node) => {
    if (node.type.name === "preservedBlock") {
      const xml = node.attrs["xml"];
      if (typeof xml === "string" && (isAltChunkMarkup(xml) || opaqueRevisionCarrierName(xml) !== undefined || isOpaqueNestedRowMarkup(xml))) {
        found = true;
      }
    }
    const preserved = node.attrs["_preserved"];
    if (preserved !== null && typeof preserved === "object" && "children" in preserved) {
      const children = preserved.children;
      if (!Array.isArray(children)) {
        return;
      }
      for (const child of children) {
        if (child === null || typeof child !== "object" || !("xml" in child)) {
          continue;
        }
        const xml = child.xml;
        if (typeof xml === "string" && (opaqueRevisionCarrierName(xml) !== undefined || isOpaqueNestedRowMarkup(xml))) {
          found = true;
        }
      }
    }
  });
  return found;
};
var formattingRoundTripFailure = ({
  invariant,
  story,
  changes,
  actualBlocks,
  expectedBlocks,
  expectedBlockId
}) => {
  const expectedIndexById = new Map(expectedBlocks.map(({ id }, index) => [id, index]));
  const checkedExpectedIds = new Set;
  for (const change of changes) {
    if (change.kind !== "format") {
      continue;
    }
    const expectedId = expectedBlockId(change);
    if (checkedExpectedIds.has(expectedId)) {
      continue;
    }
    checkedExpectedIds.add(expectedId);
    const expectedIndex = expectedIndexById.get(expectedId) ?? -1;
    const expected = expectedBlocks.at(expectedIndex);
    const actual = actualBlocks.at(expectedIndex);
    if (expectedIndex === -1 || !actual || !expected) {
      return {
        invariant,
        cause: "inline-formatting",
        story,
        detail: "a text-equal aligned block could not be projected for formatting verification"
      };
    }
    if (!sameCanonicalInlinePresentation(actual, expected)) {
      return {
        invariant,
        cause: "inline-formatting",
        story,
        detail: "supported inline formatting differs in a text-equal aligned block"
      };
    }
  }
  return null;
};
var numberingKey = ({
  numId,
  level
}) => `${String(numId)}:${String(level)}`;
var sameNumbering = (left, right) => left.format === right.format && left.levelText === right.levelText && left.start === right.start;
var compareNumbering = (base, target, referenced) => {
  const baseLevels = new Map(base.readNumberingDefinitions().map((level) => [numberingKey(level), level]));
  const targetLevels = new Map(target.readNumberingDefinitions().map((level) => [numberingKey(level), level]));
  const changes = [];
  for (const [key, before] of baseLevels) {
    if (!referenced.has(key)) {
      continue;
    }
    const after = targetLevels.get(key) ?? null;
    if (after === null || !sameNumbering(before, after)) {
      changes.push({
        kind: "numbering",
        numId: before.numId,
        level: before.level,
        before,
        after
      });
    }
  }
  for (const [key, after] of targetLevels) {
    if (referenced.has(key) && !baseLevels.has(key)) {
      changes.push({
        kind: "numbering",
        numId: after.numId,
        level: after.level,
        before: null,
        after
      });
    }
  }
  return changes.toSorted((left, right) => left.numId - right.numId || left.level - right.level);
};
var withoutSectionChangeHistory = ({
  propertyChanges: _propertyChanges,
  ...properties
}) => properties;
var sectionRelationshipMap = (pairs) => {
  const mapped = new Map;
  for (const { baseStory, targetStory } of pairs) {
    if (baseStory.type !== "header" && baseStory.type !== "footer" || targetStory.type !== "header" && targetStory.type !== "footer" || baseStory.type !== targetStory.type) {
      continue;
    }
    mapped.set(targetStory.relationshipId, baseStory.relationshipId);
  }
  return mapped;
};
var remapSectionReferences = (references, relationshipIds) => {
  if (references === undefined)
    return;
  const remapped = [];
  for (const reference of references) {
    const relationshipId = relationshipIds.get(reference.rId);
    if (relationshipId === undefined)
      return null;
    remapped.push({ ...reference, rId: relationshipId });
  }
  return remapped;
};
var wordSectionReferences = ({
  current,
  targetHeaders,
  targetFooters,
  admits
}) => {
  if (admits === undefined)
    return canonicalJson(targetHeaders) === canonicalJson(current.headerReferences) && canonicalJson(targetFooters) === canonicalJson(current.footerReferences) ? {
      headerReferences: current.headerReferences,
      footerReferences: current.footerReferences
    } : null;
  const headerReferences = unionReferences({
    kind: "header",
    base: current.headerReferences,
    target: targetHeaders,
    admits
  });
  const footerReferences = unionReferences({
    kind: "footer",
    base: current.footerReferences,
    target: targetFooters,
    admits
  });
  return headerReferences === null || footerReferences === null ? null : { headerReferences, footerReferences };
};
var withReferences = (properties, { headerReferences, footerReferences }) => {
  const {
    headerReferences: _headers,
    footerReferences: _footers,
    ...rest
  } = properties;
  return {
    ...rest,
    ...headerReferences !== undefined && { headerReferences },
    ...footerReferences !== undefined && { footerReferences }
  };
};
var safelyStageSectionProperties = ({
  current,
  target,
  relationshipIds,
  revisionFormat,
  admits
}) => {
  const targetHeaders = remapSectionReferences(target.headerReferences, relationshipIds);
  const targetFooters = remapSectionReferences(target.footerReferences, relationshipIds);
  if (targetHeaders === null || targetFooters === null || target.printerSettingsRelationshipId !== current.printerSettingsRelationshipId) {
    return null;
  }
  const kept = revisionFormat === "word" ? wordSectionReferences({ current, targetHeaders, targetFooters, admits }) : { headerReferences: targetHeaders, footerReferences: targetFooters };
  if (kept === null)
    return null;
  const safeTarget = withReferences({
    ...withoutSectionChangeHistory(target),
    ...current.printerSettingsRelationshipId !== undefined && {
      printerSettingsRelationshipId: current.printerSettingsRelationshipId
    }
  }, kept);
  if (revisionFormat !== "word")
    return {
      previous: withoutSectionChangeHistory(current),
      target: safeTarget
    };
  const previous = withReferences(withoutSectionChangeHistory(current), kept);
  const named = canonicalJson(kept.headerReferences) !== canonicalJson(current.headerReferences) || canonicalJson(kept.footerReferences) !== canonicalJson(current.footerReferences);
  return named ? { previous, target: safeTarget, references: kept } : { previous, target: safeTarget };
};
var acceptedFinalSection = ({
  base,
  target,
  relationshipIds
}) => {
  const headerReferences = remapSectionReferences(target.headerReferences, relationshipIds);
  const footerReferences = remapSectionReferences(target.footerReferences, relationshipIds);
  if (headerReferences === null || footerReferences === null)
    return null;
  const { printerSettingsRelationshipId: _printerSettings, ...properties } = withoutSectionChangeHistory(target);
  return withReferences({
    ...properties,
    ...base?.printerSettingsRelationshipId !== undefined && {
      printerSettingsRelationshipId: base.printerSettingsRelationshipId
    }
  }, { headerReferences, footerReferences });
};
var stageInsertedSectionProperties = ({
  target,
  relationshipIds
}) => {
  if (target.printerSettingsRelationshipId !== undefined)
    return null;
  const headers = remapSectionReferences(target.headerReferences, relationshipIds);
  const footers = remapSectionReferences(target.footerReferences, relationshipIds);
  if (headers === null || footers === null)
    return null;
  return {
    ...withoutSectionChangeHistory(target),
    ...headers !== undefined && { headerReferences: headers },
    ...footers !== undefined && { footerReferences: footers }
  };
};
var compareFinalSectionProperties = ({
  base,
  target,
  baseDocument,
  targetDocument,
  pairs,
  revisionFormat
}) => {
  if (base === undefined && target === undefined)
    return { status: "same" };
  const comparedBase = base ?? {};
  const comparedTarget = target ?? {};
  if (comparedBase.propertyChanges !== undefined || comparedTarget.propertyChanges !== undefined) {
    return {
      status: "unsupported",
      detail: "input final section already carries tracked changes"
    };
  }
  const relationshipIds = sectionRelationshipMap(pairs);
  const targetRelationshipOf = new Map([...relationshipIds].map(([targetId, baseId]) => [baseId, targetId]));
  const admits = ({ side, slot, relationshipId }) => {
    const absent = side === "base" ? {
      document: targetDocument,
      section: comparedTarget,
      relationshipId: targetRelationshipOf.get(relationshipId)
    } : { document: baseDocument, section: comparedBase, relationshipId };
    return absent.relationshipId !== undefined && rendersAsAbsentReference({
      document: absent.document,
      section: absent.section,
      slot,
      relationshipId: absent.relationshipId,
      styles: baseDocument
    });
  };
  const staged = safelyStageSectionProperties({
    current: comparedBase,
    target: comparedTarget,
    relationshipIds,
    revisionFormat,
    admits
  });
  if (!staged)
    return {
      status: "unsupported",
      detail: "final section relationship references differ"
    };
  const references = staged.references === undefined ? {} : { references: staged.references };
  return canonicalJson(staged.previous) === canonicalJson(staged.target) ? { status: "same", ...references } : {
    status: "stage",
    previous: staged.previous,
    target: staged.target,
    ...references
  };
};
var parseComparison = async (base, target, options) => {
  const revisionFormat = options.revisionFormat ?? "word";
  if (revisionFormat !== "word" && revisionFormat !== "folio-exact") {
    return Result.err(new InvalidCompareDocxOptionsError({
      message: "revisionFormat must be word or folio-exact.",
      option: "revisionFormat",
      receivedValue: revisionFormat
    }));
  }
  const packageDate = new Date(options.timestamp);
  if (Number.isNaN(packageDate.getTime())) {
    return Result.err(new InvalidCompareDocxOptionsError({
      message: "timestamp must be a date the package can be stamped with.",
      option: "timestamp",
      receivedValue: options.timestamp
    }));
  }
  const aligned = await alignNoteIdentities(base, target);
  if (aligned.isErr()) {
    return Result.err(aligned.error);
  }
  const notesAligned = aligned.value;
  const baseParse = await parseSide(notesAligned.base, {
    side: "base",
    author: options.author,
    session: options.session
  });
  if (baseParse.isErr()) {
    return Result.err(baseParse.error);
  }
  const targetParse = await parseSide(notesAligned.target, {
    side: "target",
    author: options.author,
    session: options.session
  });
  if (targetParse.isErr()) {
    return Result.err(targetParse.error);
  }
  const reviewer = baseParse.value;
  const targetReviewer = targetParse.value;
  const baseProjection = getFolioDocxComparisonAccess(reviewer).projectStories("with-revision-census");
  const targetProjection = getFolioDocxComparisonAccess(targetReviewer).projectStories("without-revision-census");
  const baseStories = [];
  const targetStories = [];
  const baseSnapshots = new Map;
  const targetSnapshots = new Map;
  for (const { handle, snapshot } of baseProjection.stories) {
    baseStories.push(handle);
    baseSnapshots.set(handle, snapshot);
  }
  for (const { handle, snapshot } of targetProjection.stories) {
    targetStories.push(handle);
    targetSnapshots.set(handle, snapshot);
  }
  const pairs = [];
  const importedHeaderFooterTargetSnapshots = new Set;
  const unsupported = [];
  const referencedNumberingLevels = new Set;
  let terminalTableCarrierStaged = false;
  const collectNumberingReferences = (snapshot) => {
    if (!snapshot) {
      return;
    }
    for (const referenceKey of numberingReferenceKeysOf(snapshot)) {
      referencedNumberingLevels.add(referenceKey);
    }
  };
  for (const storyPair of pairFolioDocumentStories(baseStories, targetStories)) {
    let { baseStory, revisedStory: targetStory } = storyPair;
    let targetHeaderFooterWasImported = false;
    let targetHeaderFooterNeedsExternalHyperlinkRebinding = false;
    if (!baseStory && targetStory && (targetStory.type === "header" || targetStory.type === "footer")) {
      baseStory = await getFolioDocxComparisonAccess(reviewer).createComparisonHeaderFooter({
        source: targetReviewer,
        story: targetStory,
        receives: COMPARISON_STORY_CONTENT.SOURCE
      });
      if (baseStory) {
        targetHeaderFooterWasImported = true;
        targetHeaderFooterNeedsExternalHyperlinkRebinding = true;
        baseSnapshots.set(baseStory, reviewer.snapshotStory(baseStory));
      }
    }
    if (!targetStory && baseStory && revisionFormat === "folio-exact" && (baseStory.type === "header" || baseStory.type === "footer")) {
      continue;
    }
    if (!targetStory && baseStory && (baseStory.type === "header" || baseStory.type === "footer")) {
      targetStory = await getFolioDocxComparisonAccess(targetReviewer).createComparisonHeaderFooter({
        source: reviewer,
        story: baseStory,
        receives: COMPARISON_STORY_CONTENT.NONE
      });
      if (targetStory) {
        targetHeaderFooterNeedsExternalHyperlinkRebinding = true;
        targetSnapshots.set(targetStory, targetReviewer.snapshotStory(targetStory));
      }
    }
    if (!baseStory) {
      if (!targetStory) {
        panic("A story pair contained neither a base nor a target story");
      }
      collectNumberingReferences(targetSnapshots.get(targetStory));
      unsupported.push({
        reason: "story-missing-in-base",
        baseStory: null,
        targetStory
      });
      continue;
    }
    if (!targetStory) {
      collectNumberingReferences(baseSnapshots.get(baseStory));
      unsupported.push({
        reason: "story-missing-in-target",
        baseStory,
        targetStory: null
      });
      continue;
    }
    let baseSnapshot = baseSnapshots.get(baseStory);
    let targetSnapshot = targetSnapshots.get(targetStory);
    collectNumberingReferences(baseSnapshot);
    collectNumberingReferences(targetSnapshot);
    if (!baseSnapshot || !targetSnapshot) {
      unsupported.push({
        reason: "story-not-editable",
        baseStory,
        targetStory
      });
      continue;
    }
    if (snapshotContainsUnsupportedCarrier(baseSnapshot) || snapshotContainsUnsupportedCarrier(targetSnapshot)) {
      unsupported.push({
        reason: "unsupported-content",
        baseStory,
        targetStory
      });
      continue;
    }
    const rawBaseSnapshot = baseSnapshot;
    if (revisionFormat === "folio-exact" && baseStory.type === "main" && getFolioDocxComparisonAccess(reviewer).stageTerminalTableReviewCarrier(sourceDocumentOf(targetSnapshot))) {
      const staged = reviewer.snapshotStory(baseStory);
      if (!staged) {
        panic("A staged terminal-table carrier lost the main story snapshot");
      }
      baseSnapshot = staged;
      baseSnapshots.set(baseStory, staged);
      terminalTableCarrierStaged = true;
    }
    if (targetHeaderFooterNeedsExternalHyperlinkRebinding) {
      const detached = detachFolioAIEditSnapshotExternalHyperlinks(targetSnapshot);
      if (!detached) {
        unsupported.push({
          reason: "story-not-editable",
          baseStory,
          targetStory
        });
        continue;
      }
      targetSnapshot = detached;
      targetSnapshots.set(targetStory, targetSnapshot);
    }
    if (targetHeaderFooterWasImported)
      importedHeaderFooterTargetSnapshots.add(targetSnapshot);
    pairs.push({
      baseStory,
      targetStory,
      baseSnapshot,
      ...terminalTableCarrierStaged && rawBaseSnapshot !== baseSnapshot && { rawBaseSnapshot },
      targetSnapshot
    });
  }
  const targetNumIds = new Set(getFolioDocxComparisonAccess(targetReviewer).numberingDefinitions()?.nums.map(({ numId }) => numId) ?? []);
  const targetNumberingReferences = pairs.flatMap(({ targetSnapshot }) => targetSnapshot.blocks.flatMap((block) => {
    switch (block.kind) {
      case "diagnostic":
        return [];
      case "paragraph":
      case "heading":
      case "listItem": {
        const stated = block.statedNumbering.kind === "reference" && targetNumIds.has(block.statedNumbering.numId) ? [
          {
            numId: block.statedNumbering.numId,
            level: block.statedNumbering.ilvl ?? 0
          }
        ] : [];
        return block.listReference ? [block.listReference, ...stated] : stated;
      }
      default: {
        const unreachable = block;
        return panic("Unhandled comparison block kind", {
          block: unreachable
        });
      }
    }
  }));
  const numberingChanges = compareNumbering(reviewer, targetReviewer, referencedNumberingLevels);
  const resources = importStyleClosureWithNumbering({
    destination: reviewer,
    source: targetReviewer,
    snapshots: pairs.map(({ targetSnapshot }) => targetSnapshot),
    importedHeaderFooterSnapshots: [...importedHeaderFooterTargetSnapshots],
    numberingReferences: targetNumberingReferences
  });
  const { styleImport, numberingStage } = resources;
  const comparisonPairs = pairs.map(({ baseStory, targetStory, baseSnapshot, rawBaseSnapshot }, index) => ({
    baseStory,
    targetStory,
    baseSnapshot,
    rawBaseSnapshot: rawBaseSnapshot ?? baseSnapshot,
    targetSnapshot: resources.snapshots.at(index) ?? panic("A comparison resource import lost its snapshot")
  }));
  const finalSectionComparison = compareFinalSectionProperties({
    base: getFolioDocxComparisonAccess(reviewer).finalSectionProperties(),
    target: getFolioDocxComparisonAccess(targetReviewer).finalSectionProperties(),
    baseDocument: reviewer.toDocument(),
    targetDocument: targetReviewer.toDocument(),
    pairs: comparisonPairs,
    revisionFormat
  });
  return Result.ok({
    granularity: options.granularity ?? "word",
    revisionFormat,
    terminalTableCarrierStaged,
    baseBuffer: notesAligned.base,
    baseCarriedRevisions: baseProjection.revisions.present,
    reviewer,
    targetReviewer,
    revisionStamp: {
      date: options.timestamp,
      idSeed: revisionIdSeedAbove(baseProjection.revisions.ids)
    },
    packageDate,
    pairs: comparisonPairs,
    numberingChanges,
    numberingStage,
    finalSectionComparison,
    styleImportFailure: styleImport.status === "unalignable" ? styleImport.detail : undefined,
    targetStyleReferences: styleImport.status === "unalignable" ? undefined : {
      styleIdMap: styleImport.styleIdMap,
      ...styleImport.clearedStyleIds !== undefined && {
        clearedStyleIds: styleImport.clearedStyleIds
      }
    },
    unsupported
  });
};
var noteReferenceLabelsOf = (pair) => alignedNoteReferenceLabels(sourceDocumentOf(pair.baseSnapshot), sourceDocumentOf(pair.targetSnapshot));
var planCopiesNonPortableWholeTable = (pair, plan) => {
  const targetTables = new Map(storyTablesOf(pair.targetSnapshot).map(({ index, node }) => [index, node]));
  return plan.tableTemplates.some(({ targetRowIndex, targetTableIndex }) => {
    if (targetRowIndex !== undefined) {
      return false;
    }
    const table = targetTables.get(targetTableIndex);
    return table === undefined || !tableTemplateCanCrossPackageLosslessly(table);
  });
};
var planComparison = ({
  pairs
}) => {
  const planned = [];
  const workSession = createContentComparisonWorkSession();
  let remainingOperations = MAX_COMPARE_OPERATIONS;
  for (const pair of pairs) {
    const remainingLcsCells = workSession.alignment.remainingLcsCells;
    const remainingStructuralTokenLookups = workSession.alignment.remainingStructuralTokenLookups;
    const remainingMoveComparisons = workSession.remainingMoveComparisons;
    const remainingMoveTokenLookups = workSession.remainingMoveTokenLookups;
    const planningTarget = relabelFolioAIEditSnapshotNoteReferences(pair.targetSnapshot, noteReferenceLabelsOf(pair));
    let plan = planStoryCompare({
      story: pair.baseStory,
      baseSnapshot: pair.baseSnapshot,
      targetSnapshot: planningTarget,
      maxOperations: remainingOperations,
      wholeTableReplacement: "allow",
      workSession
    });
    if (plan && planCopiesNonPortableWholeTable(pair, plan)) {
      workSession.alignment.remainingLcsCells = remainingLcsCells;
      workSession.alignment.remainingStructuralTokenLookups = remainingStructuralTokenLookups;
      workSession.remainingMoveComparisons = remainingMoveComparisons;
      workSession.remainingMoveTokenLookups = remainingMoveTokenLookups;
      plan = planStoryCompare({
        story: pair.baseStory,
        baseSnapshot: pair.baseSnapshot,
        targetSnapshot: planningTarget,
        maxOperations: remainingOperations,
        wholeTableReplacement: "avoid",
        workSession
      });
    }
    if (plan === null) {
      return Result.err(new CompareDocxOperationLimitError({
        message: "The comparison needs more operations than the engine generates.",
        limit: MAX_COMPARE_OPERATIONS
      }));
    }
    planned.push({ pair, plan });
    remainingOperations -= plan.operations.length;
  }
  return Result.ok(planned);
};
var COMPARE_SKIP_DISPOSITION = {
  missingBlock: "fatal",
  changedBlock: "fatal",
  ambiguousFind: "fatal",
  missingFind: "fatal",
  unsupportedBlock: "unwritable",
  unsupportedMode: "fatal",
  atomicBatchRejected: "fatal",
  preconditionFailed: "fatal",
  staleRange: "fatal",
  emptyOperation: "unwritable",
  pendingParagraphPropertyChange: "unwritable",
  pendingParagraphMarkDeletion: "unwritable",
  pendingParagraphMarkInsertion: "unwritable",
  pendingTableInsertion: "unwritable",
  pendingTableChange: "unwritable",
  existingRevisionConflict: "unwritable",
  pendingRunPropertyChange: "unwritable",
  noopOperation: "unwritable",
  documentVersionMismatch: "fatal",
  documentNotEditable: "fatal",
  payloadDoesNotFit: "unwritable",
  overlappingOperation: "fatal",
  splitsCharacter: "unwritable",
  protectedReference: "unwritable",
  missingStyle: "fatal",
  missingNumbering: "fatal",
  invalidResult: "fatal",
  pendingDeletion: "unwritable",
  contentControlLock: "fatal"
};
var getCompareSkipDisposition = (reason) => COMPARE_SKIP_DISPOSITION[reason];
var resolveTableTemplates = (targetTables, requests, noteReferenceLabels) => {
  const templates = new Map;
  for (const { operationId, targetTableIndex, targetRowIndex } of requests) {
    const table = targetTables.get(targetTableIndex);
    if (!table) {
      continue;
    }
    if (targetRowIndex === undefined) {
      templates.set(operationId, table);
      continue;
    }
    const row = table.maybeChild(targetRowIndex);
    if (row) {
      templates.set(operationId, withNoteReferenceMarkers(row, noteReferenceLabels));
    }
  }
  return templates;
};
var withNoteReferenceMarkers = (node, labels) => {
  if (node.isText) {
    const reference = noteReferenceOf(node);
    const marker = reference === null ? undefined : labels.labelOf(reference);
    return marker === undefined ? node : node.type.schema.text(marker, node.marks);
  }
  if (node.isLeaf)
    return node;
  let changed = false;
  const children = [];
  node.forEach((child) => {
    const next = withNoteReferenceMarkers(child, labels);
    changed ||= next !== child;
    children.push(next);
  });
  return changed ? node.copy(Fragment.fromArray(children)) : node;
};
var applyComparison = ({
  reviewer,
  targetReviewer,
  revisionStamp,
  granularity,
  revisionFormat,
  terminalTableCarrierStaged,
  numberingChanges,
  numberingStage,
  finalSectionComparison,
  styleImportFailure,
  targetStyleReferences,
  pairs,
  unsupported
}, planned) => {
  const relationshipIds = sectionRelationshipMap(pairs);
  const baseNotes = new Set;
  for (const { baseStory } of [...pairs, ...unsupported]) {
    if (baseStory?.type === "footnote" || baseStory?.type === "endnote") {
      baseNotes.add(`${baseStory.type}:${String(baseStory.noteId)}`);
    }
  }
  const plannedOperationCount = planned.reduce((count, { plan }) => count + plan.operations.length, 0);
  const finalSectionReferences = finalSectionComparison.status === "unsupported" ? undefined : finalSectionComparison.references;
  const finalSectionOperationCount = (finalSectionComparison.status === "stage" ? 1 : 0) + (finalSectionReferences === undefined ? 0 : 1);
  if (plannedOperationCount + finalSectionOperationCount > MAX_COMPARE_OPERATIONS) {
    return Result.err(new CompareDocxOperationLimitError({
      message: "The comparison needs more operations than the engine generates.",
      limit: MAX_COMPARE_OPERATIONS
    }));
  }
  const comparisonAccess = getFolioDocxComparisonAccess(reviewer);
  const changes = [...numberingChanges];
  const failures = [];
  const appliedOperations = [];
  const skippedOperations = [];
  if (styleImportFailure !== undefined)
    failures.push({
      invariant: "accept-reproduces-target",
      cause: "style",
      story: { type: "main" },
      detail: styleImportFailure
    });
  const baseFinalSection = comparisonAccess.finalSectionProperties();
  const targetFinalSection = getFolioDocxComparisonAccess(targetReviewer).finalSectionProperties();
  const finalSectionReferencesNamed = finalSectionReferences !== undefined && comparisonAccess.writeFinalSectionReferences(finalSectionReferences);
  const finalSectionChanged = finalSectionComparison.status === "stage" && comparisonAccess.stageFinalSectionProperties({
    target: finalSectionComparison.target,
    previous: finalSectionComparison.previous,
    revision: revisionStamp
  });
  if (finalSectionChanged) {
    changes.push({
      kind: "section-properties",
      location: { story: { type: "main" } }
    });
  }
  if (finalSectionComparison.status === "unsupported") {
    failures.push({
      invariant: "accept-reproduces-target",
      cause: "section-properties",
      story: { type: "main" },
      detail: finalSectionComparison.detail
    });
  }
  let idSeed = revisionStamp.idSeed + (finalSectionChanged ? 1 : 0);
  if (numberingStage === "conflict") {
    failures.push({
      invariant: "accept-reproduces-target",
      cause: "list-level",
      story: { type: "main" },
      detail: "target numbering definitions cannot be imported without changing existing references"
    });
  }
  const folioRequirements = new Set;
  if (finalSectionChanged && finalSectionComparison.status === "stage" && sectionReferenceHistory(finalSectionComparison) !== undefined) {
    folioRequirements.add("section-reference-history");
  }
  if (terminalTableCarrierStaged) {
    folioRequirements.add("terminal-table-carrier");
  }
  let documentChanged = numberingStage === "staged" || finalSectionChanged || finalSectionReferencesNamed;
  let remainingProvenanceRanges = MAX_COMPARE_OPERATIONS - plannedOperationCount - finalSectionOperationCount;
  const wordDiff = createScopedWordDiffOptions({ granularity });
  const edited = [];
  for (const { pair, plan } of planned) {
    changes.push(...plan.changes);
    failures.push(...plan.verificationFailures);
    const rawBaseSnapshot = pair.rawBaseSnapshot ?? pair.baseSnapshot;
    const baseBeforeGeometry = projectTableGeometry(storyTablesOf(rawBaseSnapshot));
    const targetTables = new Map(storyTablesOf(pair.targetSnapshot).map(({ index, node }) => [index, node]));
    const afterGeometry = reviewer.matchStoryTableGeometry({
      story: pair.baseStory,
      targetTables,
      pairings: plan.tableGeometryPairings,
      revisionStamp: { date: revisionStamp.date, idSeed }
    });
    const geometryChanged = afterGeometry > idSeed;
    documentChanged ||= geometryChanged;
    idSeed = afterGeometry;
    if (plan.operations.length > 0) {
      const operationRevisionStamp = { date: revisionStamp.date, idSeed };
      const { applied, skipped, nextRevisionId } = withComparisonNoteReferenceEdits(() => reviewer.applyDocumentOperationsToStory({
        story: pair.baseStory,
        snapshot: pair.baseSnapshot,
        revisionStamp: operationRevisionStamp,
        wordDiff,
        batch: {
          version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
          mode: "tracked-changes",
          operations: plan.operations
        },
        tableTemplates: resolveTableTemplates(targetTables, plan.tableTemplates, noteReferenceLabelsOf(pair)),
        replacementBackground: "keep",
        undefinedReferences: "keep"
      }));
      if (nextRevisionId === undefined) {
        panic("The applier did not report where it left the revision-id counter", {
          story: pair.baseStory
        });
      }
      idSeed = nextRevisionId;
      documentChanged = true;
      appliedOperations.push(...applied);
      skippedOperations.push(...skipped);
      const refused = skipped.filter(({ reason }) => getCompareSkipDisposition(reason) === "fatal");
      if (refused.length > 0) {
        return Result.err(new CompareDocxApplyError({
          message: "Some derived operations were refused, so the result would not match the target.",
          skipped: refused
        }));
      }
    }
    const describedTargetIds = new Set;
    for (const change of plan.changes) {
      switch (change.kind) {
        case "insert":
        case "replace":
        case "move":
        case "merge":
        case "paragraph-format":
        case "format":
        case "run-format":
        case "inline-atom":
          describedTargetIds.add(change.targetBlockId);
          break;
        case "split":
        case "table-insert":
        case "table-row-insert":
        case "table-column-insert":
          for (const id of change.targetBlockIds)
            describedTargetIds.add(id);
          break;
        case "delete":
        case "section-properties":
        case "table-delete":
        case "table-row-delete":
        case "table-column-delete":
        case "numbering":
          break;
        default: {
          const unreachable = change;
          return panic("Unhandled comparison change", { change: unreachable });
        }
      }
    }
    const insertedContent = comparisonAccess.writeInsertedParagraphContent({
      story: pair.baseStory,
      targetReviewer,
      targetStory: pair.targetStory,
      targetSnapshot: pair.targetSnapshot,
      revisionStamp: { date: revisionStamp.date, idSeed },
      originalRevisionIdSeed: revisionStamp.idSeed,
      ...targetStyleReferences !== undefined && {
        styleReferences: targetStyleReferences
      }
    });
    idSeed = insertedContent.nextRevisionId;
    documentChanged ||= insertedContent.documentChanged;
    const atoms = comparisonAccess.matchInlineAtoms({
      story: pair.baseStory,
      targetReviewer,
      targetStory: pair.targetStory,
      targetSnapshot: pair.targetSnapshot,
      noteReferenceLabels: noteReferenceLabelsOf(pair),
      baseNotes,
      revisionStamp: { date: revisionStamp.date, idSeed },
      originalRevisionIdSeed: revisionStamp.idSeed,
      maxRanges: remainingProvenanceRanges
    });
    switch (atoms.status) {
      case "matched": {
        idSeed = atoms.nextRevisionId;
        remainingProvenanceRanges -= atoms.rangeCount;
        documentChanged ||= atoms.documentChanged;
        const changedAtomTargetIds = new Set(atoms.changedTargetBlockIds);
        for (const block of pair.targetSnapshot.blocks) {
          if (!changedAtomTargetIds.has(block.id) || describedTargetIds.has(block.id))
            continue;
          changes.push({
            kind: "inline-atom",
            location: {
              story: pair.baseStory,
              ...block.table ? { cell: block.table } : {}
            },
            targetBlockId: block.id,
            text: block.text
          });
        }
        break;
      }
      case "unalignable":
        failures.push({
          invariant: "accept-reproduces-target",
          cause: "inline-structure",
          story: pair.baseStory,
          detail: describeInlineAtomRefusal(atoms.refusal)
        });
        break;
      case "budget-exceeded":
        return Result.err(new CompareDocxOperationLimitError({
          message: "The comparison exceeds its inline presentation range budget.",
          limit: MAX_COMPARE_OPERATIONS
        }));
      default: {
        const unreachable = atoms;
        return panic("Unhandled inline atom projection result", {
          result: unreachable
        });
      }
    }
    const provenance = comparisonAccess.matchInlineProvenance({
      story: pair.baseStory,
      targetReviewer,
      targetStory: pair.targetStory,
      targetSnapshot: pair.targetSnapshot,
      revisionStamp: { date: revisionStamp.date, idSeed },
      originalRevisionIdSeed: revisionStamp.idSeed,
      maxRanges: remainingProvenanceRanges
    });
    switch (provenance.status) {
      case "matched": {
        idSeed = provenance.nextRevisionId;
        remainingProvenanceRanges -= provenance.rangeCount;
        documentChanged ||= provenance.documentChanged;
        const changedTargetIds = new Set(provenance.changedTargetBlockIds);
        for (const block of pair.targetSnapshot.blocks) {
          if (!changedTargetIds.has(block.id) || describedTargetIds.has(block.id))
            continue;
          changes.push({
            kind: "run-format",
            location: {
              story: pair.baseStory,
              ...block.table ? { cell: block.table } : {}
            },
            targetBlockId: block.id,
            text: block.text
          });
        }
        break;
      }
      case "unalignable":
        failures.push({
          invariant: "accept-reproduces-target",
          cause: "inline-formatting",
          story: pair.baseStory,
          detail: provenance.detail ?? "authored run properties could not be aligned to the revised content"
        });
        break;
      case "budget-exceeded":
        return Result.err(new CompareDocxOperationLimitError({
          message: "The comparison exceeds its inline presentation range budget.",
          limit: MAX_COMPARE_OPERATIONS
        }));
      default: {
        const unreachable = provenance;
        return panic("Unhandled authored inline projection result", {
          result: unreachable
        });
      }
    }
    if (pair.baseStory.type === "main") {
      let boundaryRequiresFolio = false;
      const insertedBoundaries = comparisonAccess.stageMappedSectionBoundaries({
        target: sourceDocumentOf(pair.targetSnapshot),
        originalRevisionIdSeed: revisionStamp.idSeed,
        maxRanges: remainingProvenanceRanges,
        revision: { date: revisionStamp.date, idSeed },
        mapTargetProperties: ({ kind, current, target }) => {
          if (kind === "inserted") {
            const inserted = stageInsertedSectionProperties({
              target,
              relationshipIds
            });
            return inserted ? { kind: "inserted", target: inserted } : null;
          }
          if (current === undefined)
            return null;
          const staged = safelyStageSectionProperties({
            current,
            target,
            relationshipIds,
            revisionFormat
          });
          if (staged && sectionReferenceHistory(staged) !== undefined)
            boundaryRequiresFolio = true;
          return staged ? { kind: "retained", ...staged } : null;
        }
      });
      switch (insertedBoundaries.status) {
        case "matched":
          remainingProvenanceRanges -= insertedBoundaries.rangeCount;
          idSeed = insertedBoundaries.nextRevisionId;
          documentChanged ||= insertedBoundaries.documentChanged;
          if (boundaryRequiresFolio)
            folioRequirements.add("section-reference-history");
          break;
        case "unalignable":
          break;
        case "budget-exceeded":
          return Result.err(new CompareDocxOperationLimitError({
            message: "The comparison exceeds its section boundary range budget.",
            limit: MAX_COMPARE_OPERATIONS
          }));
        default: {
          const unreachable = insertedBoundaries;
          return panic("Unhandled inserted section boundary result", {
            result: unreachable
          });
        }
      }
    }
    if (plan.operations.length === 0 && !geometryChanged && atoms.status === "matched" && atoms.rangeCount === 0 && provenance.status === "matched" && provenance.rangeCount === 0 && pair.baseStory.type !== "main") {
      continue;
    }
    edited.push({ pair, plan, rawBaseSnapshot, baseBeforeGeometry });
  }
  for (const { pair, plan, rawBaseSnapshot, baseBeforeGeometry } of edited) {
    const acceptedSnapshot = comparisonAccess.snapshotReviewedStory({
      story: pair.baseStory,
      view: "final"
    });
    const acceptFailure = classifyProjectionMismatch({
      invariant: "accept-reproduces-target",
      story: pair.baseStory,
      actual: acceptedSnapshot?.blocks ?? [],
      expected: pair.targetSnapshot.blocks
    });
    if (acceptFailure) {
      failures.push(acceptFailure);
    } else {
      const formattingFailure = formattingRoundTripFailure({
        invariant: "accept-reproduces-target",
        story: pair.baseStory,
        changes: plan.changes,
        actualBlocks: acceptedSnapshot?.blocks ?? [],
        expectedBlocks: pair.targetSnapshot.blocks,
        expectedBlockId: ({ targetBlockId }) => targetBlockId
      });
      if (formattingFailure) {
        failures.push(formattingFailure);
      }
    }
    const acceptedProvenance = acceptedSnapshot ? authoredInlineProvenanceDifference(acceptedSnapshot, pair.targetSnapshot) : undefined;
    if (acceptedProvenance !== undefined) {
      failures.push({
        invariant: "accept-reproduces-target",
        cause: "inline-formatting",
        story: pair.baseStory,
        detail: `accepted authored run properties differ from the revised document: ${acceptedProvenance}`
      });
    }
    if (acceptedSnapshot && !sameInlineAtoms(sourceDocumentOf(acceptedSnapshot), sourceDocumentOf(pair.targetSnapshot))) {
      failures.push({
        invariant: "accept-reproduces-target",
        cause: "inline-structure",
        story: pair.baseStory,
        detail: "accepted inline atoms differ from the revised document"
      });
    }
    if (pair.baseStory.type === "main" && acceptedSnapshot) {
      const sectionBoundaries = compareSectionBoundaryProperties({
        current: sourceDocumentOf(acceptedSnapshot),
        target: sourceDocumentOf(pair.targetSnapshot),
        mapTargetProperties: (target) => stageInsertedSectionProperties({ target, relationshipIds })
      });
      if (sectionBoundaries.status === "unalignable" || sectionBoundaries.changes.length > 0) {
        failures.push({
          invariant: "accept-reproduces-target",
          cause: "section-properties",
          story: pair.baseStory,
          detail: sectionBoundaries.status === "unalignable" ? sectionBoundaries.detail : "accepted paragraph section properties differ from the revised document"
        });
      }
    }
    const rejectedSnapshot = comparisonAccess.snapshotReviewedStory({
      story: pair.baseStory,
      view: "original"
    });
    const rejectFailure = classifyProjectionMismatch({
      invariant: "reject-reproduces-base",
      story: pair.baseStory,
      actual: rejectedSnapshot?.blocks ?? [],
      expected: rawBaseSnapshot.blocks
    });
    if (rejectFailure) {
      failures.push(rejectFailure);
    } else {
      const formattingFailure = formattingRoundTripFailure({
        invariant: "reject-reproduces-base",
        story: pair.baseStory,
        changes: plan.changes,
        actualBlocks: rejectedSnapshot?.blocks ?? [],
        expectedBlocks: rawBaseSnapshot.blocks,
        expectedBlockId: ({ baseBlockId }) => baseBlockId
      });
      if (formattingFailure) {
        failures.push(formattingFailure);
      }
    }
    const rejectedProvenance = rejectedSnapshot ? authoredInlineProvenanceDifference(rejectedSnapshot, rawBaseSnapshot) : undefined;
    if (rejectedProvenance !== undefined) {
      failures.push({
        invariant: "reject-reproduces-base",
        cause: "inline-formatting",
        story: pair.baseStory,
        detail: `rejected authored run properties differ from the base document: ${rejectedProvenance}`
      });
    }
    if (rejectedSnapshot && !sameInlineAtoms(sourceDocumentOf(rejectedSnapshot), sourceDocumentOf(rawBaseSnapshot))) {
      failures.push({
        invariant: "reject-reproduces-base",
        cause: "inline-structure",
        story: pair.baseStory,
        detail: "rejected inline atoms differ from the base document"
      });
    }
    if (pair.baseStory.type === "main" && rejectedSnapshot) {
      const sectionBoundaries = compareSectionBoundaryProperties({
        current: sourceDocumentOf(rejectedSnapshot),
        target: sourceDocumentOf(rawBaseSnapshot)
      });
      if (sectionBoundaries.status === "unalignable" || sectionBoundaries.changes.length > 0) {
        failures.push({
          invariant: "reject-reproduces-base",
          cause: "section-properties",
          story: pair.baseStory,
          detail: sectionBoundaries.status === "unalignable" ? sectionBoundaries.detail : "rejected paragraph section properties differ from the base document"
        });
      }
    }
    const geometryAcceptFailure = classifyGeometryMismatch({
      invariant: "accept-reproduces-target",
      story: pair.baseStory,
      actual: projectTableGeometry(acceptedSnapshot ? storyTablesOf(acceptedSnapshot) : []),
      expected: projectTableGeometry(storyTablesOf(pair.targetSnapshot))
    });
    if (geometryAcceptFailure) {
      failures.push(geometryAcceptFailure);
    }
    const geometryRejectFailure = classifyGeometryMismatch({
      invariant: "reject-reproduces-base",
      story: pair.baseStory,
      actual: projectTableGeometry(rejectedSnapshot ? storyTablesOf(rejectedSnapshot) : []),
      expected: baseBeforeGeometry
    });
    if (geometryRejectFailure) {
      failures.push(geometryRejectFailure);
    }
  }
  if (finalSectionComparison.status !== "unsupported") {
    const finalSectionChecks = [
      {
        invariant: "accept-reproduces-target",
        view: "final",
        expected: acceptedFinalSection({
          base: baseFinalSection,
          target: targetFinalSection ?? {},
          relationshipIds
        }),
        reproduced: "revised"
      },
      {
        invariant: "reject-reproduces-base",
        view: "original",
        expected: baseFinalSection,
        reproduced: "base"
      }
    ];
    for (const { invariant, view, expected, reproduced } of finalSectionChecks)
      if (expected === null || !finalSectionAgrees({
        actual: comparisonAccess.resolvedFinalSection(view),
        expected
      }))
        failures.push({
          invariant,
          cause: "section-properties",
          story: { type: "main" },
          detail: `the ${view === "final" ? "accepted" : "rejected"} final section differs from the ${reproduced} document's`
        });
  }
  const firstFolioRequirement = [...folioRequirements].at(0);
  return Result.ok({
    changes,
    applied: appliedOperations,
    skipped: skippedOperations,
    verification: failures.length === 0 ? { status: "verified" } : { status: "unverified", failures },
    documentChanged,
    compatibility: firstFolioRequirement === undefined ? { status: "standard-ooxml" } : {
      status: "requires-folio",
      reasons: [
        firstFolioRequirement,
        ...[...folioRequirements].slice(1)
      ]
    }
  });
};
var serializeComparison = async ({
  baseBuffer,
  baseCarriedRevisions,
  reviewer,
  packageDate,
  revisionStamp
}, { documentChanged }) => {
  if (!baseCarriedRevisions && !documentChanged) {
    return Result.ok(baseBuffer);
  }
  const document = reviewer.toDocument();
  const revisions = revisedFinalParagraphMarks(document, {
    since: revisionStamp.idSeed
  });
  const [first] = revisions;
  if (first !== undefined) {
    return Result.err(new CompareDocxFinalParagraphMarkError({
      message: `A container's final paragraph mark carries a ${first.kind}, which no ` + `consumer can resolve: ${first.container} paragraph ` + `${String(first.paragraphIndex)}.`,
      revisions
    }));
  }
  return await Result.tryPromise({
    try: async () => await withFixedPackageDates(await reviewer.toBuffer(), packageDate),
    catch: (cause) => compareDocxSerializeError("The compared document could not be serialized", cause)
  });
};
var compareDocx = async (base, target, options) => {
  const parsed = await parseComparison(base, target, options);
  if (parsed.isErr()) {
    return Result.err(parsed.error);
  }
  const planned = planComparison(parsed.value);
  if (planned.isErr()) {
    return Result.err(planned.error);
  }
  const applied = applyComparison(parsed.value, planned.value);
  if (applied.isErr()) {
    return Result.err(applied.error);
  }
  const { changes, verification } = applied.value;
  const missingNote = verification.status === "unverified" ? verification.failures.find(({ detail }) => detail === MISSING_NOTE_DETAIL) : undefined;
  if (verification.status === "unverified" && (missingNote !== undefined || (options.onUnverified ?? "refuse") === "refuse")) {
    const firstFailure = missingNote ?? verification.failures[0];
    if (firstFailure === undefined) {
      panic("An unverified comparison reported no failing invariant");
    }
    return Result.err(new CompareDocxRoundTripError({
      message: `The generated tracked changes do not satisfy ${firstFailure.invariant}: ${firstFailure.detail}`,
      story: firstFailure.story,
      invariant: firstFailure.invariant,
      cause: firstFailure.cause,
      failures: verification.failures
    }));
  }
  const serialized = await serializeComparison(parsed.value, applied.value);
  if (serialized.isErr()) {
    return Result.err(serialized.error);
  }
  return Result.ok({
    buffer: serialized.value,
    changes,
    verification,
    compatibility: applied.value.compatibility,
    unsupported: parsed.value.unsupported
  });
};
export {
  MAX_COMPARE_OPERATIONS,
  applyComparison,
  compareDocx,
  getCompareSkipDisposition,
  parseComparison,
  planComparison,
  serializeComparison
};
