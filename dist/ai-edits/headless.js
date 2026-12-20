// src/ai-edits/headless.ts
import {
  panic,
  TaggedError
} from "better-result";
import { EditorState, Selection, TextSelection } from "prosemirror-state";
import {
  CONTENT_CONTROL_LOCK,
  lockedControlMessage,
  numberingLevelEntries
} from "@stll/docx-core/model";
import {
  captureStoryParts,
  DOCUMENT_OP_TYPES,
  documentStories,
  freshCommentId,
  OP_STORIES,
  packageResourcesOpOf,
  pendingSuggestionIdsIn,
  planCounterRevisions,
  reconcileDocumentPartRelationships,
  resolveSectionChange,
  resolveSectionChanges,
  revisionInfosIn,
  sectionPropertiesAt,
  sectionResolutionPatch,
  sourceRevisionIds,
  storyBody,
  storyLacksClosingParagraph,
  suggestedCommentOwnersInStory,
  suggestionOwnersInStory,
  withoutPendingSuggestions
} from "@stll/docx-core/ops";
import { readDocxZip } from "@stll/docx-core/zip";
import {
  canonicalCommentBody,
  compileCanonicalComments
} from "../canonical/canonicalComments.js";
import { CANONICAL_ADMISSION } from "../canonical/canonicalLockGuard.js";
import {
  canonicalFinalSectionIndex,
  createCanonicalSectionPropertiesOperation
} from "../canonical/canonicalOperations.js";
import { CanonicalPublicOperations } from "../canonical/canonicalPublicOperations.js";
import { canonicalRevisionLocks } from "../canonical/canonicalRevisionLocks.js";
import {
  openCanonicalDocxSession,
  openCanonicalRoomBase
} from "../canonical/canonicalRoomBase.js";
import {
  CanonicalSessionError,
  createCanonicalSession,
  publishCanonicalProjection
} from "../canonical/canonicalSession.js";
import {
  matchInlineAtomsOnModel
} from "../compare/inline-atoms-model.js";
import { inlineProvenanceOperations } from "../compare/inline-provenance-model.js";
import {
  planInlineProvenance
} from "../compare/inline-provenance.js";
import {
  insertedParagraphContentOperations
} from "../compare/inserted-paragraph-content.js";
import { stageSectionBoundaryOperations } from "../compare/section-boundary-properties.js";
import {
  importReferencedStyleDefinitions,
  styleClosureNumberingReferences
} from "../compare/style-resources.js";
import {
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  parseFolioDocumentOperationBatch
} from "../document-operations.js";
import {
  CanonicalSaveRepackRefusedError,
  serializeCanonicalSave
} from "../docx/canonicalSave.js";
import { rebindDrawingImageRelationship } from "../docx/drawingRelationships.js";
import {
  isSeparatorEndnote,
  isSeparatorFootnote
} from "../docx/footnoteParser.js";
import {
  createNumberingIdAllocator,
  numberingNumIdsTaken
} from "../docx/numberingIds.js";
import { getCachedNumberingMap } from "../docx/numberingParser.js";
import { cloneDocumentWithParagraphPropertySources } from "../docx/paragraphPropertySource.js";
import { removeReviewHistory } from "../docx/reviewHistoryRemoval.js";
import {
  getEndnoteText,
  getFootnoteText,
  getHeaderFooterText
} from "../docx/storyPlainText.js";
import { expectCharacterStyleMarkAttrs } from "../prosemirror/attrs/index.js";
import {
  createCommentIdAllocator,
  seedCommentAllocator
} from "../prosemirror/commentIdAllocator.js";
import { commentThreadIds } from "../prosemirror/commentRecords.js";
import { paragraphListReferences } from "../prosemirror/listInstanceReferences.js";
import { MAX_LIST_LEVEL } from "../prosemirror/listMarker.js";
import {
  noteReferenceStates
} from "../prosemirror/noteReferenceReview.js";
import { ensureParaIdsInDoc } from "../prosemirror/paraIds.js";
import {
  createDocumentNumberingPlugin,
  getDocumentNumbering
} from "../prosemirror/plugins/documentNumbering.js";
import {
  createDocumentStyleContextPlugin,
  getDocumentStyleResolver
} from "../prosemirror/plugins/documentStyles.js";
import { getFolioNodeRevisionCarriers } from "../prosemirror/revisionCarriers.js";
import { schema } from "../prosemirror/schema/index.js";
import { sectionPropertiesOf } from "../prosemirror/sectionCarrier.js";
import { getSuggestions } from "../prosemirror/suggestionQueries.js";
import { assertFolioOptions } from "../strict-options.js";
import {
  CANONICAL_CONDITION,
  CANONICAL_RULE
} from "../types/canonicalCapabilities.js";
import { readModel } from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { buildAnnotatedBlockTextWithNoteReferences } from "./clean-text.js";
import {
  anchoredCommentIdsInBlocks,
  anchoredCommentIdsInProseDoc,
  coveredCommentIdsInProseDoc,
  withoutLostCommentThreads
} from "./comment-lifecycle.js";
import { stagedFinalSectionProperties } from "./finalSectionReview.js";
import {
  detachAbstractStyleLinks,
  detachInstanceStyleLinks,
  reattachNumberingStyleLinks
} from "./numberingStyleLinks.js";
import {
  FolioPendingSuggestionRegistry
} from "./pending-suggestions.js";
import {
  getCommentAnchorsFromDoc,
  getTrackedChangesFromDoc,
  getTrackedChangesFromSnapshot,
  getTrackedChangeStatsFromDoc,
  listedRevisionGroups
} from "./read.js";
import { classifyResourceReference } from "./referenceClassification.js";
import {
  ACCEPT_SUGGESTION_OPTIONS,
  APPLY_AI_EDITS_TO_BUFFER_OPTIONS,
  APPLY_DOCUMENT_OPERATIONS_OPTIONS,
  APPLY_DOCUMENT_OPERATIONS_TO_STORY_OPTIONS,
  APPLY_OPERATIONS_OPTIONS,
  DELETE_COMMENTS_OPTIONS,
  MATCH_STORY_TABLE_GEOMETRY_OPTIONS,
  REAUTHOR_OPTIONS,
  REJECT_ALL_OPTIONS,
  REJECT_CHANGE_OPTIONS,
  REJECT_CHANGES_OPTIONS,
  REPLY_OPTIONS,
  RESOLVE_COMMENT_OPTIONS,
  RESOLVE_REVIEWED_STORY_OPTIONS,
  REVIEWER_OPTIONS,
  SAVE_OPTIONS
} from "./reviewerOptions.js";
import {
  collectNoteReferenceLabels,
  createFolioAIEditSnapshotWithStyleResolver,
  createReviewerSnapshot,
  detachFolioAIEditSnapshotExternalHyperlinks,
  folioStoryTables,
  isFolioAIContentBlock,
  normalizeFolioAIBlockText,
  sourceDocumentOf
} from "./snapshot.js";
import {
  matchTableGeometryOperations
} from "./table-geometry.js";
import {
  tableTemplateCanCrossPackageLosslessly
} from "./table-template.js";
var FOLIO_DOCUMENT_OPERATION_UNDO_LIMIT = 100;
var canonicalReviewerState = (session) => canonicalStoryState(session, session.projection.doc, session.projection);
var startingSelection = (doc, projection) => {
  const start = Selection.atStart(doc);
  if (projection === undefined || projection.addressAt(start.from).isOk())
    return;
  let found;
  doc.descendants((node, position) => {
    if (found !== undefined)
      return false;
    if (!node.isTextblock)
      return true;
    if (projection.addressAt(position + 1).isOk())
      found = position + 1;
    return false;
  });
  return found === undefined ? undefined : TextSelection.create(doc, found);
};
var canonicalStoryState = (session, doc, projection) => {
  const document = readModel(session.document);
  const selection = startingSelection(doc, projection);
  return EditorState.create({
    schema,
    doc,
    ...selection === undefined ? {} : { selection },
    plugins: [
      createDocumentNumberingPlugin(document.package.numbering),
      createDocumentStyleContextPlugin(document.package.styles)
    ]
  });
};
var canonicalOpStory = (story) => {
  switch (story.type) {
    case "main":
      return OP_STORIES.MAIN;
    case "header":
    case "footer":
      return { kind: story.type, rId: story.relationshipId };
    case "footnote":
    case "endnote":
      return { kind: story.type, id: story.noteId };
    default: {
      const unreachable = story;
      return panic("Unknown reviewer story", { story: unreachable });
    }
  }
};
var pendingSuggestionRefusal = (refusals, pending, action) => {
  for (const suggestionId of pending) {
    const refusal = refusals.get(suggestionId);
    if (refusal !== undefined)
      return refusal;
  }
  return new CanonicalSessionError({
    ground: { condition: CANONICAL_CONDITION.internal },
    reason: "refused",
    message: `A canonical headless reviewer cannot ${action}: a suggestion stayed pending though its resolution did not refuse.`
  });
};
var canonicalReviewerConditionRefusal = (condition, message) => new CanonicalSessionError({
  ground: { condition },
  reason: "refused",
  message
});
var FOLIO_REVIEWED_VIEWS = Object.freeze(["original", "current-markup", "final"]);
var FOLIO_RESOLVED_REVIEWED_VIEWS = Object.freeze(["original", "final"]);
var UnsupportedFolioReviewedViewErrorBase = TaggedError("UnsupportedFolioReviewedViewError");

class UnsupportedFolioReviewedViewError extends UnsupportedFolioReviewedViewErrorBase {
}
var FolioRoomJournalErrorBase = TaggedError("FolioRoomJournalError");

class FolioRoomJournalError extends FolioRoomJournalErrorBase {
}
var FolioDocumentStoryNotFoundErrorBase = TaggedError("FolioDocumentStoryNotFoundError");

class FolioDocumentStoryNotFoundError extends FolioDocumentStoryNotFoundErrorBase {
}
var numberingLevelsOf = (numbering) => {
  if (!numbering)
    return [];
  return numberingLevelEntries(numbering).map(({ numId, ilvl, level }) => {
    const entry = {
      numId,
      level: ilvl,
      format: level.numFmt,
      levelText: level.lvlText
    };
    if (level.start !== undefined)
      entry.start = level.start;
    return entry;
  });
};
var referencedNumberingLevelsByNumId = ({
  references
}) => {
  const levelsByNumId = new Map;
  for (const { numId, level } of references) {
    const levels = levelsByNumId.get(numId) ?? new Set;
    levelsByNumId.set(numId, levels);
    levels.add(level);
    for (let ancestor = 0;ancestor <= Math.min(level, MAX_LIST_LEVEL); ancestor += 1) {
      levels.add(ancestor);
    }
  }
  return new Map([...levelsByNumId].map(([numId, levels]) => [
    numId,
    [...levels].toSorted((left, right) => left - right)
  ]));
};
var sameReferencedNumberingLevels = ({
  current,
  target,
  numId,
  levelsByNumId
}) => {
  if (!current)
    return false;
  const currentNumbering = getCachedNumberingMap(current);
  const targetNumbering = getCachedNumberingMap(target);
  for (const level of levelsByNumId.get(numId) ?? []) {
    const currentLevel = currentNumbering.getLevel(numId, level);
    const targetLevel = targetNumbering.getLevel(numId, level);
    if (currentLevel === null && targetLevel === null) {
      continue;
    }
    if (!currentLevel || !targetLevel || canonicalJson(currentLevel) !== canonicalJson(targetLevel)) {
      return false;
    }
  }
  return true;
};
var COMPARISON_STORY_CONTENT = {
  SOURCE: "source-content",
  NONE: "nothing"
};
var comparisonAccessByReviewer = new WeakMap;
var openForComparison;
var MAIN_STORY = Object.freeze({ type: "main" });
var headerFooterStoryKey = ({
  type,
  relationshipId
}) => `${type}:${relationshipId}`;
var noteStoryKey = ({ type, noteId }) => `${type}:${noteId}`;
var noteStoryHandleOf = (key) => {
  const [type, noteId] = key.split(":");
  return (type === "footnote" || type === "endnote") && noteId !== undefined ? { type, noteId: Number(noteId) } : null;
};
var describePlacements = (placements, sectionCount) => {
  const sectionsByRole = new Map;
  for (const { type, section } of placements) {
    sectionsByRole.set(type, [...sectionsByRole.get(type) ?? [], section]);
  }
  return [...sectionsByRole].map(([type, sections]) => sectionCount > 1 ? `${type} (${sections.length > 1 ? "sections" : "section"} ${sections.join(", ")})` : type).join(", ");
};
var secondaryStoryKey = (story) => story.type === "header" || story.type === "footer" ? headerFooterStoryKey(story) : noteStoryKey(story);
var editableStoryKey = (story) => story.type === "main" ? "main" : secondaryStoryKey(story);
var isFolioReviewedView = (value) => FOLIO_REVIEWED_VIEWS.some((view) => view === value);
var isFolioResolvedReviewedView = (value) => FOLIO_RESOLVED_REVIEWED_VIEWS.some((view) => view === value);
var createStateSnapshot = (state, positionalParaIds, doc = state.doc) => createReviewerSnapshot({
  doc,
  styleResolver: getDocumentStyleResolver(state),
  numbering: getDocumentNumbering(state),
  positionalParaIds
});
var formatStorySnapshotForLLM = (snapshot, annotated) => {
  const blocks = snapshot.blocks.filter(isFolioAIContentBlock);
  if (!annotated) {
    return blocks.map(formatBlockForLLM).join(`
`);
  }
  const nodeByStart = new Map;
  const sourceDocument = sourceDocumentOf(snapshot);
  const noteReferences = collectNoteReferenceLabels(sourceDocument);
  sourceDocument.descendants((node, pos) => {
    if (!node.isTextblock) {
      return true;
    }
    nodeByStart.set(pos, node);
    return false;
  });
  const startById = new Map;
  for (const anchor of Object.values(snapshot.anchors)) {
    startById.set(anchor.id, anchor.from);
  }
  return blocks.map((block) => {
    const from = startById.get(block.id);
    const node = from === undefined ? undefined : nodeByStart.get(from);
    const text = node ? buildAnnotatedBlockTextWithNoteReferences(node, noteReferences) : block.text;
    return formatBlockLine(block, text);
  }).join(`
`);
};
var FOLIO_REJECT_MODES = Object.freeze({
  DIRECT: "direct",
  TRACKED: "tracked"
});
var formatBlockLine = (block, text) => {
  const label = `[${block.id}]`;
  if (block.kind === "heading") {
    const number = block.displayLabel !== undefined && block.displayLabel !== block.styleId ? `${block.displayLabel} ` : "";
    return `${label} (h${headingLevel(block)}) ${number}${text}`;
  }
  if (block.kind === "listItem") {
    return `${label} ${block.displayLabel ?? "•"} ${text}`;
  }
  return `${label} ${text}`;
};
var formatBlockForLLM = (block) => formatBlockLine(block, block.text);
var headingLevel = (block) => block.headingLevel ?? 1;
var revisionIdOf = (target) => typeof target === "number" ? target : target.id;
var ownedRevisionInside = (value, group, owners, inside = false) => {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = ownedRevisionInside(item, group, owners, inside);
      if (found !== undefined)
        return found;
    }
    return;
  }
  if (typeof value !== "object" || value === null)
    return;
  const idOf = (record) => typeof record === "object" && record !== null && "info" in record && typeof record.info === "object" && record.info !== null && "id" in record.info && typeof record.info.id === "number" ? record.info.id : undefined;
  const own = idOf(value);
  if (inside && own !== undefined && owners.has(own))
    return own;
  const structural = "structuralChange" in value ? idOf(value.structuralChange) : undefined;
  const enters = inside || own !== undefined && group.has(own) || structural !== undefined && group.has(structural);
  for (const field of Object.values(value)) {
    const found = ownedRevisionInside(field, group, owners, enters);
    if (found !== undefined)
      return found;
  }
  return;
};
var lockSkip = (id) => ({
  id,
  reason: CONTENT_CONTROL_LOCK,
  message: `Resolving change ${String(id)} changes a locked content control.`
});
var commentPlainText = (comment) => (comment.content ?? []).map(paragraphPlainText).join(`
`);
var paragraphPlainText = (paragraph) => {
  const parts = [];
  for (const item of paragraph.content ?? []) {
    if (item.type !== "run") {
      continue;
    }
    for (const runItem of item.content ?? []) {
      if (runItem.type === "text") {
        parts.push(runItem.text);
      }
    }
  }
  return parts.join("");
};
var classifyReviewLocks = ({
  stories,
  grouping
}) => {
  switch (grouping) {
    case "whole-proposal":
    case "individual-change":
      break;
    default: {
      const unhandled = grouping;
      return panic("Unknown review lock grouping", { grouping: unhandled });
    }
  }
  const heldSuggestions = new Map;
  const held = stories.map(() => new Map);
  const heldIds = stories.map(() => new Map);
  const heldProposalIds = stories.map(() => new Set);
  const reasonFor = (change, storyIndex) => {
    if (change.violation !== undefined)
      return {
        violation: change.violation,
        message: lockedControlMessage(change.violation)
      };
    const proposal = change.suggestionId === null ? undefined : heldSuggestions.get(change.suggestionId);
    if (proposal !== undefined)
      return {
        violation: proposal,
        message: `Another change in this proposal is held: ${lockedControlMessage(proposal)}`
      };
    for (const id of change.carries) {
      const carried = heldIds[storyIndex]?.get(id);
      if (carried !== undefined)
        return {
          violation: carried,
          message: `Resolving this change would take a held change with it: ${lockedControlMessage(carried)}`
        };
    }
    for (const id of change.moves) {
      if (!heldProposalIds[storyIndex]?.has(id))
        continue;
      const moved = heldIds[storyIndex]?.get(id);
      if (moved !== undefined)
        return {
          violation: moved,
          message: `Resolving this change would run a held proposal's paragraph into the next: ${lockedControlMessage(moved)}`
        };
    }
    return;
  };
  for (let grew = true;grew; ) {
    grew = false;
    for (const [storyIndex, { changes }] of stories.entries()) {
      const storyHeld = held[storyIndex] ?? panic("Every story has its held changes");
      for (const change of changes) {
        if (storyHeld.has(change))
          continue;
        const reason = reasonFor(change, storyIndex);
        if (reason === undefined)
          continue;
        storyHeld.set(change, reason);
        heldIds[storyIndex]?.set(change.id, reason.violation);
        if (change.suggestionId !== null)
          heldProposalIds[storyIndex]?.add(change.id);
        if (grouping === "whole-proposal" && change.suggestionId !== null && !heldSuggestions.has(change.suggestionId))
          heldSuggestions.set(change.suggestionId, reason.violation);
        grew = true;
      }
    }
  }
  return {
    heldSuggestionIds: new Set(heldSuggestions.keys()),
    stories: stories.map(({ source, changes }, storyIndex) => ({
      source,
      changes: changes.map((change) => {
        const reason = held[storyIndex]?.get(change);
        if (reason === undefined)
          return { type: "free", change };
        return { type: "held", change, ...reason };
      })
    }))
  };
};
var PARAGRAPH_MARK_REMOVED_BY = {
  accept: "paragraphMarkDeleted",
  reject: "paragraphMarkInserted"
};
var RECORD_REMOVED_BY = { accept: "deletion", reject: "insertion" };
var ROW_REMOVED_BY = { accept: "trDel", reject: "trIns" };
var CELL_REMOVED_BY = { accept: "del", reject: "ins" };
var numericRevisionId = (value) => typeof value === "object" && value !== null && "revisionId" in value && typeof value.revisionId === "number" ? value.revisionId : undefined;
var storyRevisionIds = (document, story) => {
  const ids = new Set;
  const body = storyBody(document, story);
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const item of value)
        visit(item);
      return;
    }
    if (typeof value !== "object" || value === null)
      return;
    for (const [key, field] of Object.entries(value)) {
      if (key === "info" && typeof field === "object" && field !== null && "id" in field && typeof field.id === "number")
        ids.add(field.id);
      else
        visit(field);
    }
  };
  visit(body.content);
  return ids;
};
var revisionIdsCarriedByResolution = (doc, mode) => {
  const removed = new Map;
  const moved = new Map;
  const add = (into, remover, ids) => {
    const set = into.get(remover) ?? new Set;
    for (const id of ids)
      if (id !== remover)
        set.add(id);
    into.set(remover, set);
  };
  const visit = (node, pos) => {
    const ids = new Set;
    const removers = new Set;
    const markRemovers = new Set;
    for (const mark of node.marks) {
      const id = numericRevisionId(mark.attrs);
      if (id !== undefined) {
        ids.add(id);
        if (mark.type.name === RECORD_REMOVED_BY[mode])
          removers.add(id);
      }
      const ancestors = mark.attrs["_docxRevisionAncestors"];
      if (!Array.isArray(ancestors))
        continue;
      for (const ancestor of ancestors) {
        const ancestorId = numericRevisionId(ancestor);
        if (ancestorId === undefined)
          continue;
        ids.add(ancestorId);
        if (typeof ancestor === "object" && ancestor !== null && "type" in ancestor && ancestor.type === RECORD_REMOVED_BY[mode])
          removers.add(ancestorId);
      }
    }
    for (const carrier of getFolioNodeRevisionCarriers(node, pos)) {
      ids.add(carrier.id);
      if (carrier.type === PARAGRAPH_MARK_REMOVED_BY[mode])
        markRemovers.add(carrier.id);
      if (node.type.name === "textBox" && carrier.type === RECORD_REMOVED_BY[mode])
        removers.add(carrier.id);
    }
    if (node.type.name === "tableRow")
      for (const attr of ["trIns", "trDel"]) {
        const id = numericRevisionId(node.attrs[attr]);
        if (id === undefined)
          continue;
        ids.add(id);
        if (attr === ROW_REMOVED_BY[mode])
          removers.add(id);
      }
    const cellMarker = node.attrs["cellMarker"];
    if (typeof cellMarker === "object" && cellMarker !== null && "info" in cellMarker && "kind" in cellMarker) {
      const id = numericRevisionId(cellMarker.info);
      if (id !== undefined) {
        ids.add(id);
        if (cellMarker.kind === CELL_REMOVED_BY[mode])
          removers.add(id);
      }
    }
    const own = new Set(ids);
    const content = new Set;
    node.forEach((child, offset) => {
      for (const id of visit(child, pos + 1 + offset)) {
        ids.add(id);
        content.add(id);
      }
    });
    for (const remover of removers)
      add(removed, remover, ids);
    for (const remover of markRemovers) {
      add(removed, remover, own);
      add(moved, remover, content);
    }
    return ids;
  };
  doc.forEach((child, offset) => {
    visit(child, offset);
  });
  return { removed, moved };
};
var carriedByGroup = (id, groupIds, { removed, moved }) => {
  const carries = new Set;
  const moves = new Set;
  for (const member of [id, ...groupIds]) {
    carries.add(member);
    for (const inner of removed.get(member) ?? [])
      carries.add(inner);
    for (const inner of moved.get(member) ?? [])
      moves.add(inner);
  }
  carries.delete(id);
  for (const inner of carries)
    moves.delete(inner);
  moves.delete(id);
  return { carries, moves };
};
var storyOwnNumbering = ({
  current,
  loaded,
  doc
}) => {
  if (current === undefined)
    return;
  const kept = new Set((loaded?.nums ?? []).map(({ numId }) => numId));
  doc.descendants((node) => {
    for (const numId of paragraphListReferences(node))
      kept.add(numId);
    return !node.isTextblock;
  });
  return {
    ...current,
    nums: current.nums.filter(({ numId }) => kept.has(numId))
  };
};

class FolioDocxReviewer {
  snapshotOf(state) {
    return createStateSnapshot(state, this.positionalParaIds, ensureParaIdsInDoc(state.doc));
  }
  author;
  loadedDocument;
  originalBuffer;
  state;
  loadedMainCommentIds;
  positionalParaIds;
  pendingSuggestions = new FolioPendingSuggestionRegistry;
  suggestionRefusals = new Map;
  roomRevision = 0;
  resolvedSessionReaders = new Map;
  engine;
  commentIds;
  revisionHistory = { ids: new Set, next: 1 };
  reserveRevisions(ids) {
    for (const id of ids) {
      this.revisionHistory.ids.add(id);
      this.revisionHistory.next = Math.max(this.revisionHistory.next, id + 1);
    }
  }
  constructor(args) {
    this.loadedDocument = args.baseDocument;
    this.positionalParaIds = args.positionalParaIds ?? new Set;
    this.originalBuffer = args.originalBuffer;
    this.state = args.state;
    this.author = args.author;
    this.reserveRevisions(sourceRevisionIds(args.baseDocument) ?? []);
    this.reserveRevisions(args.reservedRevisionIds ?? []);
    this.engine = this.canonicalEngine(args.engine.session);
    this.commentIds = args.commentIds?.clone() ?? createCommentIdAllocator();
    seedCommentAllocator(this.commentIds, args.baseDocument.package.document.comments, {
      state: args.state
    });
    this.loadedMainCommentIds = new Set(args.loadedMainCommentIds ?? anchoredCommentIdsInProseDoc(args.state.doc));
    this.registerComparisonAccess();
  }
  registerComparisonAccess() {
    comparisonAccessByReviewer.set(this, this.canonicalComparisonAccess());
  }
  stageTargetStyles({
    source,
    snapshots,
    importedHeaderFooterSnapshots,
    numberingReferenceMap,
    numberingStyleLinks = []
  }) {
    const destination = this.baseDocument.package;
    const sourcePackage = source.baseDocument.package;
    const destinationStyles = destination.styles;
    const sourceStylesById = new Map(sourcePackage.styles?.styles.map((style) => [style.styleId, style]));
    const destinationStyleIds = new Set(destinationStyles?.styles.map(({ styleId }) => styleId));
    const collect = (document) => {
      const references = new Set;
      document.descendants((node) => {
        const styleId = node.attrs["styleId"];
        if (typeof styleId === "string" && styleId.length > 0)
          references.add(styleId);
        for (const mark of node.marks) {
          if (mark.type.name === "characterStyle")
            references.add(expectCharacterStyleMarkAttrs(mark).styleId);
        }
      });
      return references;
    };
    const hasUnstyledParagraph = (document) => {
      let found = false;
      document.descendants((node) => {
        if (node.isTextblock && typeof node.attrs["styleId"] !== "string") {
          found = true;
          return false;
        }
        return true;
      });
      return found;
    };
    const contextsMatch = canonicalJson(sourcePackage.styles?.docDefaults) === canonicalJson(destinationStyles?.docDefaults) && canonicalJson(sourcePackage.theme) === canonicalJson(destination.theme);
    const defaultParagraphSnapshots = new Set(contextsMatch ? snapshots : importedHeaderFooterSnapshots);
    const referencedStyleIds = new Set;
    let materializeDefaultParagraphStyle = false;
    for (const snapshot of new Set([
      ...snapshots,
      ...importedHeaderFooterSnapshots
    ])) {
      const document = sourceDocumentOf(snapshot);
      if (defaultParagraphSnapshots.has(snapshot) && hasUnstyledParagraph(document)) {
        materializeDefaultParagraphStyle = true;
      }
      for (const styleId of collect(document)) {
        if (classifyResourceReference({
          kind: "style",
          id: styleId,
          sourceDefines: (id) => sourceStylesById.has(id),
          destinationDefines: (id) => destinationStyleIds.has(id)
        }) === "sourceDefined") {
          referencedStyleIds.add(styleId);
        }
      }
    }
    const styleLinks = [...numberingStyleLinks];
    if (contextsMatch) {
      for (const { styleId } of styleLinks) {
        if (sourceStylesById.has(styleId))
          referencedStyleIds.add(styleId);
      }
    }
    const reservedStyleIds = new Set;
    if (referencedStyleIds.size > 0) {
      for (const handle of this.listStoryHandlesInternal()) {
        const state = this.getEditableStoryState(handle);
        if (!state)
          continue;
        for (const styleId of collect(state.doc)) {
          if (referencedStyleIds.has(styleId))
            reservedStyleIds.add(styleId);
        }
      }
    }
    let styleNumberingReferenceMap = numberingReferenceMap ?? new Map;
    if (numberingReferenceMap !== undefined) {
      const references = styleClosureNumberingReferences(sourcePackage.styles, [
        ...referencedStyleIds
      ]);
      const remaining = references.filter(({ numId }) => !numberingReferenceMap.has(numId));
      const planned = this.planTargetNumberingReferences(sourcePackage.numbering, remaining);
      if (planned === null)
        return {
          status: "unalignable",
          detail: "a referenced style has undefined numbering"
        };
      styleNumberingReferenceMap = new Map([
        ...planned,
        ...numberingReferenceMap
      ]);
      const staged = this.stageTargetNumbering(sourcePackage.numbering, remaining, planned);
      if (staged.status === "conflict") {
        return {
          status: "unalignable",
          detail: "a referenced style's numbering could not be imported"
        };
      }
      if (staged.status === "staged")
        styleLinks.push(...staged.styleLinks);
    }
    const clearedStyleIds = new Set;
    for (const snapshot of snapshots) {
      for (const styleId of collect(sourceDocumentOf(snapshot))) {
        if (classifyResourceReference({
          kind: "style",
          id: styleId,
          sourceDefines: (id) => sourceStylesById.has(id),
          destinationDefines: (id) => destinationStyleIds.has(id)
        }) === "destinationCollision") {
          clearedStyleIds.add(styleId);
        }
      }
    }
    const imported = importReferencedStyleDefinitions({
      numberingReferenceMap: styleNumberingReferenceMap,
      sourceStyles: sourcePackage.styles,
      destinationStyles,
      sourceTheme: sourcePackage.theme,
      destinationTheme: destination.theme,
      referencedStyleIds: [...referencedStyleIds],
      reservedStyleIds: [...reservedStyleIds],
      materializeDefaultParagraphStyle
    });
    const result = imported.status === "unalignable" || clearedStyleIds.size === 0 ? imported : { ...imported, clearedStyleIds };
    const numbering = this.baseDocument.package.numbering;
    const relinked = result.status === "unalignable" || !numbering ? numbering : reattachNumberingStyleLinks(numbering, styleLinks, (styleId) => {
      const mapped = result.styleIdMap.get(styleId);
      return mapped !== undefined && result.styles?.styles.some((style) => style.styleId === mapped) ? mapped : undefined;
    });
    if (result.status === "imported" || relinked !== numbering)
      this.stagePackageResourcesOnSession({
        ...result.status === "imported" && { styles: result.styles },
        ...relinked !== numbering && { numbering: relinked }
      });
    return result;
  }
  stageTargetNumbering(target, references, remappedNumIds) {
    if (references.length === 0)
      return { status: "unchanged" };
    if (!target)
      return { status: "conflict" };
    const current = this.baseDocument.package.numbering ?? {
      abstractNums: [],
      nums: []
    };
    const nums = new Map(current.nums.map((entry) => [entry.numId, entry]));
    const abstracts = new Map(current.abstractNums.map((entry) => [entry.abstractNumId, entry]));
    const targetNums = new Map(target.nums.map((entry) => [entry.numId, entry]));
    const targetAbstracts = new Map(target.abstractNums.map((entry) => [entry.abstractNumId, entry]));
    const levelsByNumId = referencedNumberingLevelsByNumId({ references });
    const definedStyleIds = new Set(this.baseDocument.package.styles?.styles.map(({ styleId }) => styleId));
    const isDefinedStyle = (styleId) => definedStyleIds.has(styleId);
    const styleLinks = [];
    const importedAbstractIds = new Map;
    const existingAbstractIds = [
      ...abstracts.keys(),
      ...targetAbstracts.keys()
    ];
    const abstractIds = createNumberingIdAllocator("abstract", existingAbstractIds);
    for (const numId of levelsByNumId.keys()) {
      const targetNum = targetNums.get(numId);
      if (!targetNum)
        return { status: "conflict" };
      const targetAbstract = targetAbstracts.get(targetNum.abstractNumId);
      if (!targetAbstract)
        return { status: "conflict" };
      const stagedNumId = remappedNumIds.get(numId) ?? numId;
      const existingNum = nums.get(stagedNumId);
      if (existingNum) {
        if (stagedNumId === numId && sameReferencedNumberingLevels({
          current,
          target,
          numId,
          levelsByNumId
        })) {
          continue;
        }
        return { status: "conflict" };
      }
      let abstractNumId = importedAbstractIds.get(targetAbstract.abstractNumId);
      if (abstractNumId === undefined) {
        abstractNumId = targetAbstract.abstractNumId;
        const collision = abstracts.get(abstractNumId);
        const sameAsCollision = collision !== undefined && canonicalJson(collision) === canonicalJson(targetAbstract);
        if (collision && !sameAsCollision) {
          abstractNumId = abstractIds.next();
        }
        importedAbstractIds.set(targetAbstract.abstractNumId, abstractNumId);
        if (!sameAsCollision) {
          const detached = detachAbstractStyleLinks({ ...targetAbstract, abstractNumId }, isDefinedStyle);
          styleLinks.push(...detached.links);
          abstracts.set(abstractNumId, detached.abstract);
        }
      }
      const detached = detachInstanceStyleLinks({ ...targetNum, numId: stagedNumId, abstractNumId }, isDefinedStyle);
      styleLinks.push(...detached.links);
      nums.set(stagedNumId, detached.instance);
    }
    if (nums.size === current.nums.length)
      return { status: "unchanged" };
    const numbering = {
      ...current,
      abstractNums: [...abstracts.values()],
      nums: [...nums.values()]
    };
    this.stagePackageResourcesOnSession({ numbering });
    return { status: "staged", styleLinks };
  }
  planTargetNumberingReferences(target, references) {
    if (references.length === 0)
      return new Map;
    if (!target)
      return null;
    const current = this.baseDocument.package.numbering ?? {
      abstractNums: [],
      nums: []
    };
    const nums = new Map(current.nums.map((entry) => [entry.numId, entry]));
    const targetNums = new Map(target.nums.map((entry) => [entry.numId, entry]));
    const targetAbstracts = new Map(target.abstractNums.map((entry) => [entry.abstractNumId, entry]));
    const levelsByNumId = referencedNumberingLevelsByNumId({ references });
    const existingNumIds = [
      ...numberingNumIdsTaken(current),
      ...numberingNumIdsTaken(target)
    ];
    const numberingIds = createNumberingIdAllocator("num", existingNumIds);
    const remapped = new Map;
    for (const numId of levelsByNumId.keys()) {
      const targetNum = targetNums.get(numId);
      const targetAbstract = targetNum ? targetAbstracts.get(targetNum.abstractNumId) : undefined;
      if (!targetNum || !targetAbstract)
        return null;
      const existingNum = nums.get(numId);
      if (!existingNum)
        continue;
      if (!sameReferencedNumberingLevels({
        current,
        target,
        numId,
        levelsByNumId
      })) {
        remapped.set(numId, numberingIds.next());
      }
    }
    return remapped;
  }
  static async openRoomBase(buffer) {
    const base = await openCanonicalRoomBase(buffer);
    if (base.isErr())
      throw base.error;
    return base.value;
  }
  static fromBuffer(buffer, options = {}) {
    assertFolioOptions(REVIEWER_OPTIONS, options);
    return FolioDocxReviewer.fromCanonicalBuffer(buffer, options);
  }
  static {
    openForComparison = (buffer, options) => FolioDocxReviewer.fromCanonicalBuffer(buffer, options, CANONICAL_ADMISSION.comparison);
  }
  static async fromCanonicalBuffer(buffer, options, lockAdmission = CANONICAL_ADMISSION.edit) {
    const opened = await openCanonicalDocxSession(buffer, {
      password: options.password,
      lockAdmission
    });
    if (opened.isErr())
      throw opened.error;
    const { document: parsed, mintedParaIds, session } = opened.value;
    return new FolioDocxReviewer({
      baseDocument: readModel(session.document),
      originalBuffer: parsed.originalBuffer ?? buffer,
      reservedRevisionIds: options.reservedRevisionIds,
      state: canonicalReviewerState(session),
      author: options.author ?? "AI",
      engine: { type: "canonical", session },
      positionalParaIds: new Set([
        ...mintedParaIds,
        ...session.sourceMintedParaIds
      ])
    });
  }
  canonicalEngine(session) {
    return {
      type: "canonical",
      session,
      operations: new CanonicalPublicOperations({
        session,
        undoLimit: FOLIO_DOCUMENT_OPERATION_UNDO_LIMIT,
        revisionHistory: this.revisionHistory,
        getState: (story) => {
          if (story === OP_STORIES.MAIN)
            return this.state;
          const projected = session.projectStory(story);
          return projected.isErr() ? null : canonicalStoryState(session, projected.value.doc, projected.value);
        },
        publish: (commit) => this.publishOnSession(commit)
      })
    };
  }
  fork() {
    const document = readModel(this.engine.session.document);
    const created = this.engine.session.fork();
    if (created.isErr())
      throw created.error;
    const copy = new FolioDocxReviewer({
      reservedRevisionIds: this.revisionHistory.ids,
      baseDocument: document,
      originalBuffer: this.originalBuffer,
      state: canonicalReviewerState(created.value),
      author: this.author,
      engine: { type: "canonical", session: created.value },
      positionalParaIds: this.positionalParaIds
    });
    copy.pendingSuggestions = this.pendingSuggestions.clone();
    return copy;
  }
  canonicalComparisonAccess() {
    const missingNoteLabels = () => {
      throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, "Inline atoms are matched with the comparison's note reference labels.");
    };
    return Object.freeze({
      stageTerminalTableReviewCarrier: () => false,
      stageTargetStyles: (options) => this.stageTargetStyles(options),
      createComparisonHeaderFooter: (options) => this.createComparisonHeaderFooter(options),
      matchInlineAtoms: ({
        story,
        targetReviewer,
        targetStory,
        targetSnapshot,
        noteReferenceLabels,
        ...options
      }) => {
        const result = matchInlineAtomsOnModel({
          ...options,
          document: this.engine.session.document,
          story: canonicalOpStory(story),
          target: {
            document: targetReviewer.engine.session.document,
            story: canonicalOpStory(targetStory),
            snapshot: targetSnapshot
          },
          noteReferenceLabels: noteReferenceLabels ?? missingNoteLabels(),
          author: this.author
        });
        if (result.status !== "matched")
          return result;
        if (result.operations.length > 0)
          this.commitOpsOnSession(result.operations);
        return {
          status: "matched",
          nextRevisionId: result.nextRevisionId,
          changedTargetBlockIds: result.changedTargetBlockIds,
          rangeCount: result.rangeCount,
          documentChanged: result.operations.length > 0
        };
      },
      writeInsertedParagraphContent: ({
        story,
        targetReviewer,
        targetStory,
        targetSnapshot,
        ...options
      }) => {
        const result = insertedParagraphContentOperations({
          ...options,
          document: this.engine.session.document,
          story: canonicalOpStory(story),
          target: {
            document: targetReviewer.engine.session.document,
            story: canonicalOpStory(targetStory),
            snapshot: targetSnapshot
          },
          author: this.author
        });
        if (result.operations.length > 0)
          this.commitOpsOnSession(result.operations);
        return {
          nextRevisionId: result.nextRevisionId,
          documentChanged: result.operations.length > 0
        };
      },
      matchInlineProvenance: ({
        story,
        targetReviewer: _targetReviewer,
        targetStory: _targetStory,
        revisionStamp,
        ...options
      }) => {
        const { session } = this.engine;
        const projected = session.projectStory(canonicalOpStory(story));
        if (projected.isErr())
          throw projected.error;
        const projection = projected.value;
        const plan = planInlineProvenance({
          ...options,
          state: canonicalStoryState(session, projection.doc)
        });
        if (plan.status !== "planned")
          return plan;
        const written = inlineProvenanceOperations({
          document: session.document,
          changes: plan.changes,
          addressAt: (position) => {
            const address = projection.addressAt(position);
            return address.isOk() ? address.value : null;
          },
          revisionStamp,
          author: this.author
        });
        if (written.status !== "matched")
          return { status: "unalignable", detail: written.detail };
        if (written.operations.length > 0)
          this.commitOpsOnSession(written.operations);
        return {
          status: "matched",
          nextRevisionId: written.nextRevisionId,
          changedTargetBlockIds: written.changedTargetBlockIds,
          rangeCount: plan.changes.length,
          documentChanged: written.operations.length > 0
        };
      },
      projectStories: (mode) => this.projectComparisonStoriesOnSession(mode),
      snapshotReviewedStory: (options) => this.snapshotReviewedStoryInternal(options),
      numberingDefinitions: () => this.baseDocument.package.numbering,
      styleDefinitions: () => this.baseDocument.package.styles,
      planTargetNumberingReferences: (target, references) => this.planTargetNumberingReferences(target, references),
      stageTargetNumbering: (target, references, remappedNumIds) => this.stageTargetNumbering(target, references, remappedNumIds),
      finalSectionProperties: () => this.currentFinalSectionProperties(),
      resolvedFinalSection: (view) => {
        const reader = this.resolvedReader(view);
        return {
          properties: reader.currentFinalSectionProperties(),
          document: reader.baseDocument
        };
      },
      writeFinalSectionReferences: (references) => this.writeFinalSectionReferencesOnSession(references),
      stageFinalSectionProperties: (options) => this.stageFinalSectionPropertiesOnSession(options),
      stageMappedSectionBoundaries: (options) => this.stageMappedSectionBoundariesOnSession(options)
    });
  }
  writeFinalSectionReferencesOnSession({
    headerReferences,
    footerReferences
  }) {
    const op = this.finalSectionOperation(({
      headerReferences: _headers,
      footerReferences: _footers,
      ...current
    }) => ({
      ...current,
      ...headerReferences !== undefined && { headerReferences },
      ...footerReferences !== undefined && { footerReferences }
    }));
    return op ? this.commitOpsOnSession([op]) : false;
  }
  stageFinalSectionPropertiesOnSession(options) {
    const staged = stagedFinalSectionProperties({
      ...options,
      author: this.author
    });
    const op = staged && this.finalSectionOperation(() => staged);
    return op ? this.commitOpsOnSession([op]) : false;
  }
  projectComparisonStoriesOnSession(mode) {
    const copy = this.fork();
    const handles = copy.listStoryHandlesInternal();
    const ids = new Set;
    let present = false;
    if (mode === "with-revision-census") {
      for (const change of copy.currentFinalSectionProperties()?.propertyChanges ?? []) {
        ids.add(change.info.id);
        present = true;
      }
    }
    const operations = [];
    const session = copy.engine.session;
    const unsubscribe = session.onCommitted(({ ops }) => operations.push(...ops));
    let stories;
    try {
      copy.promoteSuggestionsOnSession(session);
      for (const handle of handles) {
        const state = copy.getEditableStoryState(handle);
        if (!state)
          continue;
        const pending = copy.pendingSuggestionIdsForStory(handle, state);
        if (pending.size > 0)
          throw pendingSuggestionRefusal(copy.suggestionRefusals, pending, "project a story holding a suggestion the session will not accept");
        if (mode === "with-revision-census") {
          const stats = getTrackedChangeStatsFromDoc(state.doc);
          for (const id of stats.ids)
            ids.add(id);
          present ||= stats.present;
        }
      }
      stories = handles.map((handle) => {
        const exists = copy.resolveStoryOnSession(session, handle, "final");
        return { handle, snapshot: exists ? copy.snapshotStory(handle) : null };
      });
    } finally {
      unsubscribe();
    }
    if (operations.length > 0)
      this.commitOpsOnSession(operations);
    return { stories, revisions: { ids: [...ids], present } };
  }
  stagePackageResourcesOnSession(resources) {
    const before = this.baseDocument;
    this.commitOpsOnSession([
      packageResourcesOpOf({
        before,
        after: { ...before, package: { ...before.package, ...resources } }
      })
    ]);
  }
  applyRoomJournal(journal) {
    for (const batch of journal) {
      const expectedRevision = this.roomRevision + 1;
      if (batch.revision !== expectedRevision)
        throw new FolioRoomJournalError({
          message: `The room journal skips from revision ${this.roomRevision} to ${batch.revision}.`,
          reason: "revisionGap",
          expectedRevision,
          receivedRevision: batch.revision
        });
      if (batch.ops.length > 0)
        this.commitOpsOnSession(batch.ops);
      this.roomRevision = batch.revision;
    }
  }
  commitOpsOnSession(ops) {
    const prepared = this.engine.session.prepareOperations(this.state, ops);
    if (prepared.isErr()) {
      if (prepared.error.reason === "noChange")
        return false;
      throw prepared.error;
    }
    return this.publishOnSession(prepared.value);
  }
  stageMappedSectionBoundariesOnSession(options) {
    const { session } = this.engine;
    const result = stageSectionBoundaryOperations({
      document: readModel(session.document),
      accepted: () => this.resolvedSessionCopy(session, "final").state.doc,
      target: options.target,
      originalRevisionIdSeed: options.originalRevisionIdSeed,
      revisionStamp: options.revision,
      author: this.author,
      maxRanges: options.maxRanges,
      mapTargetProperties: options.mapTargetProperties
    });
    if (result.status !== "matched")
      return result;
    return {
      status: "matched",
      rangeCount: result.operations.length,
      nextRevisionId: result.nextRevisionId,
      documentChanged: result.operations.length > 0 && this.commitOpsOnSession(result.operations)
    };
  }
  get baseDocument() {
    return readModel(this.engine.session.document);
  }
  publishOnSession(commit) {
    const { session } = this.engine;
    const published = publishCanonicalProjection({
      state: commit.selection.anchor.story === OP_STORIES.MAIN ? this.state : canonicalStoryState(session, commit.transaction.before),
      commit,
      session
    });
    if (published.isErr())
      throw published.error;
    this.state = canonicalReviewerState(session);
    return true;
  }
  resolveOnSession(prepared) {
    if (prepared.isErr()) {
      const { error } = prepared;
      if (error.reason === "noChange")
        return { resolved: false, reason: "noChange" };
      if (error.ground.rule === CANONICAL_RULE.contentControlLock)
        return { resolved: false, reason: "lockHeld" };
      throw error;
    }
    const absorptions = prepared.value.touched.absorbed ?? [];
    const sourceSnapshotForStory = (story) => this.pendingSuggestionSource(story);
    const absorption = absorptions.length === 0 ? null : this.pendingSuggestions.prepareAbsorption({
      survivors: new Map(absorptions.map(({ absorbed, survivor }) => [absorbed, survivor])),
      activeSuggestionIds: this.activeSuggestionIds(),
      sourceSnapshotForStory
    });
    this.publishOnSession(prepared.value);
    absorption?.({
      sourceSnapshotForStory,
      activeSuggestionIds: this.activeSuggestionIds()
    });
    const savedAbsorptions = new Map;
    this.pendingSuggestions.placeRemovedAnchors({
      activeSuggestionIds: this.activeSuggestionIds(),
      stateForStory: (story) => this.getEditableStoryState(story),
      savedSource: (story) => this.pendingSuggestionSource(story, savedAbsorptions),
      absorptionsForStory: (story) => savedAbsorptions.get(canonicalJson(canonicalOpStory(story))) ?? []
    });
    return {
      resolved: true,
      lockHeld: prepared.value.lockHeld ?? [],
      absorbedBlocks: absorptions.map(({ absorbed, survivor }) => ({
        blockId: absorbed,
        survivorBlockId: survivor
      }))
    };
  }
  finalSectionOperation(resolve) {
    const next = resolve(this.currentFinalSectionProperties() ?? {});
    if (!next)
      return null;
    const applied = sectionPropertiesAt(this.baseDocument, canonicalFinalSectionIndex(this.baseDocument)) ?? {};
    return createCanonicalSectionPropertiesOperation(this.baseDocument, sectionResolutionPatch({ current: applied, next }));
  }
  storyResolutions(resolution) {
    const stories = this.listStoryHandlesInternal().toSorted((left, right) => Number(left.type === "main") - Number(right.type === "main")).flatMap((handle) => {
      const state = this.getEditableStoryState(handle);
      if (!state)
        return [];
      const story = canonicalOpStory(handle);
      const listed = listedRevisionGroups(state.doc);
      const records = storyRevisionIds(this.baseDocument, story);
      if (listed.length === 0 && records.size === 0)
        return [];
      const owners = suggestionOwnersInStory(this.baseDocument, story);
      const listedIds = new Set(listed.flatMap(({ groupIds }) => groupIds));
      const unlisted = [...records].filter((id) => !listedIds.has(id) && !owners.has(id));
      if (listed.length === 0 && unlisted.length === 0)
        return [];
      const freeUnlisted = [];
      if (unlisted.length > 0) {
        const unlistedLocks = canonicalRevisionLocks({
          document: this.baseDocument,
          story,
          groups: unlisted.map((id) => [id]),
          decision: resolution,
          admission: this.engine.session.lockAdmission
        });
        const heldUnlisted = new Set(unlistedLocks.held.flatMap(({ ids }) => ids));
        for (const id of unlisted)
          if (!heldUnlisted.has(id))
            freeUnlisted.push(id);
      }
      const changes = listed.flatMap(({ id, groupIds }) => {
        const suggestionId = owners.get(id) ?? null;
        return resolution === "accept" && suggestionId !== null ? [] : [{ id, groupIds, suggestionId }];
      });
      const locks = canonicalRevisionLocks({
        document: this.baseDocument,
        story,
        groups: changes.map(({ groupIds }) => groupIds),
        decision: resolution,
        admission: this.engine.session.lockAdmission
      });
      const held = new Map(locks.held.flatMap(({ ids, violation }) => ids.map((id) => [id, violation])));
      const carried = revisionIdsCarriedByResolution(state.doc, resolution);
      return [
        {
          source: { story, freeUnlisted, listedCount: listed.length },
          changes: changes.map(({ id, suggestionId, groupIds }) => {
            const { carries, moves } = carriedByGroup(id, groupIds, carried);
            return {
              id,
              suggestionId,
              groupIds,
              violation: held.get(id),
              carries,
              moves
            };
          })
        }
      ];
    });
    const classified = classifyReviewLocks({
      stories,
      grouping: "whole-proposal"
    });
    const ops = [];
    const skipped = [];
    const stagedIds = [];
    let count = 0;
    for (const {
      source: { story, freeUnlisted, listedCount },
      changes
    } of classified.stories) {
      const revisionIds = new Set;
      for (const entry of changes) {
        switch (entry.type) {
          case "held":
            skipped.push({
              id: entry.change.id,
              reason: CONTENT_CONTROL_LOCK,
              message: entry.message
            });
            break;
          case "free":
            count++;
            stagedIds.push(entry.change.id);
            for (const id of entry.change.groupIds)
              revisionIds.add(id);
            break;
          default: {
            const unhandled = entry;
            return panic("Unknown classified review lock", {
              entry: unhandled
            });
          }
        }
      }
      if (listedCount === 0 || revisionIds.size > 0)
        for (const id of freeUnlisted)
          revisionIds.add(id);
      if (revisionIds.size > 0)
        ops.push({
          type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
          story,
          revisionIds: [...revisionIds],
          decision: resolution
        });
    }
    return {
      ops,
      count,
      skipped,
      stagedIds,
      heldSuggestionIds: classified.heldSuggestionIds
    };
  }
  snapshotOnSession(story) {
    if (story.type === "main")
      return this.snapshotOf(this.state);
    const snapshot = this.snapshotStory(story);
    if (!snapshot)
      throw new FolioDocumentStoryNotFoundError({
        message: `Document story ${JSON.stringify(story)} was not found.`,
        story
      });
    return snapshot;
  }
  applyDocumentOperationsOnSession({
    operations,
    story,
    batch,
    snapshot,
    author,
    revisionStamp,
    wordDiff,
    tableTemplates,
    replacementBackground,
    undefinedReferences,
    restagesSuggestions
  }) {
    const sourceSnapshot = snapshot ?? this.snapshotOnSession(story);
    const operationAuthor = author ?? this.author;
    const activeBefore = this.activeSuggestionIds();
    const result = operations.apply({
      snapshot: sourceSnapshot,
      batch,
      story: story.type === "main" ? "main" : story,
      author: operationAuthor,
      ...revisionStamp !== undefined && { revisionStamp },
      ...wordDiff !== undefined && { wordDiff },
      ...tableTemplates !== undefined && { tableTemplates },
      ...replacementBackground !== undefined && { replacementBackground },
      undefinedReferences,
      ...restagesSuggestions === true ? { restagesSuggestions } : { pendingSuggestionIds: activeBefore }
    });
    if (result.status === "committed") {
      for (const operation of result.applied) {
        this.reserveRevisions(operation.revisionIds ?? []);
        if (operation.revisionId !== undefined)
          this.reserveRevisions([operation.revisionId]);
      }
    }
    if (batch.mode === "suggested") {
      const activeSuggestionIds = this.activeSuggestionIds();
      for (const id of activeBefore)
        activeSuggestionIds.add(id);
      this.pendingSuggestions.recordApplied({
        snapshot: sourceSnapshot,
        story,
        operations: batch.operations,
        applied: result.applied,
        author: operationAuthor,
        activeSuggestionIds
      });
    }
    return result;
  }
  snapshot() {
    return this.snapshotOf(this.state);
  }
  pendingSuggestionIdsForStory(story, state) {
    const ids = new Set(getSuggestions(state).map(({ suggestionId }) => suggestionId));
    for (const suggestionId of suggestionOwnersInStory(this.baseDocument, canonicalOpStory(story)).values())
      ids.add(suggestionId);
    for (const suggestionId of suggestedCommentOwnersInStory(this.baseDocument, canonicalOpStory(story)))
      ids.add(suggestionId);
    return ids;
  }
  activeSuggestionIds() {
    const active = new Set;
    if (pendingSuggestionIdsIn(this.baseDocument).size === 0)
      return active;
    for (const handle of this.listStoryHandlesInternal()) {
      const state = this.getEditableStoryState(handle);
      if (state === null)
        continue;
      for (const id of this.pendingSuggestionIdsForStory(handle, state))
        active.add(id);
    }
    return active;
  }
  exportPendingSuggestions() {
    const active = this.activeSuggestionIds();
    const savedAbsorptions = new Map;
    return this.pendingSuggestions.exportPendingSuggestions({
      activeSuggestionIds: active,
      snapshotForStory: (story) => this.pendingSuggestionSource(story, savedAbsorptions),
      stateForStory: (story) => this.getEditableStoryState(story),
      absorptionsForStory: (story) => savedAbsorptions.get(canonicalJson(canonicalOpStory(story))) ?? []
    });
  }
  pendingSuggestionSource(story, absorptions) {
    if (!this.getEditableStoryState(story))
      return null;
    const document = this.savedDocument(absorptions === undefined ? undefined : {
      onAbsorptions: (resolvedStory, absorbed) => {
        absorptions.set(canonicalJson(resolvedStory), absorbed);
      }
    });
    const created = createCanonicalSession(document, document.package.styles, {
      lockAdmission: this.engine.session.lockAdmission
    });
    if (created.isErr())
      throw created.error;
    const saved = new FolioDocxReviewer({
      baseDocument: document,
      originalBuffer: this.originalBuffer,
      state: canonicalReviewerState(created.value),
      author: this.author,
      engine: { type: "canonical", session: created.value },
      positionalParaIds: this.positionalParaIds
    }).getEditableStoryState(story);
    return saved ? createFolioAIEditSnapshotWithStyleResolver(saved.doc, getDocumentStyleResolver(saved)) : null;
  }
  loadPendingSuggestions(records) {
    return this.pendingSuggestions.loadPendingSuggestions({
      records,
      snapshotForStory: (story) => this.snapshotStory(story),
      sourceSnapshotForStory: (story) => this.pendingSuggestionSource(story),
      apply: (record, snapshot) => {
        const restage = {
          undefinedReferences: "refuse",
          restagesSuggestions: true,
          story: record.story,
          batch: {
            version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
            operations: [record.operation],
            mode: "suggested"
          },
          snapshot,
          author: record.author
        };
        const result = this.applyDocumentOperationsOnSession({
          ...restage,
          operations: this.engine.operations
        });
        return { applied: result.applied, skipped: result.skipped };
      },
      activeSuggestionIds: () => this.activeSuggestionIds()
    });
  }
  readNumberingDefinitions(story = MAIN_STORY) {
    const doc = story.type === "main" ? this.state.doc : this.readSecondaryStoryDoc(story);
    if (!doc)
      return null;
    const numbering = storyOwnNumbering({
      current: this.baseDocument.package.numbering,
      loaded: this.loadedDocument.package.numbering,
      doc
    });
    return numberingLevelsOf(numbering).toSorted((left, right) => left.numId - right.numId || left.level - right.level);
  }
  getDocumentProperties() {
    const properties = this.baseDocument.package.properties;
    if (!properties) {
      return null;
    }
    return Object.freeze({
      ...properties,
      ...properties.created !== undefined ? { created: new Date(properties.created.getTime()) } : {},
      ...properties.modified !== undefined ? { modified: new Date(properties.modified.getTime()) } : {}
    });
  }
  snapshotStory(story) {
    const state = this.getEditableStoryState(story);
    return state ? this.snapshotOf(state) : null;
  }
  snapshotReviewedStoryInternal(options = {}) {
    const story = options.story ?? MAIN_STORY;
    const view = options.view ?? "final";
    if (!isFolioReviewedView(view)) {
      throw new UnsupportedFolioReviewedViewError({
        message: "Unsupported reviewed document view.",
        receivedView: view
      });
    }
    if (view !== "current-markup")
      return this.resolvedReader(view).snapshotReviewedStoryInternal({
        story,
        view: "current-markup"
      });
    const sourceState = this.getEditableStoryState(story);
    return sourceState ? this.snapshotOf(sourceState) : null;
  }
  storyTables({
    story = MAIN_STORY,
    view = "final"
  } = {}) {
    if (!isFolioReviewedView(view)) {
      throw new UnsupportedFolioReviewedViewError({
        message: "Unsupported reviewed document view.",
        receivedView: view
      });
    }
    if (view !== "current-markup")
      return this.resolvedReader(view).storyTables({
        story,
        view: "current-markup"
      });
    const sourceState = this.getEditableStoryState(story);
    return sourceState ? folioStoryTables(sourceState.doc) : [];
  }
  matchStoryTableGeometry(input) {
    assertFolioOptions(MATCH_STORY_TABLE_GEOMETRY_OPTIONS, input);
    const { story = MAIN_STORY, targetTables, pairings, revisionStamp } = input;
    const state = this.getEditableStoryState(story);
    if (!state || pairings.length === 0) {
      return revisionStamp.idSeed;
    }
    {
      const matched = matchTableGeometryOperations({
        story: canonicalOpStory(story),
        baseTables: folioStoryTables(state.doc),
        targetTables,
        pairings,
        revision: {
          author: this.author,
          date: revisionStamp.date,
          idSeed: revisionStamp.idSeed
        }
      });
      if (matched.status === "unaddressable")
        throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.internal, "A paired table cell holds no paragraph to address it by.");
      if (matched.operations.length > 0)
        this.commitOpsOnSession(matched.operations);
      return matched.nextRevisionId;
    }
  }
  readReviewedStory(options = {}) {
    const story = options.story ?? MAIN_STORY;
    const view = options.view ?? "final";
    const snapshot = this.snapshotReviewedStoryInternal({ story, view });
    if (!snapshot) {
      return null;
    }
    return {
      story,
      view,
      snapshot,
      text: formatStorySnapshotForLLM(snapshot, view === "current-markup"),
      changes: getTrackedChangesFromSnapshot(snapshot)
    };
  }
  resolveReviewedStory(input) {
    assertFolioOptions(RESOLVE_REVIEWED_STORY_OPTIONS, input);
    const { story = MAIN_STORY, view } = input;
    return this.resolveStoryOnSession(this.engine.session, story, view);
  }
  applyOperations(operations, options) {
    assertFolioOptions(APPLY_OPERATIONS_OPTIONS, options);
    const internal = {
      story: MAIN_STORY,
      batch: {
        version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
        operations,
        mode: options.mode ?? "tracked-changes"
      },
      ...options.snapshot !== undefined && { snapshot: options.snapshot },
      ...options.revisionStamp !== undefined && {
        revisionStamp: options.revisionStamp
      },
      ...options.wordDiff !== undefined && { wordDiff: options.wordDiff },
      undefinedReferences: options.undefinedReferences
    };
    const { applied, skipped } = this.applyDocumentOperationsOnSession({
      ...internal,
      operations: this.engine.operations
    });
    return { applied, skipped };
  }
  applyDocumentOperations(batch, options) {
    assertFolioOptions(APPLY_DOCUMENT_OPERATIONS_OPTIONS, options);
    const internal = {
      story: MAIN_STORY,
      batch: parseFolioDocumentOperationBatch(batch),
      ...options.snapshot !== undefined && { snapshot: options.snapshot },
      ...options.revisionStamp !== undefined && {
        revisionStamp: options.revisionStamp
      },
      ...options.wordDiff !== undefined && { wordDiff: options.wordDiff },
      undefinedReferences: options.undefinedReferences
    };
    return this.applyDocumentOperationsOnSession({
      ...internal,
      operations: this.engine.operations
    });
  }
  applyDocumentOperationsToStory(input) {
    assertFolioOptions(APPLY_DOCUMENT_OPERATIONS_TO_STORY_OPTIONS, input);
    const {
      story,
      batch,
      snapshot,
      revisionStamp,
      wordDiff,
      tableTemplates,
      replacementBackground,
      undefinedReferences
    } = input;
    const internal = {
      story,
      batch: parseFolioDocumentOperationBatch(batch),
      ...snapshot !== undefined && { snapshot },
      ...revisionStamp !== undefined && { revisionStamp },
      ...wordDiff !== undefined && { wordDiff },
      ...tableTemplates !== undefined && { tableTemplates },
      ...replacementBackground !== undefined && { replacementBackground },
      undefinedReferences
    };
    return this.applyDocumentOperationsOnSession({
      ...internal,
      operations: this.engine.operations
    });
  }
  undoDocumentOperations(undoHandle) {
    return this.engine.operations.undo(undoHandle);
  }
  getContent() {
    return [...this.snapshot().blocks];
  }
  getContentAsText(options = {}) {
    return formatStorySnapshotForLLM(this.snapshot(), options.annotated === true);
  }
  getNotesAsText() {
    const lines = [];
    const placements = this.headerFooterPlacements();
    for (const handle of this.listStoryHandlesInternal()) {
      if (handle.type === "main")
        continue;
      const text = this.getStoryText(handle);
      if (text.length === 0)
        continue;
      switch (handle.type) {
        case "header":
        case "footer": {
          const source = this.getHeaderFooterStory(handle);
          if (!source)
            panic("A listed document story no longer exists", {
              story: handle
            });
          const roles = placements.byPart.get(`${handle.type}:${handle.relationshipId}`);
          const label = roles ? describePlacements(roles, placements.sectionCount) : source.hdrFtrType;
          lines.push(`[${handle.type} ${label}] ${text}`);
          break;
        }
        case "footnote":
        case "endnote":
          lines.push(`[${handle.type} #${handle.noteId}] ${text}`);
          break;
        default: {
          const unreachable = handle;
          return unreachable;
        }
      }
    }
    return lines.join(`
`);
  }
  listStoryHandlesInternal() {
    const pkg = this.baseDocument.package;
    const handles = [{ type: "main" }];
    for (const relationshipId of pkg.headers?.keys() ?? []) {
      handles.push({ type: "header", relationshipId });
    }
    for (const relationshipId of pkg.footers?.keys() ?? []) {
      handles.push({ type: "footer", relationshipId });
    }
    for (const footnote of pkg.footnotes ?? []) {
      if (!isSeparatorFootnote(footnote)) {
        handles.push({ type: "footnote", noteId: footnote.id });
      }
    }
    for (const endnote of pkg.endnotes ?? []) {
      if (!isSeparatorEndnote(endnote)) {
        handles.push({ type: "endnote", noteId: endnote.id });
      }
    }
    const retired = this.engine.session.retiredHeaderFooters();
    return handles.filter((handle) => {
      if (handle.type === "header" || handle.type === "footer") {
        const key = headerFooterStoryKey(handle);
        return !retired.has(key);
      }
      return true;
    });
  }
  listStories() {
    return this.listStoryHandlesInternal().map((handle) => ({
      handle,
      text: this.getStoryText(handle)
    }));
  }
  readStory(handle) {
    const stories = this.listStories();
    if (handle.type === "main") {
      return stories.at(0) ?? null;
    }
    if (handle.type === "header" || handle.type === "footer") {
      return stories.find(({ handle: candidate }) => candidate.type === handle.type && candidate.relationshipId === handle.relationshipId) ?? null;
    }
    return stories.find(({ handle: candidate }) => (candidate.type === "footnote" || candidate.type === "endnote") && candidate.type === handle.type && candidate.noteId === handle.noteId) ?? null;
  }
  getChanges(filter) {
    const changes = [
      ...getTrackedChangesFromDoc(this.state.doc),
      ...(this.currentFinalSectionProperties()?.propertyChanges ?? []).map(({ info }) => ({
        id: info.id,
        type: "sectionPropertiesChanged",
        author: info.author,
        date: info.date ?? null,
        text: "",
        blockId: null
      }))
    ];
    if (!filter)
      return changes;
    return changes.filter((change) => (filter.author === undefined || change.author === filter.author) && (filter.type === undefined || change.type === filter.type));
  }
  getComments(filter) {
    const anchors = this.commentAnchors();
    const covered = new Set;
    for (const story of this.listStoryHandlesInternal()) {
      const doc = story.type === "main" ? this.state.doc : this.readSecondaryStoryDoc(story);
      if (!doc)
        continue;
      for (const id of coveredCommentIdsInProseDoc(doc))
        covered.add(id);
    }
    const definitions = this.keptCommentThreads(this.currentCommentDefinitions(), this.state).filter(({ id, parentId, anchorKind }) => anchorKind !== "range" || parentId !== undefined || covered.has(id));
    if (definitions.length === 0) {
      return [];
    }
    const repliesByParent = new Map;
    const topLevel = [];
    for (const comment of definitions) {
      if (comment.parentId === undefined) {
        topLevel.push(comment);
        continue;
      }
      const siblings = repliesByParent.get(comment.parentId) ?? [];
      siblings.push(comment);
      repliesByParent.set(comment.parentId, siblings);
    }
    const threads = topLevel.map((comment) => {
      const anchor = anchors.get(comment.id);
      return {
        id: comment.id,
        author: comment.author,
        date: comment.date ?? null,
        text: commentPlainText(comment),
        anchoredText: anchor?.text ?? "",
        blockId: anchor?.blockId ?? null,
        story: anchor?.story ?? null,
        replies: (repliesByParent.get(comment.id) ?? []).map((reply) => ({
          id: reply.id,
          author: reply.author,
          date: reply.date ?? null,
          text: commentPlainText(reply)
        })),
        done: comment.done ?? false
      };
    });
    if (!filter) {
      return threads;
    }
    return threads.filter((thread) => (filter.author === undefined || thread.author === filter.author) && (filter.done === undefined || thread.done === filter.done));
  }
  deleteComments(selector) {
    assertFolioOptions(DELETE_COMMENTS_OPTIONS, selector);
    const comments = this.currentCommentDefinitions();
    const requested = selector.ids !== undefined ? new Set(selector.ids) : new Set(comments.filter(({ author }) => author === selector.author).map(({ id }) => id));
    const removed = new Set;
    const roots = new Map;
    const knownIds = new Set(comments.map(({ id }) => id));
    for (const { id, parentId } of comments) {
      if (!requested.has(id) || removed.has(id))
        continue;
      for (const descendant of commentThreadIds(comments, id)) {
        removed.add(descendant);
        roots.delete(descendant);
      }
      roots.set(id, parentId !== undefined && knownIds.has(parentId) ? "reply" : "thread");
    }
    if (removed.size === 0)
      return { deleted: [] };
    const prepared = this.engine.session.prepareOperations(this.state, [...roots].map(([id, scope]) => ({
      type: DOCUMENT_OP_TYPES.DELETE_COMMENT,
      id,
      scope
    })));
    if (prepared.isErr())
      throw prepared.error;
    this.publishOnSession(prepared.value);
    return { deleted: [...removed].sort((left, right) => left - right) };
  }
  currentCommentDefinitions() {
    return [...this.baseDocument.package.document.comments ?? []];
  }
  replyTo(target, input) {
    assertFolioOptions(REPLY_OPTIONS, input);
    const parentId = typeof target === "number" ? target : target.id;
    return this.replyOnSession(this.engine.session, parentId, input);
  }
  resolveComment(commentId, options = {}) {
    assertFolioOptions(RESOLVE_COMMENT_OPTIONS, options);
    const resolved = options.resolved ?? true;
    return this.resolveCommentOnSession(this.engine.session, commentId, resolved);
  }
  commitCommentOnSession(session, command) {
    const compiled = compileCanonicalComments({
      document: readModel(session.document),
      command,
      idLease: session.idLease
    });
    if (compiled.isErr())
      throw compiled.error;
    if (compiled.value.ops.length === 0)
      return;
    const prepared = session.prepareOperations(this.state, compiled.value.ops);
    if (prepared.isErr())
      throw prepared.error;
    this.publishOnSession(prepared.value);
  }
  replyOnSession(session, parentId, input) {
    const document = readModel(session.document);
    if (!(document.package.document.comments ?? []).some(({ id }) => id === parentId))
      return null;
    const id = freshCommentId(document, session.idLease);
    if (id.isErr())
      throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.idSpace, "No comment id is left to give the reply.");
    const author = input.author ?? this.author;
    const date = input.date ?? new Date().toISOString();
    this.commitCommentOnSession(session, {
      type: "create",
      anchor: { kind: "reply", parentId },
      comment: {
        id: id.value,
        author,
        done: false,
        date,
        ...input.initials !== undefined && { initials: input.initials },
        content: canonicalCommentBody(document, input.text, session.idLease)
      }
    });
    return { id: id.value, author, date, text: input.text };
  }
  resolveCommentOnSession(session, commentId, resolved) {
    const target = (readModel(session.document).package.document.comments ?? []).find(({ id }) => String(id) === commentId);
    if (!target)
      return false;
    this.commitCommentOnSession(session, {
      type: "resolve",
      id: target.id,
      status: resolved ? "resolved" : "open"
    });
    return true;
  }
  headerFooterPlacements() {
    const records = [];
    this.state.doc.descendants((node) => {
      if (node.type.name !== "paragraph")
        return true;
      const record = sectionPropertiesOf(node);
      if (record && !records.includes(record))
        records.push(record);
      return false;
    });
    const final = this.currentFinalSectionProperties();
    if (final)
      records.push(final);
    const byPart = new Map;
    for (const [index, record] of records.entries()) {
      const place = (part, type, rId) => {
        const key = `${part}:${rId}`;
        byPart.set(key, [
          ...byPart.get(key) ?? [],
          { type, section: index + 1 }
        ]);
      };
      for (const { type, rId } of record.headerReferences ?? [])
        place("header", type, rId);
      for (const { type, rId } of record.footerReferences ?? [])
        place("footer", type, rId);
    }
    return { byPart, sectionCount: records.length };
  }
  currentFinalSectionProperties() {
    return this.baseDocument.package.document.finalSectionProperties;
  }
  acceptChange(target) {
    return this.resolveChangeOnSession(target, "accept");
  }
  rejectChange(target, options = {}) {
    assertFolioOptions(REJECT_CHANGE_OPTIONS, options);
    if (options.mode === FOLIO_REJECT_MODES.TRACKED)
      return this.counterRejectChanges([revisionIdOf(target)], options.date);
    return this.resolveChangeOnSession(target, "reject");
  }
  rejectChanges(targets, options = {}) {
    assertFolioOptions(REJECT_CHANGES_OPTIONS, options);
    if (options.mode === FOLIO_REJECT_MODES.TRACKED)
      return this.counterRejectChanges(targets.map(revisionIdOf), options.date);
    return targets.map((target) => this.resolveChangeOnSession(target, "reject")).every(Boolean);
  }
  acceptSuggestion(suggestionId, options = {}) {
    assertFolioOptions(ACCEPT_SUGGESTION_OPTIONS, options);
    return this.resolveSuggestionOnSession(this.engine.session, suggestionId, "accept", options.author ?? this.author);
  }
  rejectSuggestion(suggestionId) {
    return this.resolveSuggestionOnSession(this.engine.session, suggestionId, "reject", this.author);
  }
  acceptAll() {
    return this.resolveAllOnSession(this.engine.session, "accept");
  }
  rejectAll(options = {}) {
    assertFolioOptions(REJECT_ALL_OPTIONS, options);
    if (options.mode === FOLIO_REJECT_MODES.TRACKED)
      return this.counterRejectAll(options.date);
    return this.resolveAllOnSession(this.engine.session, "reject");
  }
  reauthorChanges(targets, input) {
    assertFolioOptions(REAUTHOR_OPTIONS, input);
    const { author, date = new Date().toISOString() } = input;
    const stories = this.listStoryHandlesInternal().flatMap((handle) => {
      const state = this.getEditableStoryState(handle);
      if (!state)
        return [];
      const story = canonicalOpStory(handle);
      return [
        {
          story,
          groups: listedRevisionGroups(state.doc),
          owners: suggestionOwnersInStory(this.baseDocument, story),
          members: new Set
        }
      ];
    });
    const main = stories.find(({ story }) => story === OP_STORIES.MAIN);
    const sectionIds = new Set((this.currentFinalSectionProperties()?.propertyChanges ?? []).map(({ info }) => info.id));
    for (const id of targets.map(revisionIdOf)) {
      const entry = sectionIds.has(id) && main !== undefined ? { story: main, group: [id] } : stories.map((story) => ({
        story,
        group: story.groups.find(({ groupIds }) => groupIds.includes(id))?.groupIds
      })).find(({ group }) => group !== undefined);
      if (entry?.group === undefined)
        return false;
      for (const member of entry.group)
        entry.story.members.add(member);
    }
    const ops = [];
    for (const { story, owners, members } of stories) {
      if (members.size === 0)
        continue;
      const suggested = [...members].find((id) => owners.has(id));
      if (suggested !== undefined)
        throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, `Change ${String(suggested)} is a pending suggestion; accept it to attribute it.`);
      ops.push({
        type: DOCUMENT_OP_TYPES.SET_REVISION_INFO,
        story,
        infos: revisionInfosIn(this.baseDocument, story, members).map(({ id }) => ({ id, author, date }))
      });
    }
    if (ops.length === 0)
      return true;
    const prepared = this.engine.session.prepareOperations(this.state, ops);
    if (prepared.isErr()) {
      if (prepared.error.reason === "noChange")
        return true;
      if (prepared.error.ground.rule === CANONICAL_RULE.contentControlLock)
        return false;
      throw prepared.error;
    }
    return this.publishOnSession(prepared.value);
  }
  counterRejectChanges(ids, date) {
    const story = OP_STORIES.MAIN;
    const listed = listedRevisionGroups(this.state.doc);
    const changes = this.getChanges();
    const owners = suggestionOwnersInStory(this.baseDocument, story);
    const reversed = new Set;
    const own = [];
    const groups = [];
    const seen = new Set;
    for (const id of ids) {
      const group = listed.find(({ groupIds }) => groupIds.includes(id)) ?? {
        id,
        groupIds: [id]
      };
      const change = changes.find((entry) => entry.id === group.id);
      if (change === undefined)
        return false;
      if (seen.has(group.id))
        continue;
      seen.add(group.id);
      if (group.groupIds.some((member) => owners.has(member)))
        throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, `Change ${String(id)} is a pending suggestion; reject it without tracking.`);
      groups.push(group.groupIds);
      for (const member of group.groupIds)
        if (change.author === this.author)
          own.push(member);
        else
          reversed.add(member);
    }
    const locks = canonicalRevisionLocks({
      document: this.baseDocument,
      story,
      groups,
      decision: "reject",
      admission: this.engine.session.lockAdmission
    });
    if (locks.held.length > 0)
      return false;
    return this.commitCounterRejection({
      targets: reversed.size === 0 ? [] : [{ story, revisionIds: reversed }],
      rejected: own.length === 0 ? [] : [{ story, revisionIds: own }],
      section: null,
      date
    }).resolved;
  }
  counterRejectAll(date) {
    const targets = [];
    const rejected = [];
    const skipped = [];
    const staged = [];
    for (const handle of this.listStoryHandlesInternal()) {
      const state = this.getEditableStoryState(handle);
      if (!state)
        continue;
      const story = canonicalOpStory(handle);
      const owners = suggestionOwnersInStory(this.baseDocument, story);
      const authors = new Map(getTrackedChangesFromDoc(state.doc).map(({ id, author }) => [
        id,
        author
      ]));
      const changes = listedRevisionGroups(state.doc).filter(({ groupIds }) => !groupIds.some((id) => owners.has(id)));
      const locks = canonicalRevisionLocks({
        document: this.baseDocument,
        story,
        groups: changes.map(({ groupIds }) => groupIds),
        decision: "reject",
        admission: this.engine.session.lockAdmission
      });
      const reversed = new Set;
      const own = [];
      for (const { id, groupIds } of changes) {
        if (locks.held.some(({ ids }) => ids.includes(id))) {
          skipped.push(lockSkip(id));
          continue;
        }
        staged.push(id);
        const into = authors.get(id) === this.author ? own : null;
        for (const member of groupIds) {
          if (into === null)
            reversed.add(member);
          else
            into.push(member);
        }
      }
      if (reversed.size > 0)
        targets.push({ story, revisionIds: reversed });
      if (own.length > 0)
        rejected.push({ story, revisionIds: own });
    }
    const sectionChanges = this.currentFinalSectionProperties()?.propertyChanges ?? [];
    const foreignSection = sectionChanges.find(({ info }) => info.author !== this.author);
    if (foreignSection !== undefined)
      throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, `Change ${String(foreignSection.info.id)} has no tracked reversal: resolve it without tracking.`);
    const section = this.finalSectionOperation((current) => resolveSectionChanges(current, "reject"));
    staged.push(...sectionChanges.map(({ info }) => info.id));
    if (staged.length === 0)
      return { resolved: 0, skipped };
    const outcome = this.commitCounterRejection({
      targets,
      rejected,
      section,
      date
    });
    if (outcome.resolved)
      return {
        resolved: staged.length,
        skipped,
        ...outcome.absorbedBlocks.length === 0 ? {} : { absorbedBlocks: outcome.absorbedBlocks }
      };
    if (outcome.reason === "lockHeld")
      skipped.push(...staged.map(lockSkip));
    return { resolved: 0, skipped };
  }
  commitCounterRejection({
    targets,
    rejected,
    section,
    date = new Date().toISOString()
  }) {
    const { session } = this.engine;
    for (const { story, revisionIds } of rejected) {
      const held = ownedRevisionInside(storyBody(this.baseDocument, story).content, new Set(revisionIds), suggestionOwnersInStory(this.baseDocument, story));
      if (held !== undefined)
        throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, `Change ${String(held)} is a pending suggestion inside a change being rejected; resolve the suggestion first.`);
    }
    const plan = planCounterRevisions({
      document: this.baseDocument,
      targets,
      stamp: { author: this.author, date },
      ...session.idLease === undefined ? {} : { lease: session.idLease }
    });
    if (plan.isErr())
      throw canonicalReviewerConditionRefusal(CANONICAL_CONDITION.invalidRequest, plan.error.message);
    return this.resolveOnSession(session.prepareResolve(this.state, {
      revisionIds: [],
      resolution: "reject",
      before: [
        ...section === null ? [] : [section],
        ...plan.value.ops,
        ...rejected.toSorted(({ story: left }, { story: right }) => Number(left === OP_STORIES.MAIN) - Number(right === OP_STORIES.MAIN)).map(({ story, revisionIds }) => ({
          type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
          story,
          revisionIds,
          decision: "reject"
        }))
      ]
    }));
  }
  resolveChangeOnSession(target, resolution) {
    const { session } = this.engine;
    const id = revisionIdOf(target);
    const suggestionId = suggestionOwnersInStory(this.baseDocument, OP_STORIES.MAIN).get(id) ?? null;
    if (suggestionId !== null) {
      const adopted = this.resolveSuggestionOnSession(session, suggestionId, resolution, this.author);
      if (!adopted || resolution === "reject")
        return adopted;
    }
    const section = this.finalSectionOperation((current) => resolveSectionChange({ current, decision: resolution, id }));
    const prepared = session.prepareResolve(this.state, {
      revisionIds: [id],
      resolution,
      before: section ? [section] : []
    });
    if (prepared.isErr() && prepared.error.reason === "refused")
      return false;
    return this.resolveOnSession(prepared).resolved;
  }
  resolveSuggestionOnSession(session, suggestionId, resolution, author, story) {
    if (!this.activeSuggestionIds().has(suggestionId))
      return false;
    const prepared = session.prepareSuggestion(this.state, {
      suggestionId,
      resolution,
      author,
      date: new Date().toISOString(),
      ...story === undefined ? {} : { story }
    });
    if (prepared.isErr() && prepared.error.reason === "refused") {
      this.suggestionRefusals.set(suggestionId, prepared.error);
      return false;
    }
    return this.resolveOnSession(prepared).resolved;
  }
  resolveAllOnSession(session, resolution) {
    const recorded = this.pendingSuggestions.suggestionIds();
    for (const suggestionId of this.activeSuggestionIds()) {
      if (!recorded.has(suggestionId))
        return panic("A pending suggestion in the document has no record in the reviewer's registry", { suggestionId, resolution });
    }
    const stories = this.storyResolutions(resolution);
    const skipped = [...stories.skipped];
    const sectionIds = (this.currentFinalSectionProperties()?.propertyChanges ?? []).map(({ info }) => info.id);
    const section = this.finalSectionOperation((current) => resolveSectionChanges(current, resolution));
    const proposedComments = resolution === "reject" ? (this.baseDocument.package.document.comments ?? []).filter(({ suggestionId }) => suggestionId !== undefined && !stories.heldSuggestionIds.has(suggestionId)) : [];
    if (stories.ops.length === 0 && proposedComments.length === 0 && section === null)
      return { resolved: 0, skipped };
    const outcome = this.resolveOnSession(session.prepareResolve(this.state, {
      revisionIds: [],
      resolution,
      before: [
        ...proposedComments.map(({ id }) => ({
          type: DOCUMENT_OP_TYPES.DELETE_COMMENT,
          id,
          scope: "thread"
        })),
        ...section ? [section] : [],
        ...stories.ops
      ]
    }));
    if (!outcome.resolved) {
      if (outcome.reason === "noChange")
        return { resolved: 0, skipped };
      skipped.push(...[...stories.stagedIds, ...sectionIds].map((id) => ({
        id,
        reason: CONTENT_CONTROL_LOCK,
        message: `Resolving change ${String(id)} changes a locked content control.`
      })));
      return { resolved: 0, skipped };
    }
    return {
      resolved: stories.count + sectionIds.length,
      skipped,
      ...outcome.absorbedBlocks.length === 0 ? {} : { absorbedBlocks: outcome.absorbedBlocks }
    };
  }
  toResolvedDocument(decision) {
    return this.resolvedCopy(decision === "accept" ? "final" : "original").toDocument();
  }
  resolvedCopy(view) {
    return this.resolvedSessionCopy(this.engine.session, view);
  }
  resolvedReader(view) {
    return this.resolvedSessionReader(this.engine.session, view);
  }
  resolvedSessionReader(session, view) {
    const { document } = session;
    const held = this.resolvedSessionReaders.get(view)?.deref();
    if (held?.document === document)
      return held.reviewer;
    let reviewer = this.resolvedSessionCopy(session, view);
    const resolved = reviewer.baseDocument;
    if (documentStories(resolved).some((story) => storyLacksClosingParagraph(resolved, story))) {
      const closed = createCanonicalSession(resolved, resolved.package.styles, {
        lockAdmission: this.engine.session.lockAdmission
      });
      if (closed.isErr())
        throw closed.error;
      reviewer = new FolioDocxReviewer({
        baseDocument: readModel(closed.value.document),
        originalBuffer: this.originalBuffer,
        state: canonicalReviewerState(closed.value),
        author: this.author,
        engine: { type: "canonical", session: closed.value },
        positionalParaIds: new Set([
          ...this.positionalParaIds,
          ...closed.value.sourceMintedParaIds
        ])
      });
    }
    this.resolvedSessionReaders.set(view, new WeakRef({ document, reviewer }));
    return reviewer;
  }
  resolvedSessionCopy(session, view) {
    const document = readModel(session.document);
    const created = createCanonicalSession(document, document.package.styles, {
      lockAdmission: session.lockAdmission
    });
    if (created.isErr())
      throw created.error;
    const copy = new FolioDocxReviewer({
      baseDocument: document,
      originalBuffer: this.originalBuffer,
      state: canonicalReviewerState(created.value),
      author: this.author,
      engine: { type: "canonical", session: created.value },
      positionalParaIds: this.positionalParaIds
    });
    copy.pendingSuggestions = this.pendingSuggestions.clone();
    if (view === "final")
      copy.promoteSuggestionsOnSession(created.value);
    const resolution = view === "final" ? copy.acceptAll() : copy.rejectAll();
    if (resolution.skipped.length > 0)
      throw new CanonicalSessionError({
        reason: "refused",
        ground: { rule: CANONICAL_RULE.contentControlLock },
        message: `A locked content control prevents the ${view} view.`
      });
    const pending = pendingSuggestionIdsIn(copy.baseDocument);
    if (pending.size > 0)
      throw pendingSuggestionRefusal(copy.suggestionRefusals, pending, `read the ${view} view while suggestions remain pending`);
    return copy;
  }
  promoteSuggestionsOnSession(session) {
    for (const suggestionId of this.activeSuggestionIds())
      this.resolveSuggestionOnSession(session, suggestionId, "accept", this.author);
  }
  resolveStoryWithSuggestions({
    story,
    view,
    staged
  }) {
    const key = editableStoryKey(story);
    const reaching = new Set;
    for (const handle of this.listStoryHandlesInternal()) {
      if (editableStoryKey(handle) === key)
        continue;
      const other = this.getEditableStoryState(handle);
      for (const suggestionId of other ? this.pendingSuggestionIdsForStory(handle, other) : [])
        if (staged.has(suggestionId))
          reaching.add(suggestionId);
    }
    const copy = this.fork();
    const { session } = copy.engine;
    const operations = [];
    const unsubscribe = session.onCommitted(({ ops }) => operations.push(...ops));
    let resolved;
    try {
      for (const suggestionId of staged)
        copy.resolveSuggestionOnSession(session, suggestionId, view === "final" ? "accept" : "reject", this.author, reaching.has(suggestionId) ? canonicalOpStory(story) : undefined);
      const after = copy.getEditableStoryState(story);
      const pending = after ? copy.pendingSuggestionIdsForStory(story, after) : new Set;
      if (pending.size > 0)
        throw pendingSuggestionRefusal(copy.suggestionRefusals, pending, "resolve a story holding a suggestion the session will not resolve");
      resolved = copy.resolveStoryOnSession(session, story, view);
    } finally {
      unsubscribe();
    }
    if (operations.length > 0)
      this.commitOpsOnSession(operations);
    this.pendingSuggestions.forgetStoryRecords({
      story,
      suggestionIds: reaching
    });
    return resolved;
  }
  resolveStoryOnSession(session, story, view) {
    if (!isFolioResolvedReviewedView(view))
      throw new UnsupportedFolioReviewedViewError({
        message: "Only original and final views can replace editable story state.",
        receivedView: view
      });
    const state = this.getEditableStoryState(story);
    if (!state)
      return false;
    const staged = this.pendingSuggestionIdsForStory(story, state);
    if (staged.size > 0)
      return this.resolveStoryWithSuggestions({ story, view, staged });
    const resolution = view === "final" ? "accept" : "reject";
    const section = story.type === "main" ? this.finalSectionOperation((current) => resolveSectionChanges(current, resolution)) : null;
    const groups = listedRevisionGroups(state.doc).map(({ groupIds }) => groupIds);
    const ids = groups.flat();
    if (ids.length === 0 && section === null)
      return true;
    const locks = canonicalRevisionLocks({
      document: this.baseDocument,
      story: canonicalOpStory(story),
      groups,
      decision: resolution,
      admission: this.engine.session.lockAdmission
    });
    const firstHeld = locks.held.at(0);
    if (firstHeld !== undefined)
      throw new CanonicalSessionError({
        reason: "refused",
        ground: { rule: CANONICAL_RULE.contentControlLock },
        message: lockedControlMessage(firstHeld.violation)
      });
    const outcome = this.resolveOnSession(story.type === "main" ? session.prepareResolve(this.state, {
      revisionIds: ids,
      resolution,
      before: section ? [section] : []
    }) : session.prepareResolve(this.state, {
      revisionIds: [],
      resolution,
      before: [
        {
          type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
          story: canonicalOpStory(story),
          revisionIds: ids,
          decision: resolution
        }
      ]
    }));
    if (outcome.resolved && outcome.lockHeld.length > 0 || !outcome.resolved && outcome.reason === "lockHeld")
      throw new CanonicalSessionError({
        reason: "refused",
        ground: { rule: CANONICAL_RULE.contentControlLock },
        message: `A locked content control prevents the ${view} story view.`
      });
    const remaining = this.getEditableStoryState(story);
    return remaining === null || getTrackedChangesFromDoc(remaining.doc).length === 0;
  }
  toDocument() {
    return this.savedDocument();
  }
  savedDocument(options) {
    const model = withoutPendingSuggestions(this.engine.session.captureSaveSnapshot().document, options);
    if (model.isErr())
      throw model.error;
    return cloneDocumentWithParagraphPropertySources(reconcileDocumentPartRelationships(model.value));
  }
  async toBuffer() {
    const result = await this.save();
    if (result.type === "repackRefused") {
      return panic("A save that allows a full repack refused to repack", {
        result
      });
    }
    return result.buffer;
  }
  async save(input = {}) {
    assertFolioOptions(SAVE_OPTIONS, input);
    const { repack: repackPolicy = "allow", reviewHistory = "keep" } = input;
    const saved = await this.saveOnSession(this.engine.session, repackPolicy);
    if (reviewHistory === "keep" || saved.type === "repackRefused")
      return saved;
    return { ...saved, buffer: await removeReviewHistory(saved.buffer) };
  }
  async saveOnSession(session, repackPolicy) {
    const snapshot = session.captureSaveSnapshot();
    const reason = snapshot.structure === "changed" ? "structuralChange" : "selectiveDeclined";
    let saved;
    try {
      saved = await serializeCanonicalSave({ snapshot, repack: repackPolicy });
    } catch (error) {
      if (CanonicalSaveRepackRefusedError.is(error))
        return { type: "repackRefused", reason };
      throw error;
    }
    if (saved.path === "selective")
      return { type: "selective", buffer: saved.buffer };
    return { type: "full-repack", reason, buffer: saved.buffer };
  }
  getEditableStoryState(story) {
    if (story.type === "main") {
      return this.state;
    }
    if (!this.secondaryStorySource(story))
      return null;
    const projected = this.engine.session.projectStory(canonicalOpStory(story));
    if (projected.isErr())
      throw projected.error;
    return canonicalStoryState(this.engine.session, projected.value.doc, projected.value);
  }
  readSecondaryStoryDoc(story) {
    return this.secondaryStoryDoc(story);
  }
  secondaryStorySource(story) {
    return story.type === "header" || story.type === "footer" ? this.getHeaderFooterStory(story) : this.getNoteStory(story);
  }
  secondaryStoryDoc(story) {
    if (!this.secondaryStorySource(story))
      return null;
    const projected = this.engine.session.projectStory(canonicalOpStory(story));
    if (projected.isErr())
      throw projected.error;
    return projected.value.doc;
  }
  getHeaderFooterStory(story) {
    const stories = story.type === "header" ? this.baseDocument.package.headers : this.baseDocument.package.footers;
    return stories?.get(story.relationshipId);
  }
  async createComparisonHeaderFooter({
    source,
    story,
    receives
  }) {
    const target = source.getHeaderFooterStory(story);
    if (!target)
      return null;
    switch (receives) {
      case COMPARISON_STORY_CONTENT.SOURCE:
        if (!this.canImportHeaderFooterContent(source, story))
          return null;
        break;
      case COMPARISON_STORY_CONTENT.NONE:
        break;
      default: {
        const unhandled = receives;
        return unhandled;
      }
    }
    let importedWatermark = {};
    let importedMedia;
    if (target.watermark !== undefined || target.rawWatermarkXml !== undefined) {
      const watermark = target.watermark;
      if (story.type !== "header" || watermark?.kind !== "picture" || watermark.imageTargetExternal || !watermark.imageTarget || !target.rawWatermarkXml)
        return null;
      const media = source.baseDocument.package.media?.get(watermark.imageTarget);
      if (!media || !/^image\/(?:png|jpeg|gif|tiff|bmp)$/u.test(media.mimeType))
        return null;
      const xml = rebindDrawingImageRelationship({
        xml: target.rawWatermarkXml,
        previousId: watermark.imageRId,
        nextId: watermark.imageRId
      });
      if (xml === null)
        return null;
      const extension = media.path.split(".").at(-1)?.toLowerCase();
      if (!extension || !/^[a-z0-9]+$/u.test(extension))
        return null;
      const originalZip = await readDocxZip(this.originalBuffer);
      const existingPaths = new Set(originalZip.paths().map((path) => path.toLowerCase()));
      let suffix = 1;
      let path = `word/media/folio-import-${suffix}.${extension}`;
      while (existingPaths.has(path.toLowerCase()) || this.baseDocument.package.media?.has(path)) {
        path = `word/media/folio-import-${++suffix}.${extension}`;
      }
      importedMedia = { ...media, path, data: media.data.slice(0) };
      importedWatermark = {
        watermark: { ...watermark, imageTarget: path },
        rawWatermarkXml: xml,
        ...target.watermarkBlockIndex !== undefined && {
          watermarkBlockIndex: target.watermarkBlockIndex
        }
      };
    }
    const taken = new Set([
      ...this.baseDocument.package.relationships?.keys() ?? [],
      ...this.baseDocument.package.headers?.keys() ?? [],
      ...this.baseDocument.package.footers?.keys() ?? []
    ]);
    let suffix = 1;
    let relationshipId = `rId${suffix}`;
    while (taken.has(relationshipId))
      relationshipId = `rId${++suffix}`;
    const handle = { type: story.type, relationshipId };
    const empty = {
      type: story.type,
      hdrFtrType: target.hdrFtrType,
      ...importedWatermark,
      content: [{ type: "paragraph", content: [] }]
    };
    const document = this.baseDocument;
    const minted = this.engine.session.freshBlockIds([1]);
    if (minted.isErr())
      throw minted.error;
    const paraId = minted.value.at(0)?.at(0);
    if (paraId === undefined)
      return panic("The session minted no paragraph id for a header part");
    const entries = [
      ...(story.type === "header" ? document.package.headers : document.package.footers) ?? new Map,
      [
        relationshipId,
        { ...empty, content: [{ type: "paragraph", paraId, content: [] }] }
      ]
    ];
    const parts = story.type === "header" ? { headers: entries } : { footers: entries };
    const ops = [];
    if (importedMedia)
      ops.push(packageResourcesOpOf({
        before: document,
        after: {
          ...document,
          package: {
            ...document.package,
            media: new Map([
              ...document.package.media ?? new Map,
              [importedMedia.path, importedMedia]
            ])
          }
        }
      }));
    ops.push({
      type: DOCUMENT_OP_TYPES.RESTORE_STORY_PARTS,
      expected: captureStoryParts(document, parts),
      parts
    });
    this.commitOpsOnSession(ops);
    return handle;
  }
  canImportHeaderFooterContent(source, story) {
    const state = source.getEditableStoryState(story);
    if (!state)
      return false;
    if (!tableTemplateCanCrossPackageLosslessly(state.doc, "comparison-story"))
      return false;
    const snapshot = source.snapshotStory(story);
    return snapshot !== null && detachFolioAIEditSnapshotExternalHyperlinks(snapshot) !== null;
  }
  getNoteStory(story) {
    const notes = this.baseDocument.package;
    if (story.type === "footnote") {
      return notes.footnotes?.find((note) => note.id === story.noteId && !isSeparatorFootnote(note));
    }
    return notes.endnotes?.find((note) => note.id === story.noteId && !isSeparatorEndnote(note));
  }
  getHeaderFooterStoryText(source) {
    return normalizeFolioAIBlockText(getHeaderFooterText(source));
  }
  getNoteStoryText(source) {
    const { content } = source;
    return normalizeFolioAIBlockText(source.type === "footnote" ? getFootnoteText({ ...source, content }) : getEndnoteText({ ...source, content }));
  }
  getStoryText(story) {
    if (story.type === "main") {
      return this.getContentAsText();
    }
    if (story.type === "header" || story.type === "footer") {
      const source = this.getHeaderFooterStory(story);
      if (!source) {
        return panic("A listed document story no longer exists", { story });
      }
      return this.getHeaderFooterStoryText(source);
    }
    const source = this.getNoteStory(story);
    if (!source) {
      return panic("A listed document story no longer exists", { story });
    }
    return this.getNoteStoryText(source);
  }
  keptCommentThreads(comments, mainState) {
    const anchoredBefore = new Set(this.loadedMainCommentIds);
    const anchoredNow = anchoredCommentIdsInProseDoc(mainState.doc);
    const addAll = (target, ids) => {
      for (const id of ids) {
        target.add(id);
      }
    };
    const referenceStates = noteReferenceStates(mainState.doc);
    for (const handle of this.listStoryHandlesInternal()) {
      if (handle.type === "main") {
        continue;
      }
      const source = handle.type === "header" || handle.type === "footer" ? this.getHeaderFooterStory(handle) : this.getNoteStory(handle);
      addAll(anchoredNow, anchoredCommentIdsInBlocks(source?.content ?? []));
    }
    for (const [key, state] of referenceStates) {
      if (state !== "deleted")
        continue;
      const handle = noteStoryHandleOf(key);
      if (!handle)
        continue;
      addAll(anchoredNow, anchoredCommentIdsInBlocks(this.getNoteStory(handle)?.content ?? []));
    }
    return withoutLostCommentThreads(comments, { anchoredBefore, anchoredNow });
  }
  commentAnchors() {
    const anchors = new Map;
    const add = (doc, story) => {
      for (const anchor of getCommentAnchorsFromDoc(doc)) {
        if (!anchors.has(anchor.commentId)) {
          anchors.set(anchor.commentId, {
            text: anchor.quote,
            blockId: anchor.blockId,
            story
          });
        }
      }
    };
    for (const story of this.listStoryHandlesInternal()) {
      const doc = story.type === "main" ? this.state.doc : this.readSecondaryStoryDoc(story);
      if (!doc) {
        continue;
      }
      add(doc, story);
    }
    return anchors;
  }
}
var openComparisonReviewer = (buffer, options) => (openForComparison ?? panic("The reviewer class defines its comparison opener as it loads"))(buffer, options);
var getFolioDocxComparisonAccess = (reviewer) => {
  const access = comparisonAccessByReviewer.get(reviewer);
  if (access)
    return access;
  return panic("Comparison access was requested for an uninitialized DOCX reviewer");
};
var applyFolioAIEditsToBuffer = async (buffer, operations, options = {}) => {
  assertFolioOptions(APPLY_AI_EDITS_TO_BUFFER_OPTIONS, options);
  const reviewer = await FolioDocxReviewer.fromBuffer(buffer, {
    ...options.author !== undefined && { author: options.author },
    ...options.session !== undefined && { session: options.session }
  });
  const { applied, skipped } = reviewer.applyOperations(operations, {
    undefinedReferences: "refuse",
    ...options.mode !== undefined && { mode: options.mode },
    ...options.snapshot !== undefined && { snapshot: options.snapshot }
  });
  const reviewed = await reviewer.toBuffer();
  return { buffer: reviewed, applied, skipped };
};
export {
  COMPARISON_STORY_CONTENT,
  FOLIO_DOCUMENT_OPERATION_UNDO_LIMIT,
  FOLIO_REJECT_MODES,
  FOLIO_RESOLVED_REVIEWED_VIEWS,
  FOLIO_REVIEWED_VIEWS,
  FolioDocumentStoryNotFoundError,
  FolioDocxReviewer,
  FolioRoomJournalError,
  UnsupportedFolioReviewedViewError,
  applyFolioAIEditsToBuffer,
  getFolioDocxComparisonAccess,
  isFolioResolvedReviewedView,
  isFolioReviewedView,
  openComparisonReviewer
};
