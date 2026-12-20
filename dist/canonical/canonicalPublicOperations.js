// src/canonical/canonicalPublicOperations.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { Mark } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import { TableMap } from "prosemirror-tables";
import { commentAuthorIssue, trackedChangeAuthorIssue } from "@stll/docx-core";
import {
  CONTENT_CONTROL_LOCK,
  lockedControlMessage,
  MAX_REVISION_ID,
  paragraphNumberingReference
} from "@stll/docx-core/model";
import {
  applyDocumentOps,
  BATCH_ANNOTATION_KINDS,
  combineRecordedRevisions,
  compileEditorIntent,
  contentRank,
  createEditorIntentIdAllocator,
  defaultInsertionGap,
  deletionRemovesBlock,
  DOCUMENT_OP_REFUSAL_REASONS,
  DOCUMENT_OP_TYPES,
  DocumentOpRefusal,
  documentStories,
  editorParagraphGroupsThroughTextBoxes,
  finalBreakCarrier,
  findStoryBody,
  formatParaId,
  freshCommentId,
  gapOutsideExhaustedComments,
  groupInsertionRuns,
  ID_KIND_LIMITS,
  ID_LEASE_KINDS,
  idKey,
  introducedDocumentIds,
  isBlockBoundary,
  isCommentAnchorCarrierType,
  joinPropertyChangeLink,
  leasedIdCensus,
  locateParagraphThroughTextBoxes,
  noteDeletionOps,
  OP_STORIES,
  orderAddressingBeforeRemoval,
  orderBatchOperations,
  packageHoldsRevisionId,
  packageResourcesOpOf,
  paragraphHoldsContent,
  paragraphHoldsContentOnceAccepted,
  paragraphLength,
  paragraphsThroughTextBoxes,
  paragraphVisibleTextRuns,
  pendingSuggestionIdsIn,
  rangeCommentIdsOpenedInBlock,
  retainsBoundariesOnTableSideDeletion,
  revisionSpan,
  sourceRevisionIds,
  SPLIT_HALVES,
  TYPED_TEXT_FORMATTING
} from "@stll/docx-core/ops";
import { SUGGESTED_SUPPORTED_OPERATION_TYPES } from "../ai-edits/applyTypes.js";
import { BatchClaims } from "../ai-edits/batch-claims.js";
import { describeCharacterSplit } from "../ai-edits/character-boundaries.js";
import {
  buildCleanBlockText,
  resolveCleanTextRange
} from "../ai-edits/clean-text.js";
import { directJoinSurvivor, directJoinTakes } from "../ai-edits/directJoin.js";
import {
  createExistingRevisionGuard,
  EXISTING_REVISION_CONFLICT_MESSAGE
} from "../ai-edits/existingRevisions.js";
import {
  hasInlineEmphasis,
  parseInlineEmphasisRuns,
  stripInlineEmphasisMarkers
} from "../ai-edits/inline-emphasis.js";
import {
  compileMarkdownInsertion
} from "../ai-edits/markdownInsertion.js";
import {
  BACKGROUND_MARK_NAMES,
  changesFromSegments,
  cutAroundRepeatedSeparators,
  planReplacementChanges,
  planTextChanges,
  touchedBackgroundStretches
} from "../ai-edits/minimal-replacement.js";
import { createBatchListMinter } from "../ai-edits/newListNumbering.js";
import {
  cutsIntoNoteReference,
  endsWithNoteReference,
  noteReferenceEditsAllowed,
  noteReferenceSpansWithin,
  segmentsAroundNoteReferences
} from "../ai-edits/note-references.js";
import {
  firstParagraphJoiningTable,
  inDeletedTablePart,
  insertionAfterPendingBreak,
  joinedFromBefore,
  joinRunsParagraphsInto,
  joinStopsAtTableAfter,
  markJoinsOnFromBefore,
  PENDING_BREAK_TABLE_REFUSAL,
  PENDING_JOIN_INSERTION_REFUSAL,
  pendingJoinParagraphs,
  pendingMarkEditOf,
  pendingMarkEditRefusal,
  pendingParagraphPropertiesRefusal
} from "../ai-edits/pendingJoin.js";
import { rangeCommentIdsCoveredOutsideBlock } from "../ai-edits/read.js";
import { addRetiredCommentReceipts } from "../ai-edits/retired-comment-receipts.js";
import {
  collectNoteReferenceLabels,
  hashFolioAIBlockContent,
  hashFolioAIBlockText
} from "../ai-edits/snapshot.js";
import {
  isInsertedPPrMark,
  snapshotBatchClaim
} from "../ai-edits/snapshotBatchFacts.js";
import {
  mergesRemoveRow,
  tableRectanglesOverlap
} from "../ai-edits/table-mutation-plan.js";
import {
  applyTableRowInsertion,
  describeUnplacedCellTexts,
  findTableColumnInsertion,
  findTableRowInsertion,
  getInsertedPhysicalColumnRows,
  getTableColumnCoordinateKey,
  splitCellParagraphTexts
} from "../ai-edits/table-row-column-mutations.js";
import {
  findEnclosingTableCell,
  findEnclosingTableRow,
  findOutermostTableBoundary,
  tableRectangleCutsMergedCell
} from "../ai-edits/table-targets.js";
import { tableFromTemplate } from "../ai-edits/table-template.js";
import {
  supportsTableInsertionMode
} from "../ai-edits/tableInsertionModes.js";
import {
  buildSignatureTableNode,
  buildTableNode
} from "../ai-edits/tableNodes.js";
import {
  createOperationHeadingStyles,
  findUndefinedOperationReference,
  styleDefinitionLookup
} from "../ai-edits/undefinedReferences.js";
import { wordDiffSessionFromOptions } from "../ai-edits/word-diff.js";
import {
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceiptsForStory,
  parseFolioDocumentOperationBatch,
  withDistinctSuggestionIds
} from "../document-operations.js";
import { paragraphFormattingWithAuthoredIndentation } from "../docx/paragraphPropertySource.js";
import { canonicalOperationStagingAccess } from "../internal/canonicalOperationStaging.js";
import {
  anchoredTextBoxId,
  blockWithItsTextBoxesBefore,
  endOfParagraphWithItsTextBoxes,
  standsBesideBlocks
} from "../prosemirror/anchoredTextBoxes.js";
import {
  expectRunPropertyChangeMarkAttrs,
  expectTableAttrs
} from "../prosemirror/attrs/index.js";
import { tableAnchor } from "../prosemirror/canonicalTableCommands.js";
import { paragraphEndsItsContainer } from "../prosemirror/containerFinalParagraph.js";
import {
  standaloneTableRowsFromProseMirror,
  tableAttrsToFormatting
} from "../prosemirror/conversion/fromProseDoc.js";
import { insertionGap } from "../prosemirror/insertionGaps.js";
import { ensureParaIdsInDoc } from "../prosemirror/paraIds.js";
import { paragraphLeftAfter } from "../prosemirror/paragraphPropertyCarry.js";
import { forEachAnnotationIdInDoc } from "../prosemirror/plugins/revisionIds.js";
import { surveyAcceptedReplacedAnnotations } from "../prosemirror/replacedAnnotations.js";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import { insertedColumnWidth } from "../prosemirror/tableGridMutation.js";
import {
  isDeletedPPrMark,
  markGoesWhenAccepted,
  paragraphGoes,
  tableGoes
} from "../prosemirror/tableRunIn.js";
import { paragraphContentOf } from "../prosemirror/zeroWidthAnchors.js";
import { createStyleEngine } from "../style-engine/index.js";
import {
  CANONICAL_CONDITION,
  CANONICAL_RULE
} from "../types/canonicalCapabilities.js";
import { readModel } from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  batchCommentReferenceShift,
  mapIntentPositions
} from "./batchCommentReferences.js";
import { createCanonicalBatchReview } from "./canonicalBatchReview.js";
import {
  canonicalCommentBody,
  compileCanonicalComments
} from "./canonicalComments.js";
import { compilerRefusalSkip } from "./canonicalCompilerRefusal.js";
import {
  insertedCommentRange,
  plainInsertedParagraphIds
} from "./canonicalInsertedCommentRange.js";
import {
  planReplayParagraphIds,
  startParagraphAdmissionCursor
} from "./canonicalInsertionReplayIds.js";
import { addJoinedParagraphReceipts } from "./canonicalJoinedReceipts.js";
import {
  CANONICAL_ADMISSION,
  lockViolationBetween
} from "./canonicalLockGuard.js";
import { groundForDocumentOpRefusal } from "./canonicalRefusalGrounds.js";
import { keepStandingRevisionReceipts } from "./canonicalRevisionReceipts.js";
import { canonicalTrackedBatchFidelityError } from "./canonicalTrackedBatchFidelity.js";
import { findCommentAnchorParagraph } from "./commentAnchorParagraph.js";
import { controlEdgesAt } from "./controlEdges.js";
import { indentationAsRead, spacingSidesAsRead } from "./paragraphPatchAsRead.js";
import { replacementRunSources } from "./replacementRunSources.js";
var tableLineRemovalKey = ({
  axis,
  tablePosition,
  index
}) => `${axis}:${tablePosition}:${index}`;
var canonicalBatchPlan = ({
  operation,
  intents,
  from,
  to,
  orderedAt,
  projection,
  tracked,
  inputIndex
}) => {
  const blockId = operation.type === "replaceRange" || operation.type === "formatRange" || operation.type === "commentOnRange" ? operation.range.blockId : operation.blockId;
  const paragraph = projection.paragraph(blockId) ?? panic("A batch operation lost its paragraph", {
    id: operation.id
  });
  const doc = projection.doc;
  const block = paragraph.start - 1;
  const claim = (item) => snapshotBatchClaim({ item, doc, producesTrackedChanges: tracked });
  const content = (item, position = from) => ({
    claim: claim(item),
    block,
    placedAgainst: block,
    address: { type: "content", position, rank: 1, inputIndex },
    removes: null,
    insertionRun: null
  });
  const mergeAddress = from === paragraph.start ? from + 0.5 : from;
  const gapAt = (side) => {
    const $from = doc.resolve(from);
    if (!$from.parent.isTextblock)
      return from;
    return side === "after" ? endOfParagraphWithItsTextBoxes(doc, $from.before()) : $from.before();
  };
  const row = () => findEnclosingTableRow(doc, block) ?? panic("A resolved table operation lost its source row", {
    id: operation.id
  });
  const insertionAnchor = (anchorId) => {
    const anchor = projection.paragraph(anchorId);
    if (anchor === undefined)
      return panic("An insertion lost its placement paragraph");
    return anchor.start - 1;
  };
  const cell = () => findEnclosingTableCell(doc, block) ?? panic("A resolved cell operation lost its source cell", {
    id: operation.id
  });
  switch (operation.type) {
    case "replaceInBlock":
    case "replaceRange":
    case "deleteNote":
      return content({ type: "text", block, from, to });
    case "splitBlock":
      return content({ type: "split", block, from, to });
    case "formatRange":
    case "commentOnRange":
    case "commentOnBlock":
      return {
        claim: claim({ type: "annotation", block, from, to }),
        block,
        placedAgainst: block,
        address: {
          type: "annotation",
          kind: operation.type === "formatRange" ? BATCH_ANNOTATION_KINDS.FORMATTING : BATCH_ANNOTATION_KINDS.COMMENT,
          position: from,
          inputIndex
        },
        removes: null,
        insertionRun: null
      };
    case "replaceBlock":
      return content(intents.some((intent) => intent.type === "replaceText") ? { type: "rewriteBlock", block } : { type: "paragraphProperties", block });
    case "setBlockParagraphProperties":
      return content({ type: "paragraphProperties", block });
    case "mergeBlockWithNext": {
      const join = intents.find((intent) => intent.type === "joinParagraphs") ?? panic("A resolved merge lost its join intent");
      const next = projection.paragraph(join.nextBlockId) ?? panic("A resolved merge lost its second paragraph");
      return content({
        type: "merge",
        block,
        next: next.start - 1,
        joinsNow: !tracked,
        setsProperties: operation.mergedParagraphProperties !== undefined
      }, mergeAddress);
    }
    case "deleteBlock":
      return content({
        type: "deleteBlock",
        block,
        end: endOfParagraphWithItsTextBoxes(doc, block),
        node: paragraph.node
      });
    case "insertBeforeBlock":
    case "insertAfterBlock": {
      const plan = content({
        type: "insertion",
        at: gapAt(operation.type === "insertAfterBlock" ? "after" : "before")
      }, orderedAt ?? from);
      const hasComment = operation.comment !== undefined;
      const emptyPageBreak = tracked && operation.pageBreakBefore === true && operation.text === "";
      const placement = intents.find((intent) => intent.type === "insertParagraphs")?.at;
      return {
        ...plan,
        placedAgainst: placement?.type === "before" || placement?.type === "after" || placement?.type === "beforeTable" || placement?.type === "afterTable" ? insertionAnchor(placement.blockId) : block,
        insertionRun: hasComment || emptyPageBreak ? null : from
      };
    }
    case "insertTable":
    case "insertSignatureTable": {
      const plan = content({
        type: "insertion",
        at: gapAt(operation.position ?? "after")
      });
      const insertion = intents.find((intent) => intent.type === "tableBlock")?.operation;
      return insertion?.type === DOCUMENT_OP_TYPES.INSERT_TABLE && insertion.anchor !== "containerStart" ? { ...plan, placedAgainst: insertionAnchor(insertion.blockId) } : plan;
    }
    case "deleteTable": {
      const target = row();
      return content({
        type: "deleteTable",
        position: target.tablePosition,
        node: target.table
      });
    }
    case "deleteTableRow": {
      const target = row();
      return {
        ...content({
          type: "deleteTableRow",
          deletion: target,
          row: target.table.child(target.rowIndex),
          table: target.table
        }),
        removes: {
          axis: "row",
          tablePosition: target.tablePosition,
          index: target.rowIndex
        }
      };
    }
    case "deleteTableColumn": {
      const target = row();
      const column = cell().leftColumnIndex;
      const plan = content({
        type: "deleteTableColumn",
        deletion: { tablePosition: target.tablePosition, columnIndex: column }
      });
      return {
        ...plan,
        address: {
          type: "column",
          tablePosition: target.tablePosition,
          columnIndex: column,
          insertion: false,
          inputIndex
        },
        removes: {
          axis: "column",
          tablePosition: target.tablePosition,
          index: column
        }
      };
    }
    case "insertTableColumn": {
      const insertion = findTableColumnInsertion({
        doc,
        blockFrom: block,
        position: operation.position ?? "after"
      }) ?? panic("A resolved column insertion lost its source gap");
      const plan = content({
        type: "tableStructure",
        axis: "column",
        target: {
          type: "tableStructure",
          tablePosition: insertion.tablePosition
        }
      });
      return {
        ...plan,
        address: {
          type: "column",
          tablePosition: insertion.tablePosition,
          columnIndex: insertion.columnIndex,
          insertion: true,
          inputIndex
        }
      };
    }
    case "insertTableRow":
      return content({
        type: "tableStructure",
        axis: "row",
        target: { type: "tableStructure", tablePosition: row().tablePosition }
      });
    case "mergeTableCells":
    case "splitTableCell": {
      const target = row();
      const source = cell();
      const merge = intents.find((intent) => intent.type === "table" && intent.operation.type === DOCUMENT_OP_TYPES.MERGE_CELLS);
      const rectangleOfMerge = () => {
        if (merge?.type !== "table" || merge.operation.type !== DOCUMENT_OP_TYPES.MERGE_CELLS)
          return panic("A resolved cell merge lost its rectangle");
        return merge.operation;
      };
      const rectangle = operation.type === "mergeTableCells" ? rectangleOfMerge() : {
        left: source.leftColumnIndex,
        top: source.topRowIndex,
        right: source.rightColumnIndex,
        bottom: source.bottomRowIndex
      };
      const plan = content({
        type: "tableStructure",
        axis: "cell",
        target: {
          type: operation.type === "mergeTableCells" ? "mergeCells" : "splitCell",
          tablePosition: target.tablePosition,
          rectangle
        }
      });
      return {
        ...plan,
        cells: rectangle,
        address: {
          type: "cell",
          tablePosition: target.tablePosition,
          bottom: rectangle.bottom,
          right: rectangle.right,
          inputIndex
        }
      };
    }
    default: {
      const unreachable = operation;
      return unreachable;
    }
  }
};
var ROW_SHIFTED_CELL_SHAPE = "A row edit shifts these cells.";
var rowShiftedCellShapes = (items) => {
  const boundaries = items.flatMap(({ plan: { claim, removes }, intents }) => {
    if (removes?.axis === "row")
      return [{ table: removes.tablePosition, at: removes.index }];
    return claim.type === "tableStructure" && claim.axis === "row" ? intents.flatMap((intent) => intent.type === "tableRow" && intent.operation.type === DOCUMENT_OP_TYPES.INSERT_ROW ? [{ table: claim.table, at: intent.operation.at }] : []) : [];
  });
  return items.filter(({ plan: { address } }) => address.type === "cell" ? boundaries.some(({ table, at }) => table === address.tablePosition && at < address.bottom) : false);
};
var COLUMN_EDITED_CELL_SHAPE = "A column edit shifts these cells.";
var columnEditedCellShapes = (items) => {
  const tables = new Set(items.flatMap(({ plan: { address, claim }, intents }) => {
    if (claim.type === "tableStructure" && claim.axis === "column")
      return [claim.table];
    return address.type === "column" && intents.some((intent) => intent.type === "tableBlock" && intent.operation.type === DOCUMENT_OP_TYPES.DELETE_TABLE) ? [address.tablePosition] : [];
  }));
  const columnsDeleted = new Set(items.flatMap(({ plan: { address } }) => address.type === "column" && !address.insertion ? [address.tablePosition] : []));
  if (tables.size === 0 && columnsDeleted.size === 0)
    return [];
  return items.filter(({ operation, plan: { address } }) => address.type === "cell" && (operation.type === "mergeTableCells" || operation.type === "splitTableCell") && (tables.has(address.tablePosition) || operation.type === "splitTableCell" && columnsDeleted.has(address.tablePosition)));
};
var ROW_CLOSING_CELL_SHAPE = "Another merge removes this row.";
var rowClosingCellShapes = ({
  items,
  doc
}) => {
  const kept = new Map;
  const refused = [];
  for (const item of items) {
    const { operation, plan } = item;
    if (operation.type !== "mergeTableCells" || plan.address.type !== "cell")
      continue;
    const cells = plan.cells ?? panic("A resolved cell merge lost its rectangle");
    const table = plan.address.tablePosition;
    const earlier = kept.get(table) ?? [];
    const rectangles = [...earlier, cells];
    if (earlier.length > 0 && mergesRemoveRow({ doc, tablePosition: table, rectangles })) {
      refused.push(item);
      continue;
    }
    kept.set(table, rectangles);
  }
  for (const item of items) {
    const { address } = item.plan;
    if (item.operation.type !== "splitTableCell" || address.type !== "cell")
      continue;
    const merges = kept.get(address.tablePosition);
    if (merges !== undefined && mergesRemoveRow({
      doc,
      tablePosition: address.tablePosition,
      rectangles: merges
    }))
      refused.push(item);
  }
  return refused;
};
var OVERLAPPING_CELL_SHAPE = "An earlier edit reshapes these cells.";
var overlappingCellShapes = (items) => {
  const kept = [];
  return items.filter(({ plan: { address, cells } }) => {
    if (address.type !== "cell" || cells === undefined)
      return false;
    const table = address.tablePosition;
    if (kept.some((other) => other.table === table && tableRectanglesOverlap(other.cells, cells)))
      return true;
    kept.push({ table, cells });
    return false;
  });
};
var markOf = (block) => -block - 1;
var removedTableParagraphs = (doc, type, block) => {
  const row = findEnclosingTableRow(doc, block);
  if (row === null)
    return panic("A planned table deletion lost its row");
  const removed = type === "deleteTable" ? { node: row.table, position: row.tablePosition } : { node: row.table.child(row.rowIndex), position: row.rowPosition };
  const blocks = [];
  removed.node.descendants((child, offset) => {
    if (child.type.name !== "paragraph")
      return true;
    blocks.push(removed.position + 1 + offset);
    return false;
  });
  return blocks;
};
var orderCanonicalBatch = ({
  items,
  doc,
  readsIncomingJoin,
  mode
}) => {
  const deletionOf = new Map;
  const splitsOf = new Map;
  const directTableDeletionOf = new Map;
  for (const item of items) {
    const { claim, block } = item.plan;
    if (claim.type === "deleteBlock")
      deletionOf.set(block, item);
    if (claim.type === "split") {
      const splits = splitsOf.get(block) ?? [];
      splits.push(item);
      splitsOf.set(block, splits);
    }
    if (mode === "direct" && claim.type === "tableRemoval" && claim.axis === "table")
      directTableDeletionOf.set(claim.table, item);
  }
  const precedingTableDeletionOf = new Map;
  if (directTableDeletionOf.size > 0) {
    for (const item of deletionOf.values()) {
      if (!item.removesParagraphBeforeBlock)
        continue;
      const at = doc.resolve(item.plan.block);
      let position = at.pos;
      for (let index = at.index() - 1;index >= 0; index--) {
        position -= at.parent.child(index).nodeSize;
        const tableDeletion = directTableDeletionOf.get(position);
        if (tableDeletion === undefined)
          break;
        precedingTableDeletionOf.set(item, tableDeletion);
      }
    }
  }
  const deleted = new Set(deletionOf.keys());
  const joinedAway = new Set(items.flatMap(({ plan }) => plan.claim.type === "merge" && plan.claim.joinsNow ? [plan.block] : []));
  const deletedSplits = new Set(items.flatMap(({ operation, plan }) => {
    if (operation.type !== "deleteBlock" || !isInsertedPPrMark(doc.nodeAt(plan.block)?.attrs["pPrMark"]))
      return [];
    const end = endOfParagraphWithItsTextBoxes(doc, plan.block);
    if (doc.resolve(end).nodeAfter?.type.name !== "paragraph")
      return [];
    return items.some(({ operation: other, plan: otherPlan }) => other.type === "insertTable" && other.position !== "before" && otherPlan.block === plan.block && otherPlan.claim.type === "insertion" && otherPlan.claim.at === end) ? [plan.block] : [];
  }));
  const precedingSplitOf = new Map;
  const insertionAfterSplit = new Map;
  for (const item of items) {
    const { operation, plan } = item;
    if (operation.type !== "insertBeforeBlock" || plan.claim.type !== "insertion" || plan.placedAgainst === plan.block || plan.address.type !== "content")
      continue;
    const insertion = item.intents.find((intent) => intent.type === "insertParagraphs");
    if (insertion?.at.type !== "before")
      continue;
    const precedingSplit = splitsOf.get(plan.placedAgainst)?.filter(({ plan: splitPlan }) => splitPlan.address.type === "content" && splitPlan.address.inputIndex < plan.address.inputIndex).toSorted((left, right) => {
      if (left.plan.address.type !== "content" || right.plan.address.type !== "content")
        return 0;
      return left.plan.address.position - right.plan.address.position;
    }).at(0);
    if (precedingSplit === undefined)
      continue;
    const newBlockId = precedingSplit.intents.find((intent) => intent.type === "splitParagraph")?.newBlockId;
    if (newBlockId === undefined)
      return panic("A planned split lost its second paragraph");
    precedingSplitOf.set(item, precedingSplit);
    insertionAfterSplit.set(item, newBlockId);
  }
  const deletedRunBeforeBlock = (block, tracked) => {
    const at = doc.resolve(block);
    let position = block;
    let first;
    for (let index = at.index() - 1;index >= 0; index--) {
      const previous = at.parent.child(index);
      position -= previous.nodeSize;
      if (standsBesideBlocks(previous))
        continue;
      const deletion = deletionOf.get(position);
      if (deletion === undefined && tracked && goesWholeOnAcceptance(previous))
        continue;
      if (deletion === undefined) {
        if (first === undefined)
          return;
        return {
          first,
          carrier: previous.type.name === "paragraph" ? "kept" : "runStart"
        };
      }
      first = deletion;
    }
    return first === undefined ? undefined : { first, carrier: "runStart" };
  };
  const collapsedRunStart = (item) => {
    const run = deletedRunBeforeBlock(item.plan.block, false);
    return run?.carrier === "runStart" ? run.first : panic("A run collapsing to its start lost its first deletion");
  };
  const collapsedRunStarts = new Set(items.flatMap((item) => item.collapsesRunStart === true ? [collapsedRunStart(item)] : []));
  const mergesAfterDeletion = new Map;
  const retainedMergeSources = new Map;
  if (mode === "tracked-changes")
    for (const item of items) {
      const { operation, plan } = item;
      if (operation.type !== "mergeBlockWithNext" || (operation.separator ?? "") === "" || plan.claim.type !== "merge")
        continue;
      const deletion = deletionOf.get(plan.claim.next);
      if (deletion === undefined || deletion.plan.address.inputIndex >= plan.address.inputIndex)
        continue;
      const source = doc.nodeAt(plan.block);
      if (source === null || !goesWholeOnAcceptance(source))
        continue;
      mergesAfterDeletion.set(item, deletion);
      retainedMergeSources.set(deletion, plan.block);
    }
  const address = (item) => {
    const { operation, plan } = item;
    if (plan.address.type !== "content")
      return plan.address;
    const planned = plan.address;
    const following = (deletion, steps) => {
      const before = address(deletion);
      return before.type === "content" ? { ...planned, position: before.position, rank: before.rank + steps } : planned;
    };
    const precedingSplit = precedingSplitOf.get(item);
    if (precedingSplit !== undefined)
      return following(precedingSplit, 1);
    const precedingTableDeletion = precedingTableDeletionOf.get(item);
    if (precedingTableDeletion !== undefined)
      return following(precedingTableDeletion, 1);
    const deletion = plan.claim.type === "merge" && plan.claim.joinsNow ? deletionOf.get(plan.claim.next) : mergesAfterDeletion.get(item);
    if (deletion !== undefined)
      return following(deletion, 2);
    const retirement = item.retiresRunBreak;
    const run = operation.type === "deleteBlock" ? deletedRunBeforeBlock(retirement?.block ?? plan.block, retirement !== undefined) : undefined;
    if (run?.carrier === "kept" && (item.joinsParagraphBefore === true || retirement?.carrier === "kept"))
      return following(run.first, 1);
    if (run?.carrier === "runStart" && retirement?.carrier === "runStart")
      return following(run.first, -1);
    if (item.collapsesRunStart === true)
      return following(collapsedRunStart(item), -1);
    const hasDeletedSplit = deletedSplits.has(plan.block);
    const directCarrierDeletion = mode === "direct" && operation.type === "deleteBlock" && plan.address.type === "content" && plan.address.position < plan.block;
    const baseRank = contentRank(operation, { hasDeletedSplit });
    return {
      ...plan.address,
      position: hasDeletedSplit && operation.type === "deleteBlock" && plan.claim.type === "deleteBlock" ? plan.claim.end : plan.address.position,
      rank: directCarrierDeletion ? baseRank + 1 : baseRank
    };
  };
  const textAt = (block) => `text:${block}`;
  const joinEndAt = (block) => `join-end:${block}`;
  const pendingJoinEnd = (item) => {
    const { block } = item.plan;
    const paragraph = doc.nodeAt(block);
    if (paragraph?.type.name !== "paragraph")
      return;
    const left = markGoesWhenAccepted(paragraph.attrs["pPrMark"]) ? paragraphLeftAfter({ doc, paragraphPos: block }) : null;
    if (left !== null)
      return left;
    if (joinedFromBefore(doc, block) === null)
      return;
    return readsIncomingJoin(item) ? block : undefined;
  };
  const access = (item) => {
    const { operation, plan } = item;
    const claim = plan.claim;
    if (claim.type === "merge")
      return {
        addresses: [plan.block],
        removes: [
          ...claim.joinsNow ? directJoinTakes(plan.block, claim.next) : [claim.next],
          joinEndAt(plan.block)
        ]
      };
    if (operation.type === "deleteTable" || operation.type === "deleteTableRow")
      return {
        addresses: [],
        removes: removedTableParagraphs(doc, operation.type, plan.block)
      };
    if (plan.address.type === "column" || plan.address.type === "cell")
      return { addresses: [], removes: [] };
    const joinEnd = operation.type === "insertBeforeBlock" || operation.type === "insertAfterBlock" ? pendingJoinEnd(item) : undefined;
    if (operation.type === "insertBeforeBlock" && joinEnd === undefined && joinedAway.has(plan.block))
      return { addresses: [], removes: [] };
    if (claim.type === "paragraphProperties")
      return { addresses: [plan.block, markOf(plan.block)], removes: [] };
    if (claim.type === "text" || claim.type === "rewriteBlock")
      return { addresses: [plan.block, textAt(plan.block)], removes: [] };
    if (claim.type !== "deleteBlock")
      return {
        addresses: [
          plan.block,
          ...plan.placedAgainst === plan.block ? [] : [plan.placedAgainst],
          ...joinEnd === undefined ? [] : [joinEndAt(joinEnd)]
        ],
        removes: []
      };
    const at = doc.resolve(plan.block);
    const paragraph = doc.nodeAt(plan.block) ?? panic("A planned deletion lost its source paragraph");
    const before = [];
    let position = plan.block;
    for (let index = at.index() - 1;index >= 0; index--) {
      const previous = at.parent.child(index);
      position -= previous.nodeSize;
      if (standsBesideBlocks(previous))
        continue;
      if (previous.type !== paragraph.type)
        break;
      before.push({ paragraph: position, deleted: deleted.has(position) });
    }
    const appended = items.some(({ operation: other, plan: otherPlan }) => otherPlan.block === plan.block && (other.type === "insertAfterBlock" || other.type === "insertTable" && other.position !== "before"));
    const prepended = items.some(({ operation: other, plan: otherPlan }) => otherPlan.block === plan.block && other.type === "insertBeforeBlock");
    const carrier = finalBreakCarrier(before);
    const removes = deletionRemovesBlock({
      endsContainer: !appended && paragraphEndsItsContainer(at, paragraph.type.name),
      carrier: prepended ? "kept" : carrier.type
    });
    const takesCarrierMark = !prepended && carrier.type === "kept" && plan.address.type === "content" && plan.address.position < plan.block;
    const takesCarrierIdentity = mode === "direct" && takesCarrierMark && item.intents.some((intent) => intent.type === "joinParagraphs" && intent.survivor === SPLIT_HALVES.SECOND);
    const tracked = mode === "tracked-changes";
    const joined = [];
    if (tracked && !isDeletedPPrMark(paragraph.attrs["pPrMark"]))
      for (const { paragraph: previous } of before) {
        if (!isDeletedPPrMark(doc.nodeAt(previous)?.attrs["pPrMark"]))
          break;
        if (previous !== retainedMergeSources.get(item))
          joined.push(previous);
      }
    return {
      addresses: tracked && isDeletedPPrMark(paragraph.attrs["pPrMark"]) ? [plan.block] : [],
      removes: [
        ...removes || item.followsTableInsertion === true ? [plan.block] : [],
        ...takesCarrierMark ? [markOf(carrier.paragraph)] : [],
        ...takesCarrierIdentity ? directJoinTakes(carrier.paragraph, plan.block).map(textAt) : [],
        ...joined,
        joinEndAt(plan.block)
      ]
    };
  };
  const runs = groupInsertionRuns(orderBatchOperations(items, address), ({ plan }) => plan.insertionRun, ({ operation }) => operation.type === "setBlockParagraphProperties");
  return {
    ordered: orderAddressingBeforeRemoval(runs, (run) => ({
      addresses: run.flatMap((item) => access(item).addresses),
      removes: run.flatMap((item) => access(item).removes)
    })).flat(),
    insertionAfterSplit,
    collapsedRunStarts
  };
};
var CANONICAL_PUBLIC_OPERATION_DISPOSITIONS = {
  replaceInBlock: "compile",
  replaceRange: "compile",
  replaceBlock: "compile",
  splitBlock: "compile",
  formatRange: "compile",
  mergeBlockWithNext: "compile",
  setBlockParagraphProperties: "compile",
  insertAfterBlock: "compile",
  insertBeforeBlock: "compile",
  deleteBlock: "compile",
  commentOnBlock: "compile",
  commentOnRange: "compile",
  insertTable: "compile",
  insertSignatureTable: "compile",
  deleteTable: "compile",
  insertTableRow: "compile",
  deleteTableRow: "compile",
  insertTableColumn: "compile",
  deleteTableColumn: "compile",
  mergeTableCells: "compile",
  splitTableCell: "compile",
  deleteNote: "compile"
};
var INVALID_REQUEST = {
  condition: CANONICAL_CONDITION.invalidRequest
};
var STALE = { condition: CANONICAL_CONDITION.stale };
var INTERNAL = {
  condition: CANONICAL_CONDITION.internal
};
var stagingRefusalReason = (reason, ground) => {
  if (reason === "noChange")
    return "noopOperation";
  if (ground.rule === CANONICAL_RULE.contentControlLock)
    return "contentControlLock";
  if (ground.condition === CANONICAL_CONDITION.stale)
    return "staleRange";
  return "unsupportedBlock";
};
var resolveComment = ({ operation, from, to }) => {
  if ("comment" in operation && operation.comment !== undefined) {
    return {
      type: "commented",
      operation,
      comment: { text: operation.comment.text, from, to }
    };
  }
  return { type: "plain", operation };
};
var joinedParagraphsOf = (operationType, intents) => {
  const join = intents.find((intent) => intent.type === "joinParagraphs");
  if (join === undefined)
    return;
  if (operationType === "deleteBlock" && join.survivor === "first")
    return;
  return join.survivor === "first" ? {
    type: "joined",
    blockId: join.blockId,
    retiredBlockId: join.nextBlockId
  } : {
    type: "joined",
    blockId: join.nextBlockId,
    retiredBlockId: join.blockId
  };
};
var SPACING_FIELDS = [
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "beforeAutospacing",
  "afterAutospacing"
];
var INDENTATION_FIELDS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent"
];
var statedParagraphPatch = (properties) => {
  const patch = {};
  if (properties.styleId !== undefined) {
    patch["styleId"] = properties.styleId;
    patch["numPrFromStyle"] = null;
  }
  if (properties.outlineLevel !== undefined)
    patch["outlineLevel"] = properties.outlineLevel;
  if (properties.alignment !== undefined)
    patch["alignment"] = properties.alignment;
  const { numbering } = properties;
  if (numbering !== undefined && numbering.kind !== "newList")
    patch["numPr"] = numbering.kind === "inherit" ? null : numbering;
  const { spacing, indentation } = properties;
  if (spacing !== undefined) {
    for (const field of SPACING_FIELDS)
      patch[field] = spacing === null ? null : spacing[field] ?? null;
    patch["spacingExplicit"] = spacing === null ? null : spacingSidesAsRead(spacing) ?? null;
  }
  if (indentation !== undefined) {
    const read = indentation === null ? null : indentationAsRead(indentation);
    for (const field of INDENTATION_FIELDS)
      patch[field] = read === null ? null : read[field] ?? null;
  }
  return patch;
};
var resolveParagraphProperties = ({
  operation,
  paragraph,
  projection,
  mintList,
  refusal
}) => {
  const requested = operation.properties.numbering;
  const stated = statedNumbering(requested, mintList);
  const patch = statedParagraphPatch({
    ...operation.properties,
    ...stated.numbering === undefined ? {} : { numbering: stated.numbering }
  });
  if (Object.keys(patch).length === 0)
    return refusal("emptyOperation");
  const at = projection.addressAt(paragraph.start);
  if (at.isErr())
    return refusal("unsupportedBlock", undefined, at.error.ground);
  const intents = [
    {
      type: "formatParagraph",
      at: at.value,
      patch,
      ...stated.newList === undefined ? {} : { newList: stated.newList }
    }
  ];
  return Result.ok({
    type: "plain",
    operation,
    intents,
    normalizations: [],
    from: paragraph.start,
    to: paragraph.start + paragraph.node.content.size
  });
};
var statedPropertiesIntents = ({
  story,
  blockId,
  properties,
  mintList
}) => {
  if (properties === undefined)
    return [];
  const stated = statedNumbering(properties.numbering, mintList);
  const patch = statedParagraphPatch({
    ...properties,
    ...stated.numbering === undefined ? {} : { numbering: stated.numbering }
  });
  if (Object.keys(patch).length === 0)
    return [];
  return [
    {
      type: "formatParagraph",
      at: { story, blockId, offset: 0 },
      patch,
      ...stated.newList === undefined ? {} : { newList: stated.newList }
    }
  ];
};
var isBlockInsertion = (operation) => operation.type === "insertAfterBlock" || operation.type === "insertBeforeBlock";
var placesTable = (operation) => operation.type === "insertTable" || operation.type === "insertSignatureTable";
var placesBlock = (operation) => isBlockInsertion(operation) || placesTable(operation);
var placementSide = (operation) => {
  switch (operation.type) {
    case "insertBeforeBlock":
      return "before";
    case "insertAfterBlock":
      return "after";
    case "insertTable":
    case "insertSignatureTable":
      return operation.position ?? "after";
    default: {
      const unreachable = operation;
      return unreachable;
    }
  }
};
var staysInAnchorCell = ({
  operation,
  doc,
  anchor
}) => isBlockInsertion(operation) && operation.tablePlacement !== "besideTable" && findOutermostTableBoundary(doc, anchor.start - 1) !== null;
var outermostPutIsTable = (placed, side) => {
  const onSide = placed.filter((operation) => placementSide(operation) === side);
  const outermost = side === "after" ? onSide.at(-1) : onSide.at(0);
  return outermost !== undefined && placesTable(outermost);
};
var deletedParagraphPlacement = ({
  beside,
  lastBefore,
  firstAfter,
  tableBefore,
  tableAfter,
  after,
  keepsSectionMark,
  preservesRangeOrder
}) => {
  const before = beside.filter((operation) => placementSide(operation) === "before");
  const precededByTable = lastBefore === undefined ? tableBefore : placesTable(lastBefore);
  const followedByTable = firstAfter === undefined ? tableAfter : placesTable(firstAfter);
  if (precededByTable && followedByTable)
    return { type: "keepsTablesApart" };
  if (after !== "block" || keepsSectionMark)
    return { type: "inPlace" };
  const firstParagraph = before.findIndex((operation) => operation.type === "insertBeforeBlock");
  if (firstParagraph >= 0 && preservesRangeOrder())
    return { type: "inPlace" };
  return {
    type: "placedAfter",
    operationIds: new Set(firstParagraph < 0 ? [] : before.slice(firstParagraph).map(({ id }) => id))
  };
};
var tableLandsBeside = ({
  blockId,
  side,
  projection,
  noteReferences,
  besideDeletions
}) => {
  const paragraph = projection.paragraph(blockId);
  return paragraph !== undefined && outermostPutIsTable(besideDeletions.placedBeside(blockId), side) && besidePendingJoin({ side, paragraph, projection, noteReferences }).place.blockId === blockId;
};
var tableLandsAfter = ({
  paragraph,
  projection,
  noteReferences,
  besideDeletions
}) => {
  if (paragraph.node.attrs["pPrMark"] != null)
    return false;
  const first = besideDeletions.placedBeside(paragraph.blockId).find((operation) => placementSide(operation) === "after");
  if (first !== undefined)
    return placesTable(first);
  const next = projection.doc.resolve(positionAfter(paragraph, projection.doc)).nodeAfter;
  const nextId = next?.type.name === "paragraph" ? next.attrs["paraId"] : undefined;
  return typeof nextId === "string" && tableLandsBeside({
    blockId: nextId,
    side: "before",
    projection,
    noteReferences,
    besideDeletions
  });
};
var lastPutBetween = ({
  besideDeletions,
  before,
  blockId,
  opening,
  endsContainer = false,
  inputOrder
}) => {
  const order = (id) => inputOrder.findIndex((other) => other.id === id);
  const gap = [
    ...(typeof before === "string" ? besideDeletions.placedBeside(before) : []).filter((placed) => placementSide(placed) === "after"),
    ...[blockId, ...opening === undefined ? [] : [opening]].flatMap((id) => besideDeletions.placedBeside(id)).filter((placed) => placementSide(placed) === "before")
  ].toSorted((left, right) => order(left.id) - order(right.id));
  const standing = endsContainer || gap.some((placed) => {
    if (placesTable(placed))
      return true;
    const { id } = placed;
    const stated = inputOrder[order(id)];
    return stated !== undefined && "blockId" in stated && stated.blockId === blockId;
  });
  return standing ? gap.at(-1) : undefined;
};
var movedPastDeletion = ({
  operation,
  next,
  projection,
  noteReferences,
  besideDeletions,
  inputOrder,
  preservesRangeOrder,
  keepsSectionMark
}) => {
  if (next === undefined || !besideDeletions.deleted.has(next.blockId))
    return;
  const end = next.start - 1;
  const beside = besideDeletions.placedBeside(next.blockId);
  const order = (id) => inputOrder.findIndex((other) => other.id === id);
  const first = beside.find(({ type }) => type === "insertBeforeBlock");
  if (first === undefined || order(first.id) > order(operation.id))
    return;
  const after = projection.doc.resolve(positionAfter(next, projection.doc)).nodeAfter;
  if (after === null)
    return;
  const afterId = after.type.name === "paragraph" ? after.attrs["paraId"] : undefined;
  const options = { projection, noteReferences, besideDeletions };
  const followed = after.type.name === "paragraph" && !tableLandsAfter({ paragraph: next, ...options });
  const before = blockWithItsTextBoxesBefore(projection.doc.resolve(end))?.node ?? null;
  return deletedParagraphPlacement({
    beside,
    lastBefore: lastPutBetween({
      besideDeletions,
      before: before?.attrs["paraId"],
      blockId: next.blockId,
      inputOrder
    }),
    firstAfter: besideDeletions.firstBetween(next.blockId, afterId),
    tableBefore: before?.type.name === "table",
    tableAfter: after.type.name === "table" || typeof afterId === "string" && tableLandsBeside({ blockId: afterId, side: "before", ...options }),
    after: followed ? "paragraph" : "block",
    keepsSectionMark: keepsSectionMark(next),
    preservesRangeOrder: () => preservesRangeOrder(next, after)
  }).type === "placedAfter" ? next : undefined;
};
var gapStartAsTheBatchRuns = (doc, boundary, landed) => {
  let gap = insertionGap(doc, boundary, "before");
  for (const at of landed ?? [])
    if (at > gap && at <= boundary)
      gap = at;
  return gap;
};
var blockInsertionPlace = (operation, paragraph, projection, noteReferences, landedEarlier, staysInCell) => {
  const side = operation.type === "insertAfterBlock" ? "after" : "before";
  const table = staysInCell ? null : findOutermostTableBoundary(projection.doc, paragraph.start - 1);
  const atGapStart = (boundary, position) => {
    const gap = gapStartAsTheBatchRuns(projection.doc, boundary, landedEarlier);
    if (gap >= boundary)
      return;
    const $gap = projection.doc.resolve(gap);
    const first = $gap.nodeAfter;
    const end = paragraphBeside($gap, "before", projection);
    if (end !== undefined)
      return { at: { type: "after", blockId: end.blockId }, position };
    if (first?.type.name === "table") {
      const blockId = tableBlockAddress(projection, {
        table: first,
        tableStart: gap + 1
      });
      if (blockId !== undefined)
        return { at: { type: "beforeTable", blockId }, position };
    }
    const start = first?.type.name === "paragraph" ? projection.paragraphStartingAt(gap) : undefined;
    return start === undefined ? undefined : { at: { type: "before", blockId: start.blockId }, position };
  };
  if (table === null && side === "before") {
    const place = atGapStart(paragraph.start - 1, paragraph.start);
    if (place !== undefined && !(staysInCell && place.at.type === "beforeTable"))
      return place;
  }
  if (table === null)
    return {
      at: { type: side, blockId: paragraph.blockId },
      position: side === "after" ? paragraph.start + paragraph.node.content.size : paragraph.start
    };
  const joining = side === "before" ? firstParagraphJoiningTable({
    doc: projection.doc,
    paragraphPos: table.before,
    noteReferences
  }) : null;
  const joined = joining === null ? undefined : projection.paragraphStartingAt(joining);
  if (joined !== undefined)
    return {
      at: { type: "before", blockId: joined.blockId },
      position: joined.start
    };
  const position = table[side];
  const walked = side === "before" ? atGapStart(position, position) : undefined;
  if (walked !== undefined)
    return walked;
  const neighbour = paragraphBeside(projection.doc.resolve(position), side, projection);
  if (neighbour !== undefined)
    return {
      at: {
        type: side === "after" ? "before" : "after",
        blockId: neighbour.blockId
      },
      position
    };
  const outerTable = projection.doc.nodeAt(table.before);
  const blockId = outerTable === null ? undefined : tableBlockAddress(projection, {
    table: outerTable,
    tableStart: table.before + 1
  });
  if (blockId === undefined)
    return;
  return {
    at: { type: side === "after" ? "afterTable" : "beforeTable", blockId },
    position
  };
};
var writesWords = (operation) => operation.type === "mergeBlockWithNext" && (operation.separator ?? "") !== "";
var blockBeside = ($gap, side) => {
  if (side === "before")
    return blockWithItsTextBoxesBefore($gap);
  const node = $gap.nodeAfter;
  return node === null ? null : { node, position: $gap.pos };
};
var paragraphBeside = ($gap, side, projection) => {
  const beside = blockBeside($gap, side);
  return beside?.node.type.name === "paragraph" ? projection.paragraphStartingAt(beside.position) : undefined;
};
var besideAsItStands = (paragraph) => ({
  place: paragraph,
  formattingSource: paragraph
});
var positionAfter = (paragraph, doc) => endOfParagraphWithItsTextBoxes(doc, paragraph.start - 1);
var placeAfter = ({
  paragraph,
  projection,
  noteReferences,
  landedEarlier,
  wordsWritten
}) => {
  const rule = insertionAfterPendingBreak({
    doc: projection.doc,
    paragraphPos: paragraph.start - 1,
    noteReferences,
    wordsWritten,
    ...joinBoundsAsTheBatchRuns(landedEarlier, paragraph.start - 1, projection.doc)
  });
  switch (rule.type) {
    case "afterParagraph":
      return besideAsItStands(paragraph);
    case "afterJoin": {
      const last = endOfJoinAsTheBatchRuns({
        join: { first: paragraph.start - 1, last: rule.survivor },
        landed: landedEarlier,
        paragraphPos: paragraph.start - 1,
        doc: projection.doc
      });
      if (last !== rule.survivor && rule.keepsWords)
        return besideAsItStands(paragraph);
      const end = projection.paragraphStartingAt(last) ?? panic("A pending join lost its paragraph.");
      return besideAsItStands(end);
    }
    default: {
      const unreachable = rule;
      return unreachable;
    }
  }
};
var endOfJoinAsTheBatchRuns = ({
  join,
  landed,
  paragraphPos,
  doc
}) => {
  if (landed === undefined || landed.size === 0)
    return join.last;
  const at = doc.resolve(join.first);
  let position = join.first;
  let last = join.first;
  for (let index = at.index();index < at.parent.childCount; index++) {
    const block = at.parent.child(index);
    const next = position + block.nodeSize;
    if (block.type.name === "paragraph")
      last = position;
    if (next > join.last)
      break;
    if (landed.has(next) && last >= paragraphPos)
      return last;
    position = next;
  }
  return join.last;
};
var joinBoundsAsTheBatchRuns = (landed, paragraphPos, doc) => {
  let startsFrom;
  let endsAt;
  const $paragraph = doc.resolve(paragraphPos);
  for (const gap of landed ?? []) {
    if (!doc.resolve(gap).sameParent($paragraph))
      continue;
    if (gap <= paragraphPos) {
      if (startsFrom === undefined || gap > startsFrom)
        startsFrom = gap;
    } else if (endsAt === undefined || gap < endsAt)
      endsAt = gap;
  }
  return { startsFrom, endsAt };
};
var withoutNumbering = ({
  numPr: _numPr,
  numPrFromStyle: _numPrFromStyle,
  ...formatting
}) => formatting;
var isTakenWholeOnAcceptance = ({ pPrMark, content }) => (pPrMark?.kind === "del" || pPrMark?.kind === "moveFrom" || pPrMark?.deletion !== undefined) && content.every(({ type }) => type === "deletion" || type === "moveFrom");
var LENT_RUN_PROPERTIES = [
  "fontFamily",
  "fontSize",
  "fontSizeCs",
  "color",
  "language"
];
var lentRunFormatting = (source) => {
  const words = paragraphVisibleTextRuns(source).filter(({ run, text, kind }) => kind === "content" && run.formatting?.hidden !== true && text.trim() !== "").map(({ run }) => run);
  const [first, ...rest] = words;
  if (first?.formatting === undefined)
    return;
  const lent = {};
  for (const property of LENT_RUN_PROPERTIES) {
    const value = first.formatting[property];
    if (value !== undefined && rest.every(({ formatting }) => canonicalJson(formatting?.[property]) === canonicalJson(value)))
      Object.assign(lent, { [property]: value });
  }
  return Object.keys(lent).length === 0 ? undefined : lent;
};
var lentFormatting = ({
  formatting,
  source,
  namesSource
}) => formatting !== undefined && !namesSource && isTakenWholeOnAcceptance(source) ? withoutNumbering(formatting) : formatting;
var goneWholeBefore = (doc, paragraphPos) => {
  const at = doc.resolve(paragraphPos);
  const ids = [];
  for (let index = at.index() - 1;index >= 0; index--) {
    const previous = at.parent.child(index);
    if (anchoredTextBoxId(previous) !== undefined)
      continue;
    const id = previous.attrs["paraId"];
    if (previous.type.name !== "paragraph" || !goesWholeOnAcceptance(previous) || typeof id !== "string")
      break;
    ids.push(id);
  }
  return ids;
};
var goesWholeOnAcceptance = (paragraph) => paragraph.type.name === "paragraph" && markGoesWhenAccepted(paragraph.attrs["pPrMark"]) && !paragraphContentOf(paragraph, "accepted");
var followersGoOnAcceptance = (doc, position) => {
  const at = doc.resolve(position);
  const { parent } = at;
  let earlier = null;
  for (let index = at.index();index < parent.childCount; index += 1) {
    const block = parent.child(index);
    if (anchoredTextBoxId(block) !== undefined)
      continue;
    if (block.type.name !== "paragraph" || block.attrs["_sectionProperties"] != null || paragraphContentOf(block, "accepted") || earlier !== null && !goesWholeOnAcceptance(earlier))
      return false;
    earlier = block;
  }
  return at.index() < parent.childCount;
};
var besidePendingJoin = ({
  side,
  paragraph,
  projection,
  noteReferences,
  landedEarlier,
  wordsWritten
}) => {
  const options = {
    doc: projection.doc,
    paragraphPos: paragraph.start - 1,
    noteReferences,
    wordsWritten
  };
  const bounds = joinBoundsAsTheBatchRuns(landedEarlier, options.paragraphPos, projection.doc);
  const join = pendingJoinParagraphs({ ...options, ...bounds });
  const at = (position) => position === options.paragraphPos ? paragraph : projection.paragraphStartingAt(position);
  const end = at(join.last);
  const place = side === "after" ? end : at(join.first);
  if (place === undefined || end === undefined)
    return panic("A pending join lost its paragraph.");
  const formattingSource = bounds.endsAt !== undefined && side === "before" && markGoesWhenAccepted(end.node.attrs["pPrMark"]) ? paragraph : end;
  return { place, formattingSource };
};
var landingBeside = ({
  operation,
  projection,
  noteReferences,
  deleted,
  landedEarlier
}) => {
  const paragraph = projection.paragraph(operation.blockId);
  if (paragraph === undefined)
    return;
  const side = placementSide(operation);
  const idOf = (node) => node?.type.name === "paragraph" ? node.attrs["paraId"] : undefined;
  const options = { paragraph, projection, noteReferences, landedEarlier };
  if (placesTable(operation) && side === "before" && deleted.has(operation.blockId)) {
    const { place } = besidePendingJoin({ ...options, side });
    const previous = idOf(blockBeside(projection.doc.resolve(place.start - 1), "before")?.node);
    if (typeof previous === "string" && !deleted.has(previous))
      return { blockId: previous, side: "after" };
  }
  const table = staysInAnchorCell({
    operation,
    doc: projection.doc,
    anchor: paragraph
  }) ? null : findOutermostTableBoundary(projection.doc, paragraph.start - 1);
  if (table !== null) {
    if (deleted.size === 0)
      return;
    const $gap = projection.doc.resolve(insertionGap(projection.doc, table[side], side));
    const before = idOf(blockBeside($gap, "before")?.node), after = idOf($gap.nodeAfter);
    if (side === "before" && typeof before === "string")
      return { blockId: before, side: "after" };
    return typeof after === "string" ? { blockId: after, side: "before" } : null;
  }
  const { place } = operation.type === "insertAfterBlock" ? placeAfter(options) : besidePendingJoin({ ...options, side });
  return { blockId: place.blockId, side };
};
var namedBeside = (operation, landing) => {
  const { blockId, side } = landing ?? { blockId: "", side: "after" };
  if (!isBlockInsertion(operation))
    return { ...operation, blockId, position: side };
  return side === "after" ? { ...operation, type: "insertAfterBlock", blockId } : { ...operation, type: "insertBeforeBlock", blockId };
};
var resolveBlockInsertion = ({
  operation,
  listStart,
  paragraph,
  named,
  formattingSource,
  projection,
  document,
  noteReferences,
  story,
  mintList,
  refusal,
  skipAlike,
  landedEarlier,
  staysInCell
}) => {
  const { text } = operation;
  const markdown = operation.textFormat === "markdown" ? compileMarkdownInsertion(text) : undefined;
  if (markdown?.type === "unsupported")
    return skipAlike("unsupportedBlock", markdown.message);
  const requested = markdown?.listKind === undefined ? operation.numbering : { kind: "newList", format: markdown.listKind };
  const stated = statedNumbering(requested, mintList);
  const inline = operation.lineBreakMode === "inline";
  if (markdown === undefined && !noteReferenceEditsAllowed() && /\[\^(?:e)?\d+\]/u.test(text))
    return refusal("protectedReference", "An insertion writes no note marker of its own.");
  const split = markdown === undefined && !inline && LINE_BREAK_PATTERN.test(text);
  const lines = split ? text.split(LINE_BREAK_PATTERN).filter((line) => line.trim().length > 0) : [text];
  const texts = lines.length === 0 ? [""] : lines;
  const ownPatch = Object.entries(statedParagraphPatch({
    ...operation.styleId === undefined ? {} : { styleId: operation.styleId },
    ...operation.outlineLevel === undefined ? {} : { outlineLevel: operation.outlineLevel },
    ...operation.alignment === undefined ? {} : { alignment: operation.alignment },
    ...operation.spacing === undefined ? {} : { spacing: operation.spacing },
    ...operation.indentation === undefined ? {} : { indentation: operation.indentation },
    ...stated.numbering === undefined ? {} : { numbering: stated.numbering }
  }));
  const everyParagraph = operation.formattingScope === "allParagraphs" || markdown?.listKind !== undefined;
  const formats = (index) => index === 0 || everyParagraph;
  const markdownNumbering = stated.numbering?.kind === "reference" ? stated.numbering : undefined;
  let markdownParagraphs;
  if (markdown !== undefined) {
    markdownParagraphs = [];
    for (const {
      listRendering: _listRendering,
      ...item
    } of markdown.paragraphs) {
      if (markdownNumbering !== undefined)
        item.formatting = { ...item.formatting, numPr: markdownNumbering };
      markdownParagraphs.push(item);
    }
  }
  const paragraphsFrom = ({
    formatting: source,
    run
  }) => {
    const lentRun = operation.inheritFormatting === false || operation.styleId !== undefined ? undefined : run;
    if (markdownParagraphs !== undefined)
      return markdownParagraphs.map((written, index) => Object.assign({}, written, {
        content: written.content.map((markdownRun) => inType(formats(index) ? lentRun : undefined, markdownRun))
      }));
    const formatting = operation.inheritFormatting === false ? {} : { ...source };
    for (const [key, value] of ownPatch)
      if (value === null)
        Reflect.deleteProperty(formatting, key);
      else
        formatting[key] = value;
    return texts.map((line, index) => {
      const own = formats(index) ? { ...formatting } : {};
      if (index === 0 && operation.pageBreakBefore === true)
        own["pageBreakBefore"] = true;
      const pageBreak = index === 0 ? operation.hardPageBreak : undefined;
      let content = [];
      if (pageBreak !== undefined)
        content = [
          {
            type: "run",
            content: [
              {
                type: "break",
                breakType: "page",
                ...pageBreak.clear === undefined ? {} : { clear: pageBreak.clear }
              }
            ]
          }
        ];
      else if (line !== "")
        content = emphasisRuns(line, formats(index) ? lentRun : undefined);
      return {
        type: "paragraph",
        content,
        ...Object.keys(own).length === 0 ? {} : { formatting: own }
      };
    });
  };
  const sourceFormatting = paragraphFormattingWithAuthoredIndentation(formattingSource.source);
  const namesSource = formattingSource.blockId === named.blockId;
  const paragraphs = paragraphsFrom({
    formatting: lentFormatting({
      formatting: sourceFormatting,
      source: formattingSource.source,
      namesSource
    }),
    run: lentRunFormatting({
      paragraph: formattingSource.source,
      controls: (locateParagraphThroughTextBoxes(document, story, formattingSource.blockId) ?? panic("A projected paragraph is in the document.")).controls
    })
  });
  const place = listStart === undefined ? blockInsertionPlace(operation, paragraph, projection, noteReferences, landedEarlier, staysInCell) : {
    at: { type: "containerStart", blockId: listStart.blockId },
    position: listStart.position
  };
  if (place === undefined)
    return refusal("unsupportedBlock", "A table-side insertion needs a paragraph there.", INVALID_REQUEST);
  const intents = [
    {
      type: "insertParagraphs",
      story,
      at: place.at,
      paragraphs,
      ...stated.newList === undefined ? {} : { newList: stated.newList }
    }
  ];
  const { position } = place;
  if (operation.comment !== undefined && texts.every((line) => line.length === 0))
    return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
  const normalizations = split ? [
    {
      id: operation.id,
      code: "splitMultilineText",
      paragraphCount: texts.length
    }
  ] : [];
  const resolved = {
    intents,
    normalizations,
    from: position,
    to: position,
    ...operation.inheritFormatting !== false ? {
      inheritsFrom: {
        blockId: formattingSource.blockId,
        position: formattingSource.start - 1,
        markDeleted: markGoesWhenAccepted(formattingSource.node.attrs["pPrMark"]),
        followsAnchor: operation.type === "insertAfterBlock" && formattingSource.blockId === paragraph.blockId,
        namesSource,
        paragraphs: paragraphsFrom
      }
    } : {}
  };
  if (operation.comment === undefined)
    return Result.ok({ type: "plain", operation, ...resolved });
  const anchor = { story, blockId: place.at.blockId, offset: 0 };
  const beside = place.at.type === "after" ? projection.paragraph(place.at.blockId) : undefined;
  return Result.ok({
    type: "commented",
    operation,
    comment: {
      text: operation.comment.text,
      from: anchor,
      to: beside === undefined ? anchor : { ...anchor, offset: paragraphLength(beside.source) },
      inserted: true
    },
    ...resolved
  });
};
var retiredBreakAsItRuns = (document, story, intents) => {
  return intents.map((intent) => {
    if (intent.type !== "replaceText")
      return intent;
    const here = locateParagraphThroughTextBoxes(document, story, intent.to.blockId);
    if (here === undefined)
      return intent;
    const index = here.blocks.slice(0, here.index).findLastIndex((block) => !isBlockBoundary(block));
    const before = here.blocks[index];
    if (before?.type !== "paragraph" || before.paraId === undefined || idKey(before.paraId) === idKey(intent.from.blockId))
      return intent;
    const goesWhole = markGoesWhenAccepted(before.pPrMark) && !paragraphHoldsContentOnceAccepted(before);
    if (goesWhole || index !== here.index - 1)
      return {
        type: "deleteParagraphs",
        story,
        blockIds: [intent.to.blockId]
      };
    return {
      ...intent,
      from: {
        story: intent.from.story,
        blockId: before.paraId,
        offset: paragraphLength(before)
      }
    };
  });
};
var deletionIntentsAsItRuns = (document, story, intents) => {
  return intents.flatMap((intent) => {
    if (intent.type !== "joinParagraphs")
      return [intent];
    const here = locateParagraphThroughTextBoxes(document, story, intent.nextBlockId);
    if (here === undefined)
      return [intent];
    const before = here.blocks[here.index - 1];
    if (before?.type === "table" && here.index === here.blocks.length - 1)
      return [];
    if (before?.type !== "paragraph" || before.paraId === undefined || idKey(before.paraId) === idKey(intent.blockId))
      return [intent];
    return [{ ...intent, blockId: before.paraId }];
  });
};
var loneDeletedParagraph = (intents) => {
  const [deletion, ...rest] = intents;
  if (deletion?.type !== "deleteParagraphs" || deletion.move === true || rest.length > 0 || deletion.blockIds.length !== 1)
    return;
  return deletion.blockIds.at(0);
};
var paragraphClearedAsItRuns = (document, story, blockId) => {
  const here = locateParagraphThroughTextBoxes(document, story, blockId);
  if (here === undefined)
    return;
  const length = paragraphLength(here.paragraph);
  const cleared = length === 0 ? [] : [
    {
      type: "replaceText",
      from: { story, blockId, offset: 0 },
      to: { story, blockId, offset: length },
      text: ""
    }
  ];
  return { here, cleared };
};
var finalDeletionIntentsAsItRuns = (document, story, intents) => {
  const blockId = loneDeletedParagraph(intents);
  if (blockId === undefined)
    return intents;
  const located = paragraphClearedAsItRuns(document, story, blockId);
  if (located === undefined || located.here.index !== located.here.blocks.length - 1)
    return intents;
  const { here, cleared } = located;
  const before = here.blocks[here.index - 1];
  if (before?.type !== "paragraph" || before.paraId === undefined)
    return cleared;
  return [
    ...cleared,
    {
      type: "joinParagraphs",
      story,
      blockId: before.paraId,
      nextBlockId: blockId,
      survivor: SPLIT_HALVES.FIRST
    }
  ];
};
var sectionEndDeletionAsItRuns = ({
  document,
  story,
  blockId,
  tracked
}) => {
  const whole = [
    { type: "deleteParagraphs", story, blockIds: [blockId] }
  ];
  const located = paragraphClearedAsItRuns(document, story, blockId);
  if (located === undefined)
    return whole;
  const { here, cleared } = located;
  const before = here.blocks.slice(0, here.index).findLast((block) => !isBlockBoundary(block) && !(tracked && block.type === "paragraph" && markGoesWhenAccepted(block.pPrMark) && !paragraphHoldsContentOnceAccepted(block)));
  if (before === undefined)
    return whole;
  if (before.type !== "paragraph")
    return cleared;
  if (before.paraId === undefined || before.sectionProperties !== undefined)
    return whole;
  if (!tracked)
    return [
      ...cleared,
      {
        type: "joinParagraphs",
        story,
        blockId: before.paraId,
        nextBlockId: blockId,
        survivor: directJoinSurvivor({ laterMarkRemains: true })
      }
    ];
  return [
    {
      type: "replaceText",
      from: { story, blockId: before.paraId, offset: paragraphLength(before) },
      to: { story, blockId, offset: paragraphLength(here.paragraph) },
      text: ""
    }
  ];
};
var collapsedRunStartIntentsAsItRuns = ({
  document,
  story,
  deletionSurvivorOf,
  intents
}) => {
  const blockId = loneDeletedParagraph(intents);
  if (blockId === undefined)
    return intents;
  const survivor = deletionSurvivorOf.get(idKey(blockId));
  if (survivor === undefined || locateParagraphThroughTextBoxes(document, story, blockId) !== undefined)
    return intents;
  return paragraphClearedAsItRuns(document, story, survivor)?.cleared ?? intents;
};
var formattingIntentsAsItRuns = ({
  document,
  story,
  survivorOf,
  openingSurvivorOf,
  deletionSurvivorOf,
  intents
}) => {
  if (survivorOf.size === 0)
    return intents;
  const present = new Set(paragraphsThroughTextBoxes(document, story).map(({ paragraph }) => idKey(paragraph.paraId ?? "")));
  const bound = (at, survivors = survivorOf) => {
    const survivor = survivors.get(idKey(at.blockId));
    return survivor === undefined || present.has(idKey(at.blockId)) ? at : { story: at.story, blockId: survivor, offset: 0 };
  };
  return intents.map((intent) => {
    switch (intent.type) {
      case "tableBlock": {
        const { operation } = intent;
        if (operation.type !== DOCUMENT_OP_TYPES.INSERT_TABLE || operation.anchor !== "paragraph")
          return intent;
        const { blockId } = bound({
          story: operation.story,
          blockId: operation.blockId,
          offset: 0
        });
        if (blockId === operation.blockId)
          return intent;
        const here = locateParagraphThroughTextBoxes(document, story, blockId);
        const ends = here !== undefined && here.index === here.blocks.length - 1;
        return {
          ...intent,
          operation: {
            ...operation,
            blockId,
            ...operation.side === "after" && ends ? { paragraphAfter: "empty" } : {}
          }
        };
      }
      case "formatParagraph":
        return { ...intent, at: bound(intent.at) };
      case "setList":
        return {
          ...intent,
          items: intent.items.map((item) => ({ ...item, at: bound(item.at) }))
        };
      case "insertParagraphs": {
        const { at } = intent;
        if (at.type !== "before" && at.type !== "after")
          return intent;
        if (present.has(idKey(at.blockId)))
          return intent;
        const opening = at.type === "before" ? openingSurvivorOf.get(idKey(at.blockId)) : undefined;
        if (opening !== undefined)
          return { ...intent, at: { type: "before", blockId: opening } };
        const { blockId } = bound({ story, blockId: at.blockId, offset: 0 }, deletionSurvivorOf);
        return blockId === at.blockId ? intent : { ...intent, at: { type: at.type, blockId } };
      }
      default:
        return intent;
    }
  });
};
var opensSurvivor = ({
  document,
  story,
  absorption: { absorbed, survivor }
}) => {
  const gone = locateParagraphThroughTextBoxes(document, story, absorbed);
  const kept = locateParagraphThroughTextBoxes(document, story, survivor);
  return gone !== undefined && kept !== undefined && gone.blocks === kept.blocks && gone.index < kept.index;
};
var holdsOriginalWords = (paragraph) => {
  let holds = false;
  paragraph.descendants((node) => {
    if (node.isText && !node.marks.some(({ type }) => type.name === "insertion" || type.name === "deletion"))
      holds = true;
    return !holds;
  });
  return holds;
};
var addedMarkDeletedBeforeTable = (paragraph, following, author) => paragraph?.type === "paragraph" && paragraph.paraId !== undefined && (paragraph.pPrMark?.kind === "ins" || paragraph.pPrMark?.kind === "moveTo") && paragraph.pPrMark.deletion === undefined && following?.type === "table" && following.rows.length > 0 && (paragraph.pPrMark.info.author !== author || following.rows.some((row) => row.structuralChange?.type === "tableRowInsertion"));
var addedMarkBeforeTableAsItRuns = ({
  document,
  story,
  blockId,
  author,
  intents
}) => {
  const here = locateParagraphThroughTextBoxes(document, story, blockId);
  const blocks = here?.blocks ?? [];
  const index = here?.index ?? -1;
  const paragraph = blocks[index];
  const following = blocks[index + 1];
  const [only] = intents;
  if (following?.type === "paragraph" && paragraph?.type === "paragraph" && paragraph.paraId !== undefined && paragraph.pPrMark?.kind === "ins" && paragraph.pPrMark.deletion === undefined && intents.length === 1 && only?.type === "replaceText" && idKey(only.from.blockId) === idKey(blockId) && idKey(only.to.blockId) === idKey(blockId))
    return [{ type: "deleteParagraphs", story, blockIds: [paragraph.paraId] }];
  if (!addedMarkDeletedBeforeTable(paragraph, following, author))
    return intents;
  return [{ type: "deleteParagraphs", story, blockIds: [paragraph.paraId] }];
};
var takenOverBreakRetractionAsItRuns = ({
  document,
  story,
  blockId,
  author,
  suggestionId,
  intents
}) => {
  const blocks = findStoryBody(document, story)?.content ?? [];
  const paragraph = blocks.at(-1);
  const previous = blocks.at(-2);
  const owns = (info) => info.author === author && info.suggestionId === suggestionId;
  if (paragraph?.type !== "paragraph" || paragraph.paraId === undefined || idKey(paragraph.paraId) !== idKey(blockId) || !paragraph.content.every((item) => item.type === "insertion" && owns(item.info) || isCommentAnchorCarrierType(item.type)) || previous?.type !== "paragraph" || previous.pPrMark?.kind !== "ins" || previous.pPrMark.deletion !== undefined || previous.pPrMark.survivor !== "first" || !owns(previous.pPrMark.info))
    return intents;
  return [{ type: "deleteParagraphs", story, blockIds: [paragraph.paraId] }];
};
var suggestionIdOf = (mode, operation) => mode === "suggested" ? ("suggestionId" in operation ? operation.suggestionId : undefined) ?? operation.id : undefined;
var takenBackWhole = ({
  paragraph,
  author,
  suggestionId
}) => {
  if (paragraph?.type !== "paragraph")
    return false;
  const owns = (info) => info.author === author && info.suggestionId === suggestionId;
  return paragraph.pPrMark?.kind === "ins" && paragraph.pPrMark.deletion === undefined && owns(paragraph.pPrMark.info) && paragraph.content.every((item) => item.type === "insertion" && owns(item.info) || isCommentAnchorCarrierType(item.type));
};
var commentsRetiredBetween = (before, after) => {
  const kept = new Set((after.package.document.comments ?? []).map(({ id }) => id));
  return (before.package.document.comments ?? []).flatMap(({ id, parentId }) => parentId === undefined && !kept.has(id) ? [id] : []);
};
var rangeCommentsAnchoredInBlock = (document, doc, story, blockId) => {
  const opened = rangeCommentIdsOpenedInBlock(document, story, blockId);
  if (opened.length === 0)
    return [];
  const coveredElsewhere = rangeCommentIdsCoveredOutsideBlock(doc, blockId);
  return opened.filter((id) => !coveredElsewhere.has(id));
};
var nodePastBoundaries = ($pos) => {
  for (let index = $pos.index();index < $pos.parent.childCount; index += 1) {
    const node = $pos.parent.child(index);
    if (!standsBesideBlocks(node))
      return node;
  }
  return null;
};
var nodeBeforeBoundaries = ($pos) => {
  for (let index = $pos.index() - 1;index >= 0; index -= 1) {
    const node = $pos.parent.child(index);
    if (!standsBesideBlocks(node))
      return node;
  }
  return null;
};
var pendingDeletionWhole = (table) => {
  let rows = 0;
  let deleted = 0;
  table.forEach((row) => {
    rows += 1;
    if (row.attrs["trDel"] != null)
      deleted += 1;
  });
  return rows > 0 && deleted === rows;
};
var paragraphPastTables = ($pos, removed) => {
  let passed = false;
  for (let index = $pos.index() - 1;index >= 0; index -= 1) {
    const node = $pos.parent.child(index);
    if (standsBesideBlocks(node))
      continue;
    if (node.type.name !== "table") {
      return passed && node.type.name === "paragraph" ? node : null;
    }
    if (!removed(node))
      return null;
    passed = true;
  }
  return null;
};
var paragraphPastPendingTables = ($pos, removedByBatch = () => false) => paragraphPastTables($pos, (table) => pendingDeletionWhole(table) || removedByBatch(table));
var wordsAfterJoin = (blocks, breakPending) => {
  let removes = false;
  let reachedStandingMark = false;
  for (const block of blocks) {
    if (isBlockBoundary(block))
      continue;
    if (block.type !== "paragraph")
      return (removes || breakPending) && block.type === "table" ? "inTable" : "standing";
    if (reachedStandingMark || paragraphHoldsContentOnceAccepted(block))
      return "standing";
    reachedStandingMark = !markGoesWhenAccepted(block.pPrMark);
    if (!breakPending && reachedStandingMark)
      return "standing";
    removes ||= paragraphHoldsContent(block) || block.pPrMark?.kind === "del";
  }
  return removes ? "noneRemaining" : "standing";
};
var mergeIntentsAsItRuns = ({
  document,
  story,
  intents,
  mode
}) => {
  const join = intents.find((intent) => intent.type === "joinParagraphs");
  if (join === undefined || findStoryBody(document, story) === undefined)
    return { intents, separator: "unchanged" };
  const locations = paragraphsThroughTextBoxes(document, story);
  const key = idKey(join.blockId);
  const at = locations.findIndex(({ paragraph }) => idKey(paragraph.paraId ?? "") === key);
  const here = locations[at];
  const was = idKey(join.nextBlockId);
  const bindsToNext = mode === "direct" || !locations.some(({ paragraph }) => idKey(paragraph.paraId ?? "") === was);
  if (here === undefined)
    return bindsToNext ? null : { intents, separator: "unchanged" };
  const end = paragraphLength(here.paragraph);
  const siblings = locateParagraphThroughTextBoxes(document, story, join.blockId)?.blocks;
  const words = siblings === undefined ? "standing" : wordsAfterJoin(siblings.slice(here.index + 1), markGoesWhenAccepted(here.paragraph.pPrMark));
  const omitBeforeTable = words === "inTable" && here.paragraph.pPrMark?.kind === "del" && editorParagraphGroupsThroughTextBoxes(document, story).find(({ paragraphs }) => paragraphs.includes(here.paragraph))?.paragraphs.every((paragraph) => !paragraphHoldsContentOnceAccepted(paragraph)) === true;
  const gap = gapOutsideExhaustedComments({
    document,
    story,
    paragraph: here.paragraph,
    gap: {
      offset: end,
      zeroWidthBefore: defaultInsertionGap(here.paragraph.content, end).zeroWidthBefore
    }
  });
  const separatorAtEnd = [];
  for (const intent of intents) {
    if (intent.type !== "replaceText" || idKey(intent.from.blockId) !== key || intent.from.offset !== intent.to.offset) {
      separatorAtEnd.push(intent);
      continue;
    }
    if (words !== "noneRemaining" && !omitBeforeTable)
      separatorAtEnd.push({
        ...intent,
        from: { ...intent.from, ...gap },
        to: { ...intent.to, ...gap }
      });
  }
  const separator = omitBeforeTable && separatorAtEnd.length < intents.length ? "omittedBeforeTable" : "unchanged";
  if (!bindsToNext)
    return { intents: separatorAtEnd, separator };
  const next = locations[at + 1];
  const between = siblings?.slice(here.index + 1, next?.index ?? here.index + 1);
  const follows = next !== undefined && JSON.stringify(here.list) === JSON.stringify(next.list) && (here.index + 1 === next.index || here.paragraph.sectionProperties === undefined && between !== undefined && between.length === next.index - here.index - 1 && between.every(isBlockBoundary));
  const nextId = follows ? next.paragraph.paraId : undefined;
  if (nextId === undefined)
    return;
  const boundToNext = (intent) => {
    switch (intent.type) {
      case "joinParagraphs":
        return idKey(intent.nextBlockId) === was ? { ...intent, nextBlockId: nextId } : intent;
      case "formatParagraph":
        return idKey(intent.at.blockId) === was ? { ...intent, at: { ...intent.at, blockId: nextId } } : intent;
      case "setList":
        return {
          ...intent,
          items: intent.items.map((item) => idKey(item.at.blockId) === was ? { ...item, at: { ...item.at, blockId: nextId } } : item)
        };
      default:
        return intent;
    }
  };
  return { intents: separatorAtEnd.map(boundToNext), separator };
};
var joinRunsWordsOn = (blocks, index, notThereYet) => {
  for (let at = index;at >= 0; at -= 1) {
    const block = blocks[at];
    if (block === undefined || isBlockBoundary(block) || notThereYet(block))
      continue;
    if (block.type !== "paragraph")
      return false;
    if (at === index) {
      if (block.content.length === 0)
        return true;
    } else if (!markJoinsOnFromBefore(block.pPrMark))
      return false;
    if (paragraphHoldsContentOnceAccepted(block))
      return true;
  }
  return false;
};
var insertionIntentsAsItRuns = ({
  document,
  story,
  survivorOf,
  insertedBy,
  inputIndex,
  resolvedOperation
}) => {
  const { intents, inheritsFrom } = resolvedOperation;
  if (inheritsFrom === undefined)
    return intents;
  const locate = (blockId) => locateParagraphThroughTextBoxes(document, story, blockId);
  const survivor = survivorOf.get(idKey(inheritsFrom.blockId));
  const at = locate(inheritsFrom.blockId) ?? (survivor === undefined ? undefined : locate(survivor));
  if (at === undefined)
    return intents;
  let source = at.paragraph;
  if (!inheritsFrom.followsAnchor || inheritsFrom.markDeleted && insertedBy.size > 0) {
    const producer = (block) => block.type === "paragraph" && block.paraId !== undefined ? insertedBy.get(idKey(block.paraId)) : undefined;
    const insertedLater = (block) => (producer(block)?.inputIndex ?? inputIndex) > inputIndex;
    let index = at.index;
    let reached = source;
    while (markGoesWhenAccepted(reached.pPrMark)) {
      let next = at.blocks[++index];
      while (next !== undefined && (isBlockBoundary(next) || insertedLater(next)))
        next = at.blocks[++index];
      if (next?.type !== "paragraph")
        break;
      const gap = producer(next)?.gap;
      if (gap !== undefined && gap <= inheritsFrom.position)
        break;
      reached = next;
    }
    if (!inheritsFrom.markDeleted)
      source = reached;
    else if (reached !== source && (!inheritsFrom.followsAnchor || producer(reached) !== undefined && !paragraphHoldsContentOnceAccepted(source)) && paragraphHoldsContentOnceAccepted(reached) && joinRunsWordsOn(at.blocks, at.index, insertedLater))
      source = reached;
  }
  const lent = lentFormatting({
    formatting: paragraphFormattingWithAuthoredIndentation(source),
    source,
    namesSource: inheritsFrom.namesSource && source === at.paragraph
  });
  const copied = [];
  for (const intent of intents)
    copied.push(intent.type === "insertParagraphs" ? Object.assign({}, intent, {
      paragraphs: inheritsFrom.paragraphs({
        formatting: lent,
        run: lentRunFormatting({
          paragraph: source,
          controls: at.controls
        })
      })
    }) : intent);
  return copied;
};
var tableSideAsParagraph = (anchor, projection) => {
  if (anchor.type !== "table")
    return anchor;
  const paragraph = projection.paragraph(anchor.at.blockId);
  const table = paragraph === undefined ? null : findOutermostTableBoundary(projection.doc, paragraph.start - 1);
  if (table === null)
    return anchor;
  const after = anchor.at.type === "after";
  const neighbour = paragraphBeside(projection.doc.resolve(table[anchor.at.type]), anchor.at.type, projection);
  return neighbour === undefined ? anchor : {
    type: "paragraph",
    at: { type: after ? "before" : "after", blockId: neighbour.blockId }
  };
};
var gapAnchorBeforeFollower = ({
  anchor,
  projection,
  removed
}) => {
  if (anchor.type !== "paragraph" || anchor.at.type !== "after")
    return anchor;
  const paragraph = projection.paragraph(anchor.at.blockId);
  if (paragraph === undefined)
    return panic("An insertion lost its anchor.");
  const position = positionAfter(paragraph, projection.doc);
  const next = projection.doc.resolve(position).nodeAfter;
  if (next?.type.name === "table" && isDeletedPPrMark(paragraph.node.attrs["pPrMark"])) {
    const blockId = tableBlockAddress(projection, {
      table: next,
      tableStart: position + 1
    });
    return blockId === undefined ? anchor : { type: "table", at: { type: "before", blockId } };
  }
  if (next?.type.name !== "paragraph")
    return anchor;
  const follower = projection.paragraphStartingAt(position) ?? panic("An insertion lost its following paragraph.");
  return removed(follower.blockId) ? anchor : { type: "paragraph", at: { type: "before", blockId: follower.blockId } };
};
var canonicalInsertionGap = ({
  landedEarlier,
  operation,
  intents,
  projection
}) => {
  const intent = intents.at(0);
  let anchor;
  if (intent?.type === "insertParagraphs") {
    switch (intent.at.type) {
      case "before":
      case "after":
        anchor = { type: "paragraph", at: intent.at };
        break;
      case "beforeTable":
      case "afterTable":
        anchor = {
          type: "table",
          at: {
            type: intent.at.type === "beforeTable" ? "before" : "after",
            blockId: intent.at.blockId
          }
        };
        break;
      case "containerStart":
        anchor = {
          type: "containerStart",
          at: { type: "after", blockId: intent.at.blockId }
        };
        break;
      default: {
        const unreachable = intent.at;
        return unreachable;
      }
    }
  } else if (intent?.type === "tableBlock" && intent.operation.type === DOCUMENT_OP_TYPES.INSERT_TABLE) {
    const { anchor: type, side, blockId } = intent.operation;
    if (type === "containerStart")
      anchor = { type, at: { type: "after", blockId } };
    else if (type === undefined || side === undefined)
      return panic("A table insertion needs an anchor and side.");
    else
      anchor = { type, at: { type: side, blockId } };
  } else
    return;
  const paragraph = projection.paragraph(anchor.at.blockId);
  if (paragraph === undefined)
    panic("A resolved insertion lost its source anchor.");
  const outer = anchor.type === "table" ? findOutermostTableBoundary(projection.doc, paragraph.start - 1) : null;
  if (anchor.type === "table" && outer === null)
    panic("A resolved table insertion lost its source table.");
  let boundary;
  if (anchor.type === "containerStart")
    boundary = projection.doc.resolve(paragraph.start - 1).start();
  else
    boundary = outer?.[anchor.at.type] ?? (anchor.at.type === "after" ? positionAfter(paragraph, projection.doc) : paragraph.start - 1);
  if (!placesBlock(operation))
    return;
  const source = projection.paragraph(operation.blockId);
  if (source === undefined)
    panic("An insertion lost its source block.");
  const sourceTable = staysInAnchorCell({
    operation,
    doc: projection.doc,
    anchor: source
  }) ? null : findOutermostTableBoundary(projection.doc, source.start - 1);
  const blockSide = operation.type === "insertBeforeBlock" ? "before" : "after";
  const gapOf = (at, side) => {
    if (side === "before")
      return {
        gap: gapStartAsTheBatchRuns(projection.doc, at, landedEarlier),
        landing: at
      };
    const physical = insertionGap(projection.doc, at, side);
    const accepted = gapStartAsTheBatchRuns(projection.doc, physical, undefined);
    if (accepted === physical)
      return { gap: physical, landing: physical };
    const asTheBatchRuns = gapStartAsTheBatchRuns(projection.doc, physical, landedEarlier);
    if (asTheBatchRuns > accepted)
      return { gap: asTheBatchRuns, landing: physical };
    return { gap: physical, joinsGap: accepted, landing: physical };
  };
  const requestedSide = isBlockInsertion(operation) ? blockSide : operation.position ?? "after";
  const requestedGap = gapOf(sourceTable === null ? boundary : sourceTable[requestedSide], sourceTable === null ? anchor.at.type : requestedSide);
  return {
    anchor,
    boundary,
    ...requestedGap
  };
};
var placeInsertionIntents = ({
  intents,
  anchor,
  placement
}) => intents.map((intent) => {
  if (intent.type === "insertParagraphs") {
    switch (anchor.type) {
      case "paragraph":
        return { ...intent, at: anchor.at };
      case "table":
        return {
          ...intent,
          at: {
            type: anchor.at.type === "before" ? "beforeTable" : "afterTable",
            blockId: anchor.at.blockId
          }
        };
      case "containerStart":
        return {
          ...intent,
          at: { type: "containerStart", blockId: anchor.at.blockId }
        };
      default: {
        const unreachable = anchor;
        return unreachable;
      }
    }
  }
  if (intent.type !== "tableBlock" || intent.operation.type !== DOCUMENT_OP_TYPES.INSERT_TABLE)
    return intent;
  const { operation } = intent;
  if (anchor.type === "containerStart")
    return {
      type: "tableBlock",
      operation: {
        type: operation.type,
        story: operation.story,
        table: operation.table,
        blockId: anchor.at.blockId,
        anchor: "containerStart"
      }
    };
  if (anchor.type === "table")
    return {
      type: "tableBlock",
      operation: {
        type: operation.type,
        story: operation.story,
        table: operation.table,
        blockId: anchor.at.blockId,
        anchor: "table",
        side: anchor.at.type
      }
    };
  return {
    type: "tableBlock",
    operation: {
      type: operation.type,
      story: operation.story,
      table: operation.table,
      blockId: anchor.at.blockId,
      anchor: "paragraph",
      side: anchor.at.type,
      ...operation.anchor === "paragraph" && operation.separated !== undefined ? { separated: operation.separated } : {},
      paragraphAfter: placement === "first" && operation.anchor === "paragraph" ? operation.paragraphAfter ?? "empty" : "none"
    }
  };
});
var droppedInsertionCarrier = ({
  admitted,
  replayed,
  ops
}) => {
  const before = admitted.at(0), after = replayed.at(0);
  if (before?.type !== "tableBlock" || before.operation.type !== DOCUMENT_OP_TYPES.INSERT_TABLE || before.operation.anchor !== "paragraph" || before.operation.paragraphAfter === "none" || after?.type !== "tableBlock" || after.operation.type !== DOCUMENT_OP_TYPES.INSERT_TABLE || after.operation.anchor !== "paragraph" || after.operation.paragraphAfter !== "none")
    return;
  const insertion = ops.find((op) => op.type === DOCUMENT_OP_TYPES.INSERT_BLOCKS);
  const carrier = insertion?.blocks.at(-1);
  if (carrier?.type !== "paragraph" || carrier.paraId === undefined)
    panic("A compiled table lost its trailing carrier.");
  return carrier.paraId;
};
var isPlainInsertion = ({
  type,
  operation,
  intents
}) => {
  const intent = intents.at(0);
  return type === "plain" && (operation.type === "insertBeforeBlock" || operation.type === "insertAfterBlock") && operation.moveId === undefined && intents.length === 1 && intent?.type === "insertParagraphs" && intent.story === OP_STORIES.MAIN && (intent.at.type === "before" || intent.at.type === "after") && intent.move === undefined && intent.newList === undefined && intent.paragraphs.length === 1 && intent.paragraphs.every((paragraph) => paragraph.sectionProperties === undefined && paragraph.content.every((node) => node.type === "run" && node.content.every(({ type: leaf }) => leaf === "text")));
};
var insertionMemberIdLease = ({
  lease,
  siblings
}) => {
  const blocks = [];
  for (const block of lease.blocks) {
    const excluded = siblings.flatMap((ids) => ids.filter(({ kind, id }) => kind === block.kind && id >= block.start && id < block.end).map(({ id }) => id)).toSorted((left, right) => left - right);
    let start = block.start;
    for (const id of excluded) {
      if (start < id)
        blocks.push({ kind: block.kind, start, end: id });
      start = id + 1;
    }
    if (start < block.end)
      blocks.push({ kind: block.kind, start, end: block.end });
  }
  return { blocks };
};
var LINE_BREAK_PATTERN = /\r\n|\r|\n/u;
var resolveTableInsertion = ({
  operation,
  listStart,
  paragraph,
  projection,
  story,
  noteReferences,
  refusal,
  skipAlike,
  template,
  landedEarlier,
  blocksLandedEarlier
}) => {
  const side = operation.position ?? "after";
  const { schema } = projection.doc.type;
  let node;
  if (operation.type === "insertTable")
    node = (template === undefined ? null : tableFromTemplate({ schema, template })) ?? buildTableNode({ schema, rows: operation.rows });
  else {
    if (operation.parties.length === 0)
      return skipAlike("emptyOperation", "A signature table needs a party.");
    if (operation.comment !== undefined)
      return skipAlike("unsupportedBlock", "A signature table takes no comment.");
    node = buildSignatureTableNode({ schema, parties: operation.parties });
  }
  if (node === null)
    return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
  const attrs = expectTableAttrs(node);
  const formatting = tableAttrsToFormatting(attrs);
  const table = {
    type: "table",
    ...formatting === undefined ? {} : { formatting },
    ...attrs.columnWidths === undefined ? {} : { columnWidths: [...attrs.columnWidths] },
    rows: standaloneTableRowsFromProseMirror(node)
  };
  const inserted = ({
    place,
    side: placeSide,
    paragraphAfter
  }) => {
    const position = placeSide === "after" ? place.start + place.node.content.size : place.start;
    const intent = {
      type: "tableBlock",
      operation: {
        type: DOCUMENT_OP_TYPES.INSERT_TABLE,
        story,
        blockId: place.blockId,
        table,
        anchor: "paragraph",
        side: placeSide,
        paragraphAfter
      }
    };
    return Result.ok({
      type: "plain",
      operation,
      intents: [intent],
      normalizations: [],
      from: position,
      to: position
    });
  };
  const besideTable = (blockId, position) => Result.ok({
    type: "plain",
    operation,
    intents: [
      {
        type: "tableBlock",
        operation: {
          type: DOCUMENT_OP_TYPES.INSERT_TABLE,
          story,
          blockId,
          table,
          anchor: "table",
          side
        }
      }
    ],
    normalizations: [],
    from: position,
    to: position
  });
  if (listStart !== undefined)
    return Result.ok({
      type: "plain",
      operation,
      intents: [
        {
          type: "tableBlock",
          operation: {
            type: DOCUMENT_OP_TYPES.INSERT_TABLE,
            story,
            blockId: listStart.blockId,
            table,
            anchor: "containerStart"
          }
        }
      ],
      normalizations: [],
      from: listStart.position,
      to: listStart.position
    });
  const stopsPendingJoin = (paragraphPos) => joinStopsAtTableAfter({
    insertedBlock: "table",
    joinBeforeTable: "runsIntoFirstCell",
    doc: projection.doc,
    paragraphPos,
    noteReferences
  });
  const pendingJoinRefusal = () => refusal(PENDING_JOIN_INSERTION_REFUSAL.reason, PENDING_JOIN_INSERTION_REFUSAL.message);
  const followsDeletedBreak = (position) => {
    let before = blockWithItsTextBoxesBefore(projection.doc.resolve(position));
    while (before?.node.type.name === "paragraph" && isDeletedPPrMark(before.node.attrs["pPrMark"])) {
      if (!paragraphGoes(before.node, "accept"))
        return true;
      before = blockWithItsTextBoxesBefore(projection.doc.resolve(before.position));
    }
    return false;
  };
  const pendingBreakRefusal = () => refusal(PENDING_BREAK_TABLE_REFUSAL.reason, PENDING_BREAK_TABLE_REFUSAL.message);
  const outer = findOutermostTableBoundary(projection.doc, paragraph.start - 1);
  if (outer !== null) {
    if (stopsPendingJoin(outer[side]))
      return pendingJoinRefusal();
    if (side === "before") {
      const start = gapStartAsTheBatchRuns(projection.doc, outer.before, blocksLandedEarlier);
      if (start < outer.before) {
        if (stopsPendingJoin(start))
          return pendingJoinRefusal();
        if (followsDeletedBreak(start))
          return pendingBreakRefusal();
        const first = projection.doc.nodeAt(start);
        if (first?.type.name === "table") {
          const address = tableBlockAddress(projection, {
            table: first,
            tableStart: start + 1
          });
          if (address !== undefined)
            return besideTable(address, start);
        }
        const startParagraph = first?.type.name === "paragraph" ? projection.paragraphStartingAt(start) : undefined;
        if (startParagraph !== undefined)
          return inserted({
            place: startParagraph,
            side: "before",
            paragraphAfter: "none"
          });
      }
    }
    const outerTable = projection.doc.nodeAt(outer.before);
    const blockId = outerTable === null ? undefined : tableBlockAddress(projection, {
      table: outerTable,
      tableStart: outer.before + 1
    });
    if (blockId === undefined)
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    return besideTable(blockId, outer[side]);
  }
  const { place } = besidePendingJoin({
    side,
    paragraph,
    projection,
    noteReferences,
    landedEarlier
  });
  const afterEarlier = side === "after" && landedEarlier.has(positionAfter(place, projection.doc));
  const $place = projection.doc.resolve(place.start - 1);
  const neighbour = side === "after" ? projection.doc.resolve(positionAfter(place, projection.doc)).nodeAfter : $place.nodeBefore;
  const gap = side === "after" ? place.start - 1 + place.node.nodeSize : place.start - 1;
  if (!afterEarlier && stopsPendingJoin(gap))
    return pendingJoinRefusal();
  if (side === "after" && !afterEarlier && followsDeletedBreak(gap))
    return pendingBreakRefusal();
  if (side === "before" && !landedEarlier.has(gap) && followsDeletedBreak(gap))
    return pendingBreakRefusal();
  if (side === "before") {
    const start = gapStartAsTheBatchRuns(projection.doc, gap, blocksLandedEarlier);
    const pending = start < gap ? projection.doc.nodeAt(start) : null;
    if (pending?.type.name === "table") {
      const address = tableBlockAddress(projection, {
        table: pending,
        tableStart: start + 1
      });
      if (address !== undefined) {
        if (stopsPendingJoin(start))
          return pendingJoinRefusal();
        if (followsDeletedBreak(start))
          return pendingBreakRefusal();
        return besideTable(address, start);
      }
    }
  }
  return inserted({
    place,
    side,
    paragraphAfter: side === "after" && neighbour === null ? "empty" : "none"
  });
};
var keptTableAddress = ({
  projection,
  scope,
  scopePosition,
  deleted,
  skipsCell = () => false
}) => {
  const cells = [];
  const collectCells = (row, rowPosition) => row.forEach((cell, offset) => cells.push({ cell, position: rowPosition + 1 + offset }));
  switch (scope.type.spec["tableRole"]) {
    case "cell":
      cells.push({ cell: scope, position: scopePosition });
      break;
    case "row":
      collectCells(scope, scopePosition);
      break;
    default:
      scope.forEach((row, offset) => {
        if (row.type.spec["tableRole"] === "row")
          collectCells(row, scopePosition + 1 + offset);
      });
  }
  const starts = [];
  for (const { cell, position } of cells) {
    if (skipsCell(position))
      continue;
    cell.forEach((child, childOffset) => {
      if (child.type.name === "paragraph")
        starts.push(position + 1 + childOffset + 1);
    });
  }
  for (const start of starts) {
    const addressed = projection.addressAt(start);
    if (addressed.isOk() && !deleted.has(addressed.value.blockId))
      return addressed.value.blockId;
  }
  return;
};
var tableIntentsAsItRuns = ({
  document,
  story,
  projection,
  plan: { address },
  intents
}) => {
  if (address.type !== "column" && address.type !== "cell")
    return intents;
  const stands = (blockId) => locateParagraphThroughTextBoxes(document, story, blockId) !== undefined;
  return intents.map((intent) => {
    if (intent.type !== "table" && (intent.type !== "tableBlock" || intent.operation.type !== DOCUMENT_OP_TYPES.DELETE_TABLE))
      return intent;
    if (stands(intent.operation.blockId))
      return intent;
    const table = projection.doc.nodeAt(address.tablePosition);
    if (table === null)
      return intent;
    const map = TableMap.get(table);
    const standing = (skipsCell) => keptTableAddress({
      projection,
      scope: table,
      scopePosition: address.tablePosition,
      deleted: { has: (blockId) => !stands(blockId) },
      ...skipsCell === undefined ? {} : { skipsCell }
    });
    if (intent.type === "tableBlock") {
      const blockId = standing();
      return blockId === undefined ? intent : { ...intent, operation: { ...intent.operation, blockId } };
    }
    const { operation } = intent;
    const blockId = operation.type === DOCUMENT_OP_TYPES.DELETE_COLUMN && address.type === "column" ? standing((cellPosition) => {
      const rect = map.findCell(cellPosition - address.tablePosition - 1);
      return rect.left <= address.columnIndex && address.columnIndex < rect.right;
    }) ?? standing() : standing();
    return blockId === undefined ? intent : { ...intent, operation: { ...operation, blockId } };
  });
};
var tableBlockAddress = (projection, row, deleted = new Set) => {
  const at = tableAnchor({
    map: TableMap.get(row.table),
    table: row.table,
    tableStart: row.tableStart,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0
  });
  const addressed = at === undefined ? undefined : projection.addressAt(at);
  if (addressed === undefined || addressed.isErr())
    return;
  return deleted.has(addressed.value.blockId) ? keptTableAddress({
    projection,
    scope: row.table,
    scopePosition: row.tableStart - 1,
    deleted
  }) ?? addressed.value.blockId : addressed.value.blockId;
};
var cellParagraphs = (text) => splitCellParagraphTexts(text).map((line) => ({
  type: "paragraph",
  content: line === "" ? [] : [{ type: "run", content: inlineText(line) }]
}));
var cellsIn = (map, rectangle) => {
  const cells = [];
  for (let row = rectangle.top;row < rectangle.bottom; row += 1)
    for (let column = rectangle.left;column < rectangle.right; column += 1) {
      const offset = map.map[row * map.width + column];
      if (offset !== undefined)
        cells.push(offset);
    }
  return cells;
};
var holdsOmittedSlot = (table, map, rectangle) => {
  for (let row = rectangle.top;row < rectangle.bottom; row += 1)
    for (let column = rectangle.left;column < rectangle.right; column += 1) {
      const offset = map.map[row * map.width + column];
      const cell = offset === undefined ? null : table.nodeAt(offset);
      if (cell === null || cell.attrs["_omittedGridSlot"] != null)
        return true;
    }
  return false;
};
var isTableStructureOperation = (operation) => operation.type === "deleteTable" || operation.type === "insertTableRow" || operation.type === "deleteTableRow" || operation.type === "insertTableColumn" || operation.type === "deleteTableColumn" || operation.type === "mergeTableCells" || operation.type === "splitTableCell";
var resolveTableStructure = ({
  operation,
  paragraph,
  projection,
  story,
  refusal,
  paragraphOf,
  notInTable,
  skipAlike,
  deleted,
  template,
  styles
}) => {
  const { doc } = projection;
  const blockFrom = paragraph.start - 1;
  const row = findEnclosingTableRow(doc, blockFrom);
  if (row === null)
    return notInTable();
  const scopeOf = (scope) => {
    switch (scope) {
      case "table":
        return { scope: row.table, scopePosition: row.tablePosition };
      case "row":
        return {
          scope: row.table.child(row.rowIndex),
          scopePosition: row.rowPosition
        };
      case "cell": {
        const cell = findEnclosingTableCell(doc, blockFrom);
        const node = cell === null ? null : doc.nodeAt(cell.cellPosition);
        return cell === null || node === null ? undefined : { scope: node, scopePosition: cell.cellPosition };
      }
      default: {
        const unreachable = scope;
        return unreachable;
      }
    }
  };
  const keptAddress = (scope) => {
    if (!deleted.has(paragraph.blockId))
      return paragraph.blockId;
    const within = scopeOf(scope);
    return (within && keptTableAddress({ projection, ...within, deleted })) ?? paragraph.blockId;
  };
  const resolved = (intent, from, to) => Result.ok({
    type: "plain",
    operation,
    intents: [intent],
    normalizations: [],
    from,
    to
  });
  switch (operation.type) {
    case "deleteTable":
      return resolved({
        type: "tableBlock",
        operation: {
          type: DOCUMENT_OP_TYPES.DELETE_TABLE,
          story,
          blockId: keptAddress("table")
        }
      }, row.tablePosition, row.tablePosition + row.table.nodeSize);
    case "deleteTableRow":
      return resolved({
        type: "tableRow",
        operation: {
          type: DOCUMENT_OP_TYPES.DELETE_ROW,
          story,
          blockId: keptAddress("row")
        }
      }, row.rowPosition, row.rowPosition + row.table.child(row.rowIndex).nodeSize);
    case "deleteTableColumn": {
      const cell = findEnclosingTableCell(doc, blockFrom);
      if (cell === null)
        return notInTable();
      const map = TableMap.get(row.table);
      const table = {
        from: row.tablePosition,
        to: row.tablePosition + row.table.nodeSize
      };
      if (map.width === 1)
        return resolved({
          type: "tableBlock",
          operation: {
            type: DOCUMENT_OP_TYPES.DELETE_TABLE,
            story,
            blockId: keptAddress("table")
          }
        }, table.from, table.to);
      const column = {
        left: cell.leftColumnIndex,
        right: cell.leftColumnIndex + 1
      };
      const at = tableAnchor({
        map,
        table: row.table,
        tableStart: row.tableStart,
        ...column,
        top: 0,
        bottom: 0
      }, column);
      const addressed = at === undefined ? undefined : projection.addressAt(at);
      if (addressed === undefined || addressed.isErr())
        return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
      const address = addressed.value;
      const blockId = deleted.has(address.blockId) ? keptTableAddress({
        projection,
        scope: row.table,
        scopePosition: row.tablePosition,
        deleted,
        skipsCell: (cellPosition) => {
          const rect = map.findCell(cellPosition - row.tableStart);
          return rect.left >= column.left && rect.right <= column.right;
        }
      }) ?? address.blockId : address.blockId;
      return resolved({
        type: "table",
        operation: {
          type: DOCUMENT_OP_TYPES.DELETE_COLUMN,
          story,
          blockId,
          column: cell.leftColumnIndex
        }
      }, table.from, table.to);
    }
    case "insertTableColumn": {
      const insertion = findTableColumnInsertion({
        doc,
        blockFrom,
        position: operation.position ?? "after"
      });
      if (insertion === null)
        return notInTable();
      const columnCount = operation.columnCount ?? 1;
      const overflow = describeUnplacedCellTexts({
        cellTexts: operation.cellTexts,
        capacity: getInsertedPhysicalColumnRows(TableMap.get(row.table), row.table, insertion.columnIndex).length * columnCount,
        target: "column"
      });
      if (overflow !== null)
        return refusal("payloadDoesNotFit", overflow);
      const blockId = tableBlockAddress(projection, row, deleted);
      if (blockId === undefined)
        return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
      const intent = {
        type: "table",
        operation: {
          type: DOCUMENT_OP_TYPES.INSERT_COLUMN,
          story,
          blockId,
          column: insertion.columnIndex,
          width: insertedColumnWidth(row.table, insertion.columnIndex) ?? 1,
          ...columnCount === 1 ? {} : { count: columnCount }
        },
        ...operation.cellTexts === undefined ? {} : { cellContent: operation.cellTexts.map(cellParagraphs) }
      };
      return resolved(intent, row.tablePosition, row.tablePosition + row.table.nodeSize);
    }
    case "mergeTableCells": {
      const start = findEnclosingTableCell(doc, blockFrom);
      if (start === null)
        return notInTable();
      const map = TableMap.get(row.table);
      let rectangle;
      if (operation.rowCount === undefined) {
        const end = paragraphOf(operation.endBlockId);
        if (end === undefined)
          return refusal("missingBlock");
        const corner = findEnclosingTableCell(doc, end.start - 1);
        if (corner === null || corner.tablePosition !== start.tablePosition)
          return skipAlike("unsupportedBlock", "The merge's corners are not in one table.");
        rectangle = {
          left: Math.min(start.leftColumnIndex, corner.leftColumnIndex),
          top: Math.min(start.topRowIndex, corner.topRowIndex),
          right: Math.max(start.rightColumnIndex, corner.rightColumnIndex),
          bottom: Math.max(start.bottomRowIndex, corner.bottomRowIndex)
        };
      } else {
        rectangle = {
          left: start.leftColumnIndex,
          top: start.topRowIndex,
          right: start.rightColumnIndex,
          bottom: start.topRowIndex + operation.rowCount
        };
        if (rectangle.right - rectangle.left !== 1 || rectangle.bottom > map.height || operation.rowCount < 2)
          return skipAlike("unsupportedBlock", "A downward merge needs one column and existing rows.");
      }
      if (rectangle.right - rectangle.left === 1 && rectangle.bottom - rectangle.top === 1)
        return skipAlike("noopOperation", "A merge of one cell changes nothing.");
      if (tableRectangleCutsMergedCell(map, rectangle) || holdsOmittedSlot(row.table, map, rectangle))
        return skipAlike("unsupportedBlock", "The merge would cut a merged or omitted cell.");
      if (new Set(cellsIn(map, rectangle)).size < 2)
        return skipAlike("unsupportedBlock", "The merge covers a single merged cell.");
      const blockId = tableBlockAddress(projection, row, deleted);
      if (blockId === undefined)
        return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
      return resolved({
        type: "table",
        operation: {
          type: DOCUMENT_OP_TYPES.MERGE_CELLS,
          story,
          blockId,
          ...rectangle
        }
      }, row.tablePosition, row.tablePosition + row.table.nodeSize);
    }
    case "splitTableCell": {
      const cell = findEnclosingTableCell(doc, blockFrom);
      if (cell === null)
        return notInTable();
      if (cell.rightColumnIndex - cell.leftColumnIndex === 1 && cell.bottomRowIndex - cell.topRowIndex === 1)
        return skipAlike("noopOperation", "A one-row, one-column cell has nothing to split.");
      return resolved({
        type: "table",
        operation: {
          type: DOCUMENT_OP_TYPES.SPLIT_CELL,
          story,
          blockId: keptAddress("cell")
        }
      }, row.tablePosition, row.tablePosition + row.table.nodeSize);
    }
    case "insertTableRow": {
      const side = operation.position ?? "after";
      const insertion = findTableRowInsertion({
        doc,
        blockFrom,
        position: side
      });
      if (insertion === null)
        return notInTable();
      const overflow = describeUnplacedCellTexts({
        cellTexts: operation.cellTexts,
        capacity: insertion.cells.length,
        target: "row"
      });
      if (overflow !== null)
        return refusal("payloadDoesNotFit", overflow);
      const built = applyTableRowInsertion({
        tr: EditorState.create({ doc }).tr,
        insertion,
        cellTexts: operation.cellTexts,
        revision: null,
        ...template === undefined ? {} : { template }
      });
      if (built.type !== "applied")
        return refusal("unsupportedBlock", undefined, INTERNAL);
      const table = built.transaction.doc.nodeAt(built.transaction.mapping.map(row.tablePosition, -1));
      if (table === null || table.type.name !== "table")
        return refusal("unsupportedBlock", undefined, INTERNAL);
      const index = side === "before" ? row.rowIndex : row.rowIndex + 1;
      const inserted = standaloneTableRowsFromProseMirror(table, styles())[index];
      if (inserted === undefined)
        return refusal("unsupportedBlock", undefined, INTERNAL);
      const {
        structuralChange: _structuralChange,
        propertyChanges: _propertyChanges,
        ...plain
      } = inserted;
      return resolved({
        type: "tableRow",
        operation: {
          type: DOCUMENT_OP_TYPES.INSERT_ROW,
          story,
          blockId: keptAddress("row"),
          at: index,
          row: plain
        }
      }, insertion.rowPosition, insertion.rowPosition);
    }
    default: {
      const unreachable = operation;
      return unreachable;
    }
  }
};
var CANONICAL_SUGGESTED_OPERATION_TYPES = new Set([
  ...SUGGESTED_SUPPORTED_OPERATION_TYPES,
  "splitBlock",
  "mergeBlockWithNext",
  "commentOnRange",
  "commentOnBlock"
]);
var ANNOTATING_OPERATION_TYPES = new Set([
  "formatRange",
  "commentOnRange",
  "commentOnBlock"
]);
var withoutMove = (operation) => {
  if (operation.type !== "deleteBlock" && operation.type !== "insertAfterBlock" && operation.type !== "insertBeforeBlock")
    return operation;
  const { moveId: _moveId, ...plain } = operation;
  return plain;
};
var blockMoveId = (operation) => operation.type === "deleteBlock" || operation.type === "insertAfterBlock" || operation.type === "insertBeforeBlock" ? operation.moveId : undefined;
var inType = (type, run) => type === undefined ? run : { ...run, formatting: { ...type, ...run.formatting } };
var emphasisRuns = (line, type) => parseInlineEmphasisRuns(line).flatMap(({ text, bold, italic }) => {
  const content = inlineText(text);
  if (content.length === 0)
    return [];
  return [
    inType(type, {
      type: "run",
      content,
      ...bold || italic ? {
        formatting: {
          ...bold ? { bold } : {},
          ...italic ? { italic } : {}
        }
      } : {}
    })
  ];
});
var emphasizedSpans = (emphasis) => {
  const spans = [];
  let offset = 0;
  for (const { text, bold, italic } of emphasis ?? []) {
    const end = offset + text.length;
    if (end > offset && (bold || italic))
      spans.push({
        start: offset,
        end,
        patch: {
          ...bold ? { bold: true } : {},
          ...italic ? { italic: true } : {}
        }
      });
    offset = end;
  }
  return spans;
};
var rewriteWhole = (source, target) => [
  { start: 0, end: source.length, text: target }
];
var NUMBERING_REVIEW_RECORDS = new Set([
  "numberingChangeXml",
  "numberingInsertionXml"
]);
var droppedParagraphFormatting = (formatting) => {
  const patch = {};
  for (const key of Object.keys(formatting ?? {}))
    if (!NUMBERING_REVIEW_RECORDS.has(key))
      patch[key] = null;
  return patch;
};
var inlineText = (line) => line.split(/(\t|\r\n|\r|\n)/u).flatMap((part) => {
  if (part === "\t")
    return [{ type: "tab" }];
  if (LINE_BREAK_PATTERN.test(part))
    return [{ type: "break" }];
  return part === "" ? [] : [{ type: "text", text: part }];
});
var PROPERTY_FOLDING_INTENTS = new Set([
  "joinParagraphs",
  "splitParagraph",
  "formatParagraph",
  "setList",
  "deleteParagraphs"
]);
var propertyChangesById = (document, story) => new Map(paragraphsThroughTextBoxes(document, story).flatMap(({ paragraph }) => paragraph.propertyChanges?.map((change) => [change.info.id, change]) ?? []));
var REVISION_ID_WRAP_HEADROOM = 1 << 16;
var wrappedRevisionLease = (taken) => {
  const blocks = Object.values(ID_LEASE_KINDS).filter((kind) => kind !== ID_LEASE_KINDS.REVISION).map((kind) => ({ kind, start: 1, end: ID_KIND_LIMITS[kind] }));
  let start = 1;
  for (const id of [...taken].toSorted((left, right) => left - right)) {
    if (id < start)
      continue;
    if (id > start)
      blocks.push({ kind: ID_LEASE_KINDS.REVISION, start, end: id });
    start = id + 1;
  }
  const end = ID_KIND_LIMITS[ID_LEASE_KINDS.REVISION];
  if (start < end)
    blocks.push({ kind: ID_LEASE_KINDS.REVISION, start, end });
  return { blocks };
};
var allocatorLeaseForParagraphs = (paragraphLease) => paragraphLease === undefined ? undefined : {
  blocks: [
    ...paragraphLease.blocks,
    {
      kind: ID_LEASE_KINDS.REVISION,
      start: 1,
      end: ID_KIND_LIMITS.revision
    },
    {
      kind: ID_LEASE_KINDS.CONTROL,
      start: 1,
      end: ID_KIND_LIMITS.control
    }
  ]
};
var primaryRevisionId = ({
  operation,
  intents,
  document,
  revisionIds
}) => {
  const join = operation.type === "mergeBlockWithNext" ? intents.find((intent) => intent.type === "joinParagraphs") : undefined;
  const mark = join === undefined ? undefined : locateParagraphThroughTextBoxes(document, join.story, join.blockId)?.paragraph.pPrMark;
  const deletion = mark?.kind === "del" ? mark.info.id : mark?.deletion?.info.id;
  return deletion !== undefined && revisionIds.includes(deletion) ? deletion : revisionIds.at(0);
};
var compilePublicIntents = ({
  document,
  intents,
  mode,
  author,
  date,
  suggestionId,
  nextRevisionId,
  allocate,
  reservedBlockIds,
  idLease,
  paragraphAllocationLease,
  allocations: admittedAllocations,
  verifyOperation,
  story
}) => {
  const ops = [];
  const recorded = [];
  let verifiedOperation;
  const absorbed = [];
  const source = document;
  const standing = mode === "direct" || !intents.some((intent) => PROPERTY_FOLDING_INTENTS.has(intent.type)) ? [] : [...propertyChangesById(source, story)].flatMap(([id, change]) => change.resolvesWith !== undefined && change.info.author === author && change.info.date === date && change.info.suggestionId === suggestionId ? [[id, JSON.stringify(change)]] : []);
  const joinedInto = new Map;
  const allocated = new Map;
  const allocations = [];
  for (const [intentIndex, sourceIntent] of intents.entries()) {
    const paragraphLease = sourceIntent.type === "insertParagraphs" ? paragraphAllocationLease : undefined;
    const ids = admittedAllocations === undefined ? allocate(document, sourceIntent, idLease ?? allocatorLeaseForParagraphs(paragraphLease)) : admittedAllocations.at(intentIndex);
    if (ids === undefined)
      panic("An admitted intent lost its allocation.");
    allocations.push(ids);
    const compilerLease = idLease ?? paragraphLease;
    const leased = compilerLease === undefined ? {} : { idLease: compilerLease };
    let intent = sourceIntent;
    if (sourceIntent.type === "splitParagraph") {
      allocated.set(sourceIntent.newBlockId, ids.newBlockId);
      intent = {
        type: "splitParagraph",
        at: sourceIntent.at,
        ...sourceIntent.to === undefined ? {} : { to: sourceIntent.to },
        ...sourceIntent.newHalf === undefined ? {} : { newHalf: sourceIntent.newHalf },
        newBlockId: ids.newBlockId
      };
    } else if (sourceIntent.type === "formatParagraph") {
      const blockId = allocated.get(sourceIntent.at.blockId);
      if (blockId !== undefined)
        intent = { ...sourceIntent, at: { ...sourceIntent.at, blockId } };
    }
    const firstRevisionId = nextRevisionId;
    const revisionIds = idLease === undefined ? ids.newIds.revision.map((_, index) => firstRevisionId + index + 1) : ids.newIds.revision;
    const compiled = compileEditorIntent(document, {
      intent,
      ...intent.type === "replaceText" && intent.formattingSources !== undefined ? { replacementFormattingDocument: source } : {},
      typedFormatting: TYPED_TEXT_FORMATTING.BODY_TEXT,
      mode: mode === "direct" ? {
        type: "editing",
        newIds: ids.newIds,
        reservedBlockIds,
        ...leased
      } : {
        type: "suggesting",
        reservedBlockIds,
        ...leased,
        revision: {
          id: idLease === undefined ? firstRevisionId : ids.revisionId,
          author,
          date,
          ...suggestionId === undefined ? {} : { suggestionId }
        },
        newIds: { control: ids.newIds.control, revision: revisionIds }
      }
    });
    if (compiled.isErr())
      return Result.err(compiled.error);
    const [only] = compiled.value.ops;
    const verified = verifyOperation !== undefined && intents.length === 1 && compiled.value.ops.length === 1 && (sourceIntent.type === "insertParagraphs" && only?.type === DOCUMENT_OP_TYPES.INSERT_BLOCKS || sourceIntent.type === "replaceText" && (only?.type === DOCUMENT_OP_TYPES.INSERT_CONTENT || only?.type === DOCUMENT_OP_TYPES.INSERT_TEXT)) ? verifyOperation(document, only) : undefined;
    let applied;
    if (verified === undefined) {
      const unverified = applyDocumentOps(document, compiled.value.ops);
      if (unverified.isErr())
        return Result.err(unverified.error);
      absorbed.push(...unverified.value.touched.absorbed ?? []);
      applied = unverified.value;
    } else {
      if (verified.isErr())
        return Result.err(verified.error);
      verifiedOperation = verified.value;
      applied = verified.value;
    }
    if (applied.document === document)
      continue;
    let after = readModel(applied.document);
    const noteDeletion = mode === "direct" || noteReferenceEditsAllowed() ? undefined : noteDeletionOps({
      before: document,
      after,
      stamp: {
        id: idLease === undefined ? firstRevisionId : ids.revisionId,
        author,
        date,
        ...suggestionId === undefined ? {} : { suggestionId }
      },
      revisionIds
    });
    if (noteDeletion?.isErr() === true)
      return Result.err(noteDeletion.error);
    const notes = noteDeletion?.unwrap();
    const appliedRevisions = [...applied.revisions];
    if (notes !== undefined && notes.ops.length > 0) {
      const noted = applyDocumentOps(after, notes.ops);
      if (noted.isErr())
        return Result.err(noted.error);
      verifiedOperation = undefined;
      after = noted.value.document;
      appliedRevisions.push(...notes.revisions);
    }
    document = after;
    const now = standing.length === 0 ? undefined : propertyChangesById(after, story);
    if (now !== undefined && standing.some(([id, change]) => JSON.stringify(now.get(id)) !== change))
      return Result.err(new DocumentOpRefusal({
        reason: DOCUMENT_OP_REFUSAL_REASONS.PENDING_PARAGRAPH_PROPERTY_CHANGE,
        message: "Resolve the pending join before changing paragraph properties.",
        opType: undefined
      }));
    ops.push(...compiled.value.ops, ...notes?.ops ?? []);
    recorded.push({ revisions: appliedRevisions, folded: applied.folded });
    for (const id of appliedRevisions)
      nextRevisionId = Math.max(nextRevisionId, id + 1);
    if (idLease === undefined && mode !== "direct") {
      for (const id of revisionIds)
        if (id >= nextRevisionId && packageHoldsRevisionId(document.package, id))
          nextRevisionId = id + 1;
    }
    if (mode === "direct")
      continue;
    if (sourceIntent.type === "joinParagraphs")
      joinedInto.set(idKey(sourceIntent.nextBlockId), sourceIntent.blockId);
    if (intent.type !== "formatParagraph")
      continue;
    const joined = joinedInto.get(idKey(intent.at.blockId));
    if (joined === undefined)
      continue;
    const properties = compiled.value.ops.find((op) => op.type === DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS);
    if (properties === undefined)
      continue;
    const link = joinPropertyChangeLink({
      before: source,
      after: document,
      story: intent.at.story,
      blockId: joined,
      propertiesBlockId: properties.blockId
    });
    if (link === undefined)
      continue;
    const linked = applyDocumentOps(document, [link]);
    if (linked.isErr())
      return Result.err(linked.error);
    document = readModel(linked.value.document);
    ops.push(link);
  }
  return Result.ok({
    document,
    ops,
    ...combineRecordedRevisions(recorded),
    nextRevisionId,
    allocations,
    verifiedOperation,
    absorbed
  });
};
var CanonicalPublicOperationResolutionErrorBase = TaggedError("CanonicalPublicOperationResolutionError");

class CanonicalPublicOperationResolutionError extends CanonicalPublicOperationResolutionErrorBase {
}
var overwritesForeignMergeFormatting = ({
  before,
  after,
  story,
  ops,
  author
}) => {
  const targets = new Set;
  for (const op of ops) {
    if (op.type === DOCUMENT_OP_TYPES.JOIN_BLOCKS)
      targets.add(op.nextBlockId);
    if (op.type === DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS)
      targets.add(op.blockId);
  }
  const foreignChanges = (paragraph) => paragraph.propertyChanges?.filter(({ info }) => info.author !== author) ?? [];
  const pending = paragraphsThroughTextBoxes(before, story).flatMap(({ paragraph }) => {
    if (paragraph.paraId === undefined || !targets.has(paragraph.paraId))
      return [];
    const changes = foreignChanges(paragraph);
    return changes.length === 0 ? [] : [[paragraph.paraId, changes]];
  });
  if (pending.length === 0)
    return false;
  const survivors = new Map(paragraphsThroughTextBoxes(after, story).map(({ paragraph }) => [
    paragraph.paraId,
    paragraph
  ]));
  return pending.some(([id, revisions]) => {
    const survivor = survivors.get(id);
    return survivor === undefined || JSON.stringify(revisions) !== JSON.stringify(foreignChanges(survivor));
  });
};
var batchPropertyRefusal = ({
  document,
  story,
  operation
}) => {
  switch (operation.type) {
    case "setBlockParagraphProperties":
      break;
    case "replaceBlock":
      if (operation.styleId === undefined)
        return;
      break;
    default:
      return;
  }
  const paragraph = paragraphsThroughTextBoxes(document, story).find((entry) => entry.paragraph.paraId === operation.blockId)?.paragraph;
  if (operation.type === "replaceBlock" && operation.styleId === (paragraph?.formatting?.styleId ?? null))
    return;
  return pendingParagraphPropertiesRefusal(paragraph?.pPrMark);
};
var mapColumnDeletionIntents = ({
  intents,
  columnIndex,
  inserted,
  insertedAfter
}) => {
  if (inserted === 0 && insertedAfter === 0)
    return intents;
  return intents.map((intent) => {
    if (intent.type === "table" && intent.operation.type === DOCUMENT_OP_TYPES.DELETE_COLUMN)
      return inserted === 0 ? intent : {
        type: "table",
        operation: { ...intent.operation, column: columnIndex + inserted }
      };
    if (intent.type === "tableBlock" && intent.operation.type === DOCUMENT_OP_TYPES.DELETE_TABLE)
      return {
        type: "table",
        operation: {
          type: DOCUMENT_OP_TYPES.DELETE_COLUMN,
          story: intent.operation.story,
          blockId: intent.operation.blockId,
          column: columnIndex + inserted
        }
      };
    return intent;
  });
};
var batchCommentSpans = (comments, blockId, text) => comments.flatMap((comment) => {
  switch (comment.type) {
    case "commentOnRange": {
      const { range } = comment;
      return range.blockId === blockId && hashFolioAIBlockText(text.slice(range.startOffset, range.endOffset)) === range.selectedTextHash ? [{ start: range.startOffset, end: range.endOffset }] : [];
    }
    case "commentOnBlock": {
      if (comment.blockId !== blockId)
        return [];
      if (comment.quote === undefined)
        return [{ start: 0, end: text.length }];
      const start = text.indexOf(comment.quote);
      return start < 0 || comment.quote === "" ? [] : [{ start, end: start + comment.quote.length }];
    }
    default: {
      const unreachable = comment;
      return unreachable;
    }
  }
});
var deletedRunFollowers = new WeakMap;
var trackedRunFollowers = new WeakMap;
var deletedRunFollowersOf = (besideDeletions, tracked) => {
  if (besideDeletions === NO_BESIDE_DELETIONS)
    return new Map;
  const cache = tracked ? trackedRunFollowers : deletedRunFollowers;
  const known = cache.get(besideDeletions);
  if (known !== undefined)
    return known;
  const created = new Map;
  cache.set(besideDeletions, created);
  return created;
};
var noDeletedRunBefore = ({ type }) => {
  switch (type) {
    case "none":
      return true;
    case "kept":
    case "runStart":
    case "bounded":
    case "pastTables":
      return false;
    default: {
      const unreachable = type;
      return unreachable;
    }
  }
};
var putsBlockBeside = ({ insertedBeside, paragraphsAfter, tables }, id) => insertedBeside.has(id) || paragraphsAfter.has(id) || tables.before.has(id) || tables.after.has(id);
var deletedRunBefore = ({
  doc,
  paragraphStart,
  besideDeletions,
  tracked,
  bounds = tracked,
  tableGoesWithBatch = () => false,
  goneAfter = false
}) => {
  const at = doc.resolve(paragraphStart - 1);
  let deleted = 0;
  let passedGone = goneAfter;
  let passedTable = false;
  let position = paragraphStart - 1;
  for (let index = at.index() - 1;index >= 0; index--) {
    const previous = at.parent.child(index);
    position -= previous.nodeSize;
    if (standsBesideBlocks(previous))
      continue;
    if (previous.type.name === "table" && (deleted > 0 || passedGone) && tableGoesWithBatch(previous)) {
      passedTable = true;
      continue;
    }
    if (previous.type.name !== "paragraph")
      break;
    if (tracked && goesWholeOnAcceptance(previous)) {
      passedGone = true;
      continue;
    }
    const id = previous.attrs["paraId"];
    if (passedTable) {
      if (typeof id !== "string" || putsBlockBeside(besideDeletions, id))
        break;
      if (!besideDeletions.deleted.has(id))
        return { type: "pastTables", claimFrom: position + 1 };
      continue;
    }
    if (typeof id !== "string")
      return { type: deleted === 0 ? "none" : "kept" };
    const blockAfter = besideDeletions.paragraphsAfter.has(id) || besideDeletions.tables.after.has(id);
    if (!besideDeletions.deleted.has(id) && blockAfter)
      return bounds && deleted > 0 ? { type: "bounded", claimFrom: position + 1 } : { type: "none" };
    const blockBefore = !blockAfter && (besideDeletions.insertedBeside.has(id) || besideDeletions.tables.before.has(id));
    if (bounds && besideDeletions.deleted.has(id) && blockBefore)
      return { type: "bounded", claimFrom: position };
    if (!besideDeletions.deleted.has(id) || besideDeletions.insertedBeside.has(id) || besideDeletions.tables.after.has(id) || besideDeletions.tables.before.has(id))
      return { type: deleted === 0 ? "none" : "kept" };
    deleted += 1;
  }
  return { type: deleted === 0 ? "none" : "runStart" };
};
var paragraphIdsIn = (block) => {
  const ids = [];
  block.descendants((node) => {
    const id = node.attrs["paraId"];
    if (node.type.name === "paragraph" && typeof id === "string")
      ids.push(id);
    return node.type.name !== "paragraph";
  });
  return ids;
};
var tableParagraphIds = (table) => {
  const ids = [];
  table.descendants((node) => {
    if (node.type.name === "table")
      return false;
    const id = node.attrs["paraId"];
    if (node.type.name === "paragraph" && typeof id === "string")
      ids.push(id);
    return node.type.name !== "paragraph";
  });
  return ids;
};
var tableAnchors = (operations, side) => new Set(operations.flatMap((operation) => (operation.type === "insertTable" || operation.type === "insertSignatureTable") && (operation.position ?? "after") === side ? [operation.blockId] : []));
var NO_BESIDE_DELETIONS = {
  deleted: new Set,
  insertedBeside: new Set,
  tables: {
    after: new Set,
    before: new Set,
    deleted: new Set,
    deletedRows: new Map
  },
  paragraphsAfter: new Set,
  landedEarlier: () => new Set,
  blocksLandedEarlier: () => new Set,
  wordsWrittenEarlier: () => new Set,
  firstBetween: () => {
    return;
  },
  placedBeside: () => []
};
var statedNumbering = (numbering, mint) => {
  if (numbering === undefined)
    return {};
  if (numbering.kind !== "newList")
    return { numbering };
  const minted = mint(numbering);
  return {
    numbering: paragraphNumberingReference({
      numId: minted.numId,
      ilvl: numbering.level ?? 0
    }),
    newList: minted.newList
  };
};
var holdsParagraph = (doc, blockId) => {
  let found = false;
  doc.descendants((node) => {
    if (found)
      return false;
    if (node.type.name === "paragraph" && node.attrs["paraId"] === blockId)
      found = true;
    return !found && !node.isTextblock;
  });
  return found;
};
var emptyControlOfFiller = (doc, blockId) => {
  const minted = ensureParaIdsInDoc(doc);
  if (minted === doc)
    return;
  let filler;
  minted.descendants((node, position) => {
    if (filler !== undefined)
      return false;
    if (node.type.name !== "paragraph")
      return true;
    if (node.attrs["paraId"] === blockId)
      filler = position;
    return false;
  });
  if (filler === undefined || doc.nodeAt(filler)?.attrs["paraId"] != null)
    return;
  const $filler = doc.resolve(filler);
  const control = $filler.parent;
  if (control.type.name !== "blockSdt" && control.type.name !== "blockCustomXml" || control.attrs["_originallyEmpty"] !== true)
    return;
  return { before: $filler.before(), after: $filler.after() };
};
var besideEmptyControl = ({
  operation,
  control,
  projection
}) => {
  const { doc } = projection;
  const tableAddress = (before) => {
    const table = doc.nodeAt(before);
    return table === null ? undefined : tableBlockAddress(projection, { table, tableStart: before + 1 });
  };
  const outer = findOutermostTableBoundary(doc, control.before);
  const sideOf = (side) => {
    const $gap = doc.resolve(control[side]);
    const beside = blockBeside($gap, side);
    if (beside?.node.type.name === "paragraph") {
      const paragraph = projection.paragraphStartingAt(beside.position);
      return paragraph === undefined ? { type: "none" } : { type: "paragraph", blockId: paragraph.blockId };
    }
    if (beside?.node.type.name === "table") {
      const blockId = tableAddress(beside.position);
      return blockId === undefined ? { type: "none" } : { type: "table", blockId };
    }
    if (beside !== null || side === "after")
      return { type: "none" };
    let named;
    $gap.parent.forEach((child, offset) => {
      if (named !== undefined || child.type.name !== "paragraph")
        return;
      named = projection.paragraphStartingAt($gap.start() + offset)?.blockId;
    });
    return named === undefined ? { type: "none" } : {
      type: "listStart",
      listStart: { blockId: named, position: $gap.pos }
    };
  };
  const noNeighbour = {
    type: "refused",
    message: "An empty control needs a block on that side."
  };
  const inCell = outer !== null && isBlockInsertion(operation) && operation.tablePlacement !== "besideTable";
  const placed = ({ side, beside }) => {
    const facing = side === "after" ? "before" : "after";
    if (outer !== null && !inCell) {
      const blockId = tableAddress(outer.before);
      return blockId === undefined ? noNeighbour : {
        type: "beside",
        operation: beside({ blockId, side, by: "table" })
      };
    }
    const standing = sideOf(side);
    switch (standing.type) {
      case "paragraph":
        return {
          type: "beside",
          operation: beside({
            blockId: standing.blockId,
            side: facing,
            by: "paragraph"
          })
        };
      case "table":
        return inCell ? noNeighbour : {
          type: "beside",
          operation: beside({
            blockId: standing.blockId,
            side: facing,
            by: "table"
          })
        };
      case "listStart":
        return {
          type: "listStart",
          operation: beside({
            blockId: standing.listStart.blockId,
            side,
            by: "paragraph"
          }),
          listStart: standing.listStart
        };
      case "none":
        return noNeighbour;
      default: {
        const unreachable = standing;
        return unreachable;
      }
    }
  };
  switch (operation.type) {
    case "insertAfterBlock":
    case "insertBeforeBlock": {
      const { precondition: _precondition, ...rest } = operation;
      return placed({
        side: operation.type === "insertAfterBlock" ? "after" : "before",
        beside: ({ blockId, side, by }) => ({
          ...rest,
          type: side === "after" ? "insertAfterBlock" : "insertBeforeBlock",
          blockId,
          inheritFormatting: false,
          ...by === "table" && { tablePlacement: "besideTable" }
        })
      });
    }
    case "insertTable":
    case "insertSignatureTable": {
      const { precondition: _precondition, ...rest } = operation;
      return placed({
        side: operation.position ?? "after",
        beside: ({ blockId, side }) => ({ ...rest, blockId, position: side })
      });
    }
    case "replaceInBlock":
    case "replaceRange":
    case "replaceBlock":
    case "splitBlock":
    case "formatRange":
    case "mergeBlockWithNext":
    case "commentOnRange":
    case "commentOnBlock":
    case "deleteBlock":
    case "setBlockParagraphProperties":
    case "deleteTable":
    case "insertTableRow":
    case "deleteTableRow":
    case "insertTableColumn":
    case "deleteTableColumn":
    case "mergeTableCells":
    case "splitTableCell":
    case "deleteNote":
      return {
        type: "refused",
        message: "This empty content control paragraph is not in the document."
      };
    default: {
      const unreachable = operation;
      return unreachable;
    }
  }
};
var canonicalPublicStory = (story) => {
  if (story === "main")
    return story;
  switch (story.type) {
    case "header":
    case "footer":
      return { kind: story.type, rId: story.relationshipId };
    case "footnote":
    case "endnote":
      return { kind: story.type, id: story.noteId };
    default: {
      const unreachable = story;
      return panic(`Unknown public operation story ${unreachable}`);
    }
  }
};
var batchStatus = (batch, skippedCount) => {
  if (batch.dryRun)
    return "previewed";
  if (batch.atomic && skippedCount > 0)
    return "rejected";
  return "committed";
};

class CanonicalPublicOperations {
  options;
  handles = [];
  nextHandle = 1;
  handleNamespace = crypto.randomUUID();
  constructor(options) {
    this.options = options;
  }
  apply(options) {
    const { session } = this.options;
    const parsed = parseFolioDocumentOperationBatch(options.batch);
    if (options.restagesSuggestions === true && parsed.mode !== "suggested")
      panic("Only a suggested batch restages suggestions.");
    const lockAdmission = options.restagesSuggestions === true ? CANONICAL_ADMISSION.restage : session.lockAdmission;
    const batch = parsed.mode !== "suggested" || options.restagesSuggestions === true || session.isComposing ? parsed : withDistinctSuggestionIds(parsed, new Set([
      ...pendingSuggestionIdsIn(readModel(session.document)),
      ...options.pendingSuggestionIds ?? []
    ]));
    const publicStory = options.story ?? "main";
    const story = canonicalPublicStory(publicStory);
    const state = this.options.getState(story);
    const projected = session.projectStory(story);
    const skipped = [];
    const normalizations = [];
    const refusals = new Map;
    const resolved = [];
    let definedReferences;
    const references = () => {
      if (definedReferences !== undefined)
        return definedReferences;
      const model = readModel(session.document);
      definedReferences = {
        definitions: model.package.styles,
        styles: styleDefinitionLookup(createStyleResolver(model.package.styles)),
        numberingInstanceIds: new Set(model.package.numbering?.nums.map(({ numId }) => numId) ?? [])
      };
      return definedReferences;
    };
    const headingStyles = createOperationHeadingStyles();
    const headingLookups = new WeakMap;
    const headingLookup = (definitions) => {
      const existing = headingLookups.get(definitions);
      if (existing !== undefined)
        return existing;
      const lookup = styleDefinitionLookup(createStyleResolver(definitions));
      headingLookups.set(definitions, lookup);
      return lookup;
    };
    let mintList = createBatchListMinter(() => readModel(session.document));
    const { diff } = wordDiffSessionFromOptions(options.wordDiff);
    const { revisionHistory } = this.options;
    let nextRevisionId = options.revisionStamp?.idSeed ?? revisionHistory?.next ?? 1;
    let batchLease = session.idLease;
    if (!session.isComposing && options.revisionStamp === undefined) {
      const document = readModel(session.document);
      const taken = new Set(leasedIdCensus(document).revision);
      for (const id of sourceRevisionIds(document) ?? [])
        taken.add(id);
      for (const currentStory of documentStories(document)) {
        const currentProjection = session.projectStory(currentStory);
        if (currentProjection.isOk())
          forEachAnnotationIdInDoc(currentProjection.value.doc, (id) => taken.add(id));
      }
      for (const id of taken)
        nextRevisionId = Math.max(nextRevisionId, id + 1);
      if (batchLease === undefined && MAX_REVISION_ID + 1 - nextRevisionId < REVISION_ID_WRAP_HEADROOM) {
        for (const id of revisionHistory?.ids ?? [])
          taken.add(id);
        batchLease = wrappedRevisionLease(taken);
      }
    }
    const skip = (id, reason, message) => {
      skipped.push({
        id,
        reason,
        ...message === undefined ? {} : { message }
      });
    };
    const refuseResolution = (id, error) => {
      if (error.ground !== undefined)
        refusals.set(id, error.ground);
      skip(id, error.reason, error.detail);
    };
    const result = (applied, undoHandle, disposition = "normal") => {
      const failures = new Map(skipped.map((item) => [item.id, item]));
      const ordered = batch.operations.flatMap(({ id }) => {
        const failure = failures.get(id);
        if (!failure)
          return [];
        const canonicalRefusal = refusals.get(id);
        return [canonicalRefusal ? { ...failure, canonicalRefusal } : failure];
      });
      return {
        version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
        status: disposition === "refused" && !batch.dryRun ? "rejected" : batchStatus(batch, ordered.length),
        applied,
        skipped: ordered,
        issues: getFolioDocumentOperationIssues(batch.operations, ordered),
        receipts: getFolioDocumentOperationReceiptsForStory({
          operations: batch.operations,
          applied,
          story: publicStory
        }),
        undoHandle,
        nextRevisionId,
        ...normalizations.length === 0 ? {} : { normalizations }
      };
    };
    const batchComments = batch.operations.filter((operation) => operation.type === "commentOnBlock" || operation.type === "commentOnRange");
    let batchNoteReferences;
    let deletedIds = new Set(batch.operations.flatMap((operation) => operation.type === "deleteBlock" ? [operation.blockId] : []));
    const landedBeside = (deleted) => {
      const named = new Map;
      if (!state || projected.isErr())
        return named;
      const projection = projected.value;
      const gaps = new Set;
      const landedGap = (landing) => {
        const paragraph = landing === null ? undefined : projection.paragraph(landing.blockId);
        if (landing === null || paragraph === undefined || findOutermostTableBoundary(projection.doc, paragraph.start - 1) !== null)
          return;
        return landing.side === "after" ? positionAfter(paragraph, projection.doc) : insertionGap(projection.doc, paragraph.start - 1, "before");
      };
      for (const operation of batch.operations)
        if (placesBlock(operation)) {
          const landing = landingBeside({
            operation,
            projection,
            noteReferences: batchNoteReferences ??= collectNoteReferenceLabels(state.doc),
            deleted,
            landedEarlier: gaps
          });
          if (landing === undefined)
            continue;
          const gap = isBlockInsertion(operation) ? landedGap(landing) : undefined;
          if (gap !== undefined)
            gaps.add(gap);
          named.set(operation.id, namedBeside(operation, landing));
        }
      return named;
    };
    let landed = landedBeside(deletedIds);
    const placementsAsLanded = () => batch.operations.map((operation) => landed.get(operation.id) ?? operation);
    let placements = placementsAsLanded();
    const addressed = (operation) => {
      const landing = landed.get(operation.id);
      if (landing !== undefined && placesTable(landing) && placesTable(operation) && operation.position === "before" && deletedIds.has(operation.blockId) && landing.blockId !== operation.blockId)
        return landing;
      if (!isBlockInsertion(operation) || landing === undefined || landing.blockId === operation.blockId || !deletedIds.has(landing.blockId) || !projected.isOk())
        return operation;
      const named = projected.value.paragraph(operation.blockId);
      const deleted = projected.value.paragraph(landing.blockId);
      const table = named === undefined ? null : findOutermostTableBoundary(projected.value.doc, named.start - 1);
      if (table === null || deleted === undefined)
        return operation;
      const borders = deleted.start - 1 === (placementSide(landing) === "before" ? table.after : table.before - deleted.node.nodeSize);
      return borders ? landing : operation;
    };
    const namedById = new Map(batch.operations.map((operation) => [operation.id, operation]));
    const landingOfCache = new Map;
    const landingOf = (operation, tables = false) => {
      const key = `${tables ? "t" : "p"}${operation.id}`;
      const cached = landingOfCache.get(key);
      if (cached !== undefined)
        return cached;
      const gaps = landingGapOf(operation, tables);
      landingOfCache.set(key, gaps);
      return gaps;
    };
    const landingGapOf = (operation, tables) => {
      const place = (isBlockInsertion(operation) || tables && placesBlock(operation)) && projected.isOk() ? projected.value.paragraph(operation.blockId) : undefined;
      if (place === undefined || !projected.isOk())
        return [];
      const named = namedById.get(operation.id);
      const source = named !== undefined && placesBlock(named) ? projected.value.paragraph(named.blockId) : undefined;
      if (named !== undefined && source !== undefined && !staysInAnchorCell({
        operation: named,
        doc: projected.value.doc,
        anchor: source
      }) && findOutermostTableBoundary(projected.value.doc, source.start - 1) !== null)
        return [];
      return [
        placesBlock(operation) && placementSide(operation) === "after" ? positionAfter(place, projected.value.doc) : insertionGap(projected.value.doc, place.start - 1, "before")
      ];
    };
    const landedBefore = (standing, tables) => {
      let first;
      return (operationId) => {
        if (first === undefined) {
          first = new Map;
          for (const operation of standing)
            for (const gap of landingOf(operation, tables))
              if (!first.has(gap))
                first.set(gap, placementIndex.get(operation.id) ?? 0);
        }
        const limit = placementIndex.get(operationId) ?? 0;
        return new Set([...first].flatMap(([gap, at]) => at < limit ? [gap] : []));
      };
    };
    const wordsWrittenBefore = (standing) => {
      let first;
      return (operationId) => {
        if (projected.isErr())
          return new Set;
        if (first === undefined) {
          first = new Map;
          for (const operation of standing) {
            if (!writesWords(operation))
              continue;
            const paragraph = projected.value.paragraph(operation.blockId);
            if (paragraph === undefined)
              continue;
            const at = paragraph.start - 1;
            if (!first.has(at))
              first.set(at, placementIndex.get(operation.id) ?? 0);
          }
        }
        const limit = placementIndex.get(operationId) ?? 0;
        return new Set([...first].flatMap(([at, index]) => index < limit ? [at] : []));
      };
    };
    const landsAsRequested = (operation) => {
      if (!placesBlock(operation) || !state || projected.isErr())
        return true;
      const anchor = Object.hasOwn(options.snapshot.anchors, operation.blockId) ? options.snapshot.anchors[operation.blockId] : undefined;
      const paragraph = projected.value.paragraph(operation.blockId);
      if (anchor === undefined || paragraph === undefined)
        return false;
      const hash = hashFolioAIBlockContent(buildCleanBlockText(paragraph.node, paragraph.start - 1, {
        fieldResults: "text",
        noteReferences: batchNoteReferences ??= collectNoteReferenceLabels(state.doc)
      }).text);
      return hash === anchor.textHash && (operation.precondition === undefined || hash === operation.precondition.blockTextHash);
    };
    let landing = placements.filter((_placed, index) => {
      const named = batch.operations[index];
      return named !== undefined && landsAsRequested(named);
    });
    const placementIndex = new Map(placements.map(({ id }, index) => [id, index]));
    const besideDeletionsOf = (standing) => {
      const placedBy = new Map;
      for (const operation of standing) {
        if (!placesBlock(operation))
          continue;
        const placed = placedBy.get(operation.blockId);
        if (placed === undefined)
          placedBy.set(operation.blockId, [operation]);
        else
          placed.push(operation);
      }
      const deletedRows = new Map;
      const addedRows = new Set;
      if (projected.isOk())
        for (const operation of standing) {
          if (operation.type !== "deleteTableRow" && operation.type !== "insertTableRow")
            continue;
          const anchor = projected.value.paragraph(operation.blockId);
          if (anchor === undefined)
            continue;
          const row = findEnclosingTableRow(projected.value.doc, anchor.start - 1);
          if (row === null)
            continue;
          if (operation.type === "insertTableRow")
            addedRows.add(row.table);
          else {
            const indices = deletedRows.get(row.table) ?? new Set;
            indices.add(row.rowIndex);
            deletedRows.set(row.table, indices);
          }
        }
      for (const table of addedRows)
        deletedRows.delete(table);
      const tablesAfter = tableAnchors(standing, "after");
      const paragraphsAfter = new Set(standing.flatMap((operation) => operation.type === "insertAfterBlock" ? [operation.blockId] : []));
      const firstOn = (blockId, side) => typeof blockId === "string" ? placedBy.get(blockId)?.find((placed) => placementSide(placed) === side) : undefined;
      return {
        deleted: deletedIds,
        firstBetween: (before, after) => {
          const left = firstOn(before, "after");
          const right = firstOn(after, "before");
          if (left === undefined || right === undefined)
            return left ?? right;
          const leftIndex = placementIndex.get(left.id);
          const rightIndex = placementIndex.get(right.id);
          if (leftIndex === undefined || rightIndex === undefined)
            panic("A gap insertion lost its input position.");
          return leftIndex < rightIndex ? left : right;
        },
        insertedBeside: new Set(standing.flatMap((operation) => isBlockInsertion(operation) ? [operation.blockId] : [])),
        tables: {
          after: tablesAfter,
          before: tableAnchors(standing, "before"),
          deleted: new Set(standing.flatMap((operation) => operation.type === "deleteTable" ? [operation.blockId] : [])),
          deletedRows
        },
        paragraphsAfter,
        landedEarlier: landedBefore(standing, false),
        blocksLandedEarlier: landedBefore(standing, true),
        wordsWrittenEarlier: wordsWrittenBefore(standing),
        placedBeside: (blockId) => placedBy.get(blockId) ?? []
      };
    };
    let besideDeletions = besideDeletionsOf(landing);
    const inputIndices = new Map(batch.operations.map(({ id }, index) => [id, index]));
    const planned = (item) => {
      if (projected.isErr())
        return panic("A resolved batch lost its read projection");
      const inputIndex = inputIndices.get(item.operation.id) ?? panic("A resolved operation lost its input position");
      return {
        ...item,
        plan: canonicalBatchPlan({
          ...item,
          projection: projected.value,
          tracked: batch.mode !== "direct",
          inputIndex
        })
      };
    };
    let claims = new BatchClaims;
    const conflictsWithRevision = batch.mode !== "direct" && batch.existingRevisions === "refuse-cross-author" && projected.isOk() ? createExistingRevisionGuard({
      doc: projected.value.doc,
      author: options.author ?? "AI"
    }) : undefined;
    const refusesExistingRevision = ({
      operation,
      plan
    }) => {
      if (operation.type === "commentOnBlock" || operation.type === "commentOnRange" || !conflictsWithRevision?.(plan.claim)) {
        return false;
      }
      skip(operation.id, "existingRevisionConflict", EXISTING_REVISION_CONFLICT_MESSAGE);
      return true;
    };
    const skipsOverlap = (candidate) => {
      const claimedBy = claims.conflictOf(candidate.plan.claim);
      if (claimedBy === null)
        return false;
      skip(candidate.operation.id, "overlappingOperation", `operation ${JSON.stringify(claimedBy)}, earlier in this batch, already claims its target.`);
      return true;
    };
    const removedLines = new Set;
    const skipsRepeatedRemoval = (candidate) => {
      const { removes } = candidate.plan;
      if (removes === null || !removedLines.has(tableLineRemovalKey(removes)))
        return false;
      skip(candidate.operation.id, "noopOperation");
      return true;
    };
    const admit = (candidate) => {
      claims.add(candidate.operation.id, candidate.plan.claim);
      const { removes } = candidate.plan;
      if (removes !== null)
        removedLines.add(tableLineRemovalKey(removes));
      resolved.push(candidate);
    };
    const claimedUnapplied = [];
    const admissionStart = skipped.length;
    const refusalsBefore = new Map(refusals);
    const withdrawn = new Map;
    for (;; ) {
      for (const operation of batch.operations) {
        const withdrawnSkip = withdrawn.get(operation.id);
        if (withdrawnSkip !== undefined) {
          skipped.push(withdrawnSkip.skip);
          if (withdrawnSkip.refusal !== undefined)
            refusals.set(operation.id, withdrawnSkip.refusal);
          if (withdrawnSkip.claimed !== undefined) {
            claims.add(operation.id, withdrawnSkip.claimed.plan.claim);
            claimedUnapplied.push(withdrawnSkip.claimed);
          }
          continue;
        }
        if (!state || projected.isErr() || session.isComposing) {
          skip(operation.id, "documentNotEditable");
          continue;
        }
        if (batch.mode === "suggested" && !CANONICAL_SUGGESTED_OPERATION_TYPES.has(operation.type)) {
          skip(operation.id, "unsupportedMode");
          continue;
        }
        const referenceSet = references();
        const headings = options.undefinedReferences === "keep" ? referenceSet.definitions : headingStyles(referenceSet.definitions, operation);
        const undefinedReference = findUndefinedOperationReference({
          operation,
          numberingInstanceIds: referenceSet.numberingInstanceIds,
          styles: headings === undefined || headings === referenceSet.definitions ? referenceSet.styles : headingLookup(headings),
          undefinedReferences: options.undefinedReferences
        });
        if (undefinedReference !== undefined) {
          skip(operation.id, undefinedReference.reason, undefinedReference.message);
          continue;
        }
        const placement = addressed(operation);
        const target = {
          operation: placement,
          ...placement !== operation && isBlockInsertion(operation) ? { requestedInsertion: operation } : {}
        };
        const compiled = this.resolve({
          ...target,
          options,
          state,
          story,
          diff,
          tracked: batch.mode !== "direct",
          suggested: batch.mode === "suggested",
          mintList,
          besideDeletions,
          batchComments
        });
        if (compiled.isErr()) {
          const direct = compiled.error.refusedIn === "trackedMode" ? this.resolve({
            ...target,
            options,
            state,
            story,
            diff,
            tracked: false,
            suggested: false,
            mintList,
            besideDeletions,
            batchComments
          }) : undefined;
          if (direct?.isOk()) {
            const candidate = planned(direct.value);
            if (skipsRepeatedRemoval(candidate))
              continue;
            if (refusesExistingRevision(candidate))
              continue;
            if (skipsOverlap(candidate))
              continue;
            claims.add(operation.id, candidate.plan.claim);
            claimedUnapplied.push(candidate);
          }
          refuseResolution(operation.id, compiled.error);
          continue;
        }
        const candidate = planned(compiled.value);
        if (skipsRepeatedRemoval(candidate))
          continue;
        if (refusesExistingRevision(candidate))
          continue;
        if (skipsOverlap(candidate))
          continue;
        admit(candidate);
      }
      for (const item of [...resolved]) {
        if (item.besideDeletion !== true || !state)
          continue;
        const request = batch.operations.find(({ id }) => id === item.operation.id) ?? panic("A resolved operation lost its request.");
        const operation = addressed(request);
        if (operation.type !== "deleteBlock" && operation.type !== "insertAfterBlock" && operation.type !== "insertBeforeBlock" && operation.type !== "insertTable" && operation.type !== "insertSignatureTable")
          continue;
        const placedBeside = besideDeletions.placedBeside(operation.blockId);
        const partnered = resolved.some(({ operation: other }) => operation.type === "deleteBlock" ? isBlockInsertion(other) && other.blockId === operation.blockId || placedBeside.some((placed) => placed.id === other.id && (!placesTable(placed) || placementSide(placed) === "after")) : other.type === "deleteBlock" && "blockId" in item.operation && other.blockId === item.operation.blockId);
        if (partnered)
          continue;
        resolved.splice(resolved.indexOf(item), 1);
        claims = new BatchClaims;
        for (const earlier of [...resolved, ...claimedUnapplied])
          claims.add(earlier.operation.id, earlier.plan.claim);
        const alone = this.resolve({
          operation: isBlockInsertion(request) ? request : operation,
          options,
          state,
          story,
          diff,
          tracked: batch.mode !== "direct",
          suggested: batch.mode === "suggested",
          mintList,
          besideDeletions: NO_BESIDE_DELETIONS,
          batchComments
        });
        if (alone.isErr()) {
          refuseResolution(operation.id, alone.error);
          continue;
        }
        const candidate = planned(alone.value);
        if (refusesExistingRevision(candidate))
          continue;
        if (skipsOverlap(candidate))
          continue;
        admit(candidate);
      }
      const refused = new Map(skipped.slice(admissionStart).map((item) => [item.id, item]));
      const standing = landing.filter(({ id }) => !refused.has(id));
      const deletedNow = deletedIds;
      const keptParagraphs = new Set(batch.operations.flatMap((operation) => operation.type === "deleteBlock" && refused.has(operation.id) && deletedNow.has(operation.blockId) && !batch.operations.some((other) => other.type === "deleteBlock" && other.blockId === operation.blockId && !refused.has(other.id)) ? [operation.blockId] : []));
      if (standing.length === landing.length && keptParagraphs.size === 0)
        break;
      for (const operation of batch.operations) {
        const item = refused.get(operation.id);
        if (item !== undefined && (landing.some(({ id }) => id === operation.id) || operation.type === "deleteBlock" && keptParagraphs.has(operation.blockId)))
          withdrawn.set(operation.id, {
            skip: item,
            refusal: refusals.get(operation.id),
            claimed: claimedUnapplied.find((candidate) => candidate.operation.id === operation.id)
          });
      }
      if (keptParagraphs.size > 0) {
        deletedIds = new Set([...deletedIds].filter((id) => !keptParagraphs.has(id)));
        landed = landedBeside(deletedIds);
        placements = placementsAsLanded();
        landingOfCache.clear();
      }
      landing = placements.filter((placed, index) => {
        const named = batch.operations[index];
        return named !== undefined && !withdrawn.has(placed.id) && landsAsRequested(named);
      });
      besideDeletions = besideDeletionsOf(landing);
      skipped.length = admissionStart;
      refusals.clear();
      for (const [id, refusal] of refusalsBefore)
        refusals.set(id, refusal);
      resolved.length = 0;
      claimedUnapplied.length = 0;
      removedLines.clear();
      claims = new BatchClaims;
      mintList = createBatchListMinter(() => readModel(session.document));
    }
    const moveSides = new Map;
    for (const { operation } of resolved) {
      const moveId = blockMoveId(operation);
      if (moveId === undefined)
        continue;
      const sides = moveSides.get(moveId) ?? { from: 0, to: 0 };
      if (operation.type === "deleteBlock")
        sides.from += 1;
      else
        sides.to += 1;
      moveSides.set(moveId, sides);
    }
    const unpairable = new Set(batch.mode === "suggested" ? resolved.flatMap(({ operation }) => operation.type === "insertBeforeBlock" && operation.moveId !== undefined && resolved.some((candidate) => candidate.operation.type === "deleteBlock" && candidate.operation.moveId === operation.moveId && candidate.operation.blockId === operation.blockId) ? [operation.moveId] : []) : []);
    const paired = (moveId) => !unpairable.has(moveId) && moveSides.get(moveId)?.from === 1 && moveSides.get(moveId)?.to === 1;
    const pairedMoves = new Set;
    for (const [index, item] of resolved.entries()) {
      const moveId = blockMoveId(item.operation);
      if (moveId === undefined)
        continue;
      if (!paired(moveId)) {
        normalizations.push({
          id: item.operation.id,
          code: "unpairedMove",
          moveId
        });
        continue;
      }
      pairedMoves.add(moveId);
      const intents = [];
      for (const intent of item.intents)
        intents.push(intent.type === "insertParagraphs" || intent.type === "deleteParagraphs" ? Object.assign({}, intent, { move: true }) : intent);
      resolved[index] = { ...item, intents };
    }
    const shaping = [...resolved, ...claimedUnapplied].toSorted((left, right) => (inputIndices.get(left.operation.id) ?? 0) - (inputIndices.get(right.operation.id) ?? 0));
    const refuseShapes = (items, message) => {
      for (const item of items) {
        shaping.splice(shaping.indexOf(item), 1);
        const index = resolved.indexOf(item);
        if (index < 0)
          continue;
        resolved.splice(index, 1);
        skip(item.operation.id, "unsupportedBlock", message);
      }
    };
    refuseShapes(rowShiftedCellShapes(shaping), ROW_SHIFTED_CELL_SHAPE);
    refuseShapes(columnEditedCellShapes(shaping), COLUMN_EDITED_CELL_SHAPE);
    if (projected.isOk())
      refuseShapes(rowClosingCellShapes({ items: shaping, doc: projected.value.doc }), ROW_CLOSING_CELL_SHAPE);
    refuseShapes(overlappingCellShapes(shaping), OVERLAPPING_CELL_SHAPE);
    if (batch.atomic && skipped.length > 0) {
      for (const { operation } of resolved)
        skip(operation.id, "atomicBatchRejected");
      return result([], null);
    }
    if (!state || projected.isErr() || session.isComposing)
      return result([], null);
    const {
      ordered: executionOrder,
      insertionAfterSplit,
      collapsedRunStarts
    } = orderCanonicalBatch({
      items: resolved,
      doc: projected.value.doc,
      readsIncomingJoin: ({ plan, operation }) => joinRunsParagraphsInto({
        doc: projected.value.doc,
        paragraphPos: plan.block,
        noteReferences: batchNoteReferences ??= collectNoteReferenceLabels(state.doc),
        wordsWritten: besideDeletions.wordsWrittenEarlier(operation.id)
      }),
      mode: batch.mode ?? "tracked-changes"
    });
    let document = readModel(session.document);
    const beforeBatch = document;
    let annotated;
    const ops = [];
    const operationStaging = session.beginVerifiedOperationStaging(canonicalOperationStagingAccess, lockAdmission);
    let reuseStaging = true;
    const appliedById = new Map;
    const allocate = createEditorIntentIdAllocator({
      reservedBlockIds: session.reservedBlockIds
    });
    const date = options.revisionStamp?.date ?? new Date().toISOString();
    const insertedColumnCounts = new Map;
    const recordColumnInsertion = (member, counts) => {
      const column = member.plan.address;
      if (column.type !== "column" || !column.insertion)
        return;
      const key = getTableColumnCoordinateKey(column);
      const added = member.operation.type === "insertTableColumn" ? member.operation.columnCount ?? 1 : 1;
      counts.set(key, (counts.get(key) ?? 0) + added);
    };
    const declined = ({
      reason,
      message,
      refusal
    }) => ({
      type: "declined",
      reason,
      message,
      refusal
    });
    const committedSurvivors = {
      survivorOf: new Map,
      openingSurvivorOf: new Map,
      deletionSurvivorOf: new Map,
      insertedBy: new Map
    };
    const copySurvivors = (survivors) => ({
      survivorOf: new Map(survivors.survivorOf),
      openingSurvivorOf: new Map(survivors.openingSurvivorOf),
      deletionSurvivorOf: new Map(survivors.deletionSurvivorOf),
      insertedBy: new Map(survivors.insertedBy)
    });
    const recordInsertedParagraphs = ({ insertedBy }, operation, operationOps) => {
      if (!isBlockInsertion(operation))
        return;
      const inputIndex = inputIndices.get(operation.id) ?? panic("A batch operation lost its input index.");
      const origin = {
        inputIndex,
        gap: landingOf(landed.get(operation.id) ?? operation).at(0)
      };
      for (const op of operationOps)
        if (op.type === DOCUMENT_OP_TYPES.INSERT_BLOCKS) {
          for (const { paraId } of op.blocks)
            if (paraId !== undefined)
              insertedBy.set(idKey(paraId), origin);
        }
    };
    const recordAbsorptions = (survivors, operation, absorptions, before) => {
      const { openingSurvivorOf } = survivors;
      const survivorMaps = operation.type === "deleteBlock" ? [survivors.survivorOf, survivors.deletionSurvivorOf] : [survivors.survivorOf];
      for (const absorption of absorptions) {
        const { absorbed, survivor } = absorption;
        const opens = opensSurvivor({ document: before, story, absorption });
        for (const map of survivorMaps) {
          for (const [gone, kept] of map)
            if (kept === idKey(absorbed))
              map.set(gone, idKey(survivor));
          map.set(idKey(absorbed), idKey(survivor));
        }
        for (const [gone, kept] of openingSurvivorOf) {
          if (kept !== idKey(absorbed))
            continue;
          if (opens)
            openingSurvivorOf.set(gone, idKey(survivor));
          else
            openingSurvivorOf.delete(gone);
        }
        if (opens)
          openingSurvivorOf.set(idKey(absorbed), idKey(survivor));
      }
    };
    const prepareOperation = ({
      document: sourceDocument,
      resolvedOperation,
      columnInsertions,
      nextRevisionId: firstRevisionId,
      idLease = batchLease,
      paragraphAllocationLease,
      allocations,
      reservedBlockIds = session.reservedBlockIds,
      verifyOperation,
      commentAllocation: admittedComment,
      survivors = committedSurvivors
    }) => {
      const { survivorOf, openingSurvivorOf, deletionSurvivorOf } = survivors;
      const { operation } = resolvedOperation;
      const authorIssue = (batch.mode === "direct" ? undefined : trackedChangeAuthorIssue(options.author ?? "AI")) ?? (resolvedOperation.type === "commented" ? commentAuthorIssue(options.author ?? "AI") : undefined);
      if (authorIssue !== undefined)
        return declined({ reason: "invalidResult", message: authorIssue });
      const inserting = formattingIntentsAsItRuns({
        document: sourceDocument,
        story,
        survivorOf,
        openingSurvivorOf,
        deletionSurvivorOf,
        intents: insertionIntentsAsItRuns({
          document: sourceDocument,
          story,
          survivorOf,
          insertedBy: survivors.insertedBy,
          inputIndex: inputIndices.get(operation.id) ?? panic("A batch operation lost its input index."),
          resolvedOperation
        })
      });
      const splitFollower = insertionAfterSplit.get(resolvedOperation);
      const placedAfterSplit = splitFollower === undefined ? inserting : inserting.map((intent) => intent.type === "insertParagraphs" ? Object.assign({}, intent, {
        at: { type: "before", blockId: splitFollower }
      }) : intent);
      const shift = batchCommentReferenceShift({
        before: beforeBatch,
        commented: resolvedOperation.plan.address.type === "annotation" ? sourceDocument : annotated ?? sourceDocument
      });
      const shifted = placedAfterSplit.map((intent) => mapIntentPositions(intent, shift));
      const rebound = resolvedOperation.joinsParagraphBefore === true || resolvedOperation.collapsesRunStart === true ? deletionIntentsAsItRuns(sourceDocument, story, shifted) : shifted;
      const retired = resolvedOperation.retiresBreakBefore === true ? retiredBreakAsItRuns(sourceDocument, story, rebound) : rebound;
      let deleting = retired;
      if (resolvedOperation.keepsSectionBreak === true && operation.type === "deleteBlock")
        deleting = sectionEndDeletionAsItRuns({
          document: sourceDocument,
          story,
          blockId: operation.blockId,
          tracked: batch.mode !== "direct"
        });
      else if (collapsedRunStarts.has(resolvedOperation))
        deleting = collapsedRunStartIntentsAsItRuns({
          document: sourceDocument,
          story,
          deletionSurvivorOf,
          intents: retired
        });
      else if (resolvedOperation.mayEndContainer === true)
        deleting = finalDeletionIntentsAsItRuns(sourceDocument, story, retired);
      const suggestionId = suggestionIdOf(batch.mode, operation);
      const retracting = operation.type === "deleteBlock" && batch.mode !== "direct" && operation.moveId === undefined && resolvedOperation.keepsTablesApart !== true && resolvedOperation.followsPutTable !== true ? takenOverBreakRetractionAsItRuns({
        document: sourceDocument,
        story,
        blockId: operation.blockId,
        author: options.author ?? "AI",
        suggestionId,
        intents: resolvedOperation.keepsSectionBreak === true ? deleting : addedMarkBeforeTableAsItRuns({
          document: sourceDocument,
          story,
          blockId: operation.blockId,
          author: options.author ?? "AI",
          intents: deleting
        })
      }) : deleting;
      const joining = operation.type === "mergeBlockWithNext" ? mergeIntentsAsItRuns({
        document: sourceDocument,
        story,
        intents: retracting,
        mode: batch.mode
      }) : { intents: retracting, separator: "unchanged" };
      if (!joining)
        return declined({
          reason: joining === null ? "missingBlock" : "unsupportedBlock",
          message: joining === null ? "The join paragraph is gone." : "No paragraph follows the join."
        });
      const { intents } = joining;
      const livePropertyRefusal = batchPropertyRefusal({
        document: sourceDocument,
        story,
        operation
      });
      if (livePropertyRefusal !== undefined)
        return declined({
          reason: livePropertyRefusal.reason,
          message: livePropertyRefusal.message,
          refusal: livePropertyRefusal.canonicalRefusal
        });
      const column = resolvedOperation.plan.address;
      const columnIntents = column.type === "column" && operation.type === "deleteTableColumn" ? mapColumnDeletionIntents({
        intents,
        columnIndex: column.columnIndex,
        inserted: columnInsertions.get(getTableColumnCoordinateKey(column)) ?? 0,
        insertedAfter: columnInsertions.get(getTableColumnCoordinateKey({
          ...column,
          columnIndex: column.columnIndex + 1
        })) ?? 0
      }) : intents;
      const mappedIntents = tableIntentsAsItRuns({
        document: sourceDocument,
        story,
        projection: projected.value,
        plan: resolvedOperation.plan,
        intents: columnIntents
      });
      const headings = options.undefinedReferences === "keep" ? sourceDocument.package.styles : headingStyles(sourceDocument.package.styles, operation);
      const withHeadings = headings === undefined || headings === sourceDocument.package.styles ? sourceDocument : {
        ...sourceDocument,
        package: { ...sourceDocument.package, styles: headings }
      };
      const compiled = compilePublicIntents({
        document: withHeadings,
        story,
        intents: mappedIntents,
        allocate,
        reservedBlockIds,
        idLease,
        ...paragraphAllocationLease === undefined ? {} : { paragraphAllocationLease },
        nextRevisionId: firstRevisionId,
        mode: batch.mode === "direct" ? "direct" : "tracked-changes",
        suggestionId,
        author: options.author ?? "AI",
        date,
        ...allocations === undefined ? {} : { allocations },
        ...withHeadings === sourceDocument && resolvedOperation.type === "plain" && verifyOperation !== undefined ? { verifyOperation } : {}
      });
      if (compiled.isErr())
        return declined(compilerRefusalSkip(compiled.error));
      let nextDocument = compiled.value.document;
      const operationOps = [...compiled.value.ops];
      if (operation.type === "mergeBlockWithNext" && conflictsWithRevision !== undefined) {
        if (overwritesForeignMergeFormatting({
          before: sourceDocument,
          after: nextDocument,
          story,
          ops: operationOps,
          author: options.author ?? "AI"
        })) {
          return declined({
            reason: "existingRevisionConflict",
            message: EXISTING_REVISION_CONFLICT_MESSAGE
          });
        }
      }
      let commentId;
      let commentAllocation;
      const commentLease = session.idLease === undefined ? undefined : idLease;
      switch (resolvedOperation.type) {
        case "plain":
          break;
        case "commented": {
          const { comment } = resolvedOperation;
          const id = admittedComment === undefined ? freshCommentId(nextDocument, commentLease) : Result.ok(admittedComment.id);
          const proposedBy = suggestionId === undefined ? {} : { suggestionId };
          if (comment.inserted === true) {
            const { firstAdded, lastAdded } = insertedCommentRange({
              before: sourceDocument,
              after: nextDocument,
              story,
              ops: compiled.value.ops
            });
            if (id.isErr())
              return declined({
                reason: "unsupportedBlock",
                message: id.error.message,
                refusal: groundForDocumentOpRefusal(id.error.reason)
              });
            const commentContent = admittedComment?.content ?? canonicalCommentBody(nextDocument, comment.text, commentLease);
            const commented = compileCanonicalComments({
              document: nextDocument,
              idLease,
              command: {
                type: "create",
                comment: {
                  id: id.value,
                  author: options.author ?? "AI",
                  date,
                  done: false,
                  content: commentContent,
                  ...proposedBy
                },
                anchor: firstAdded?.paraId === undefined || lastAdded?.paraId === undefined ? { kind: "point", at: comment.to } : {
                  kind: "range",
                  from: {
                    story,
                    blockId: firstAdded.paraId,
                    offset: 0
                  },
                  to: {
                    story,
                    blockId: lastAdded.paraId,
                    offset: paragraphLength(lastAdded)
                  }
                }
              }
            });
            if (commented.isErr())
              return declined({
                reason: "unsupportedBlock",
                message: commented.error.message,
                refusal: commented.error.ground
              });
            nextDocument = commented.value.document;
            operationOps.push(...commented.value.ops);
            commentId = id.value;
            commentAllocation = { id: id.value, content: commentContent };
            break;
          }
          const anchorIn = (current) => findCommentAnchorParagraph({
            document: current,
            story,
            blockId: comment.from.blockId
          });
          const before = anchorIn(sourceDocument);
          const after = anchorIn(nextDocument);
          if (id.isErr())
            return declined({
              reason: "unsupportedBlock",
              message: id.error.message,
              refusal: groundForDocumentOpRefusal(id.error.reason)
            });
          if (before === undefined || after === undefined)
            return declined({
              reason: "missingBlock",
              message: "The comment anchor no longer exists.",
              refusal: STALE
            });
          const changed = batch.mode === "direct" ? undefined : revisionSpan(after.content, new Set(compiled.value.revisions));
          const from = changed === undefined ? shift(comment.from) : {
            story: comment.from.story,
            blockId: comment.from.blockId,
            offset: changed.from
          };
          const to = changed === undefined ? {
            ...comment.to,
            offset: shift(comment.to).offset + paragraphLength(after) - paragraphLength(before)
          } : {
            story: comment.from.story,
            blockId: comment.from.blockId,
            offset: changed.to
          };
          const commentContent = admittedComment?.content ?? canonicalCommentBody(nextDocument, comment.text, commentLease);
          const commented = compileCanonicalComments({
            document: nextDocument,
            idLease,
            command: {
              type: "create",
              comment: {
                id: id.value,
                author: options.author ?? "AI",
                date,
                done: false,
                content: commentContent,
                ...proposedBy
              },
              anchor: to.offset === from.offset ? { kind: "point", at: from } : { kind: "range", from, to }
            }
          });
          if (commented.isErr())
            return declined({
              reason: "unsupportedBlock",
              message: commented.error.message,
              refusal: commented.error.ground
            });
          nextDocument = commented.value.document;
          operationOps.push(...commented.value.ops);
          commentId = id.value;
          commentAllocation = { id: id.value, content: commentContent };
          break;
        }
        default: {
          const unreachable = resolvedOperation;
          panic(`Unknown resolved operation ${unreachable}`);
        }
      }
      if (batch.mode === "direct" && resolvedOperation.retireCommentIds !== undefined) {
        for (const id of resolvedOperation.retireCommentIds) {
          if (!(nextDocument.package.document.comments ?? []).some((comment) => comment.id === id))
            continue;
          const compiledRetirement = compileCanonicalComments({
            document: nextDocument,
            idLease,
            command: { type: "delete", id }
          });
          if (compiledRetirement.isErr())
            return declined({
              reason: "unsupportedBlock",
              message: compiledRetirement.error.message,
              refusal: compiledRetirement.error.ground
            });
          nextDocument = compiledRetirement.value.document;
          operationOps.push(...compiledRetirement.value.ops);
        }
      }
      const mergeAlreadySatisfied = batch.mode === "tracked-changes" && joining.separator === "omittedBeforeTable";
      if (operationOps.length === 0 && !mergeAlreadySatisfied) {
        return declined({ reason: "noopOperation" });
      }
      const locked = lockViolationBetween({
        before: sourceDocument,
        after: nextDocument,
        admission: lockAdmission
      });
      if (locked !== null) {
        return declined({
          reason: CONTENT_CONTROL_LOCK,
          message: `Refused: ${lockedControlMessage(locked)}`
        });
      }
      return {
        type: "prepared",
        retiredCommentIds: batch.mode === "direct" ? [] : [
          ...new Set([
            ...commentsRetiredBetween(sourceDocument, nextDocument),
            ...resolvedOperation.retireCommentIds ?? []
          ])
        ],
        intents: mappedIntents,
        document: nextDocument,
        ops: withHeadings === sourceDocument ? operationOps : [
          packageResourcesOpOf({
            before: sourceDocument,
            after: withHeadings
          }),
          ...operationOps
        ],
        nextRevisionId: Math.max(compiled.value.nextRevisionId, (commentId ?? -1) + 1),
        revisionIds: [...compiled.value.revisions, ...compiled.value.folded],
        absorbed: compiled.value.absorbed,
        commentId,
        suggestionId,
        allocations: compiled.value.allocations,
        commentAllocation,
        verifiedOperation: compiled.value.verifiedOperation
      };
    };
    const declinedAsRun = new Set;
    const commitOperation = (resolvedOperation, prepared) => {
      const { operation, normalizations: adjustments } = resolvedOperation;
      if (prepared.type === "declined") {
        if (prepared.refusal !== undefined)
          refusals.set(operation.id, prepared.refusal);
        skip(operation.id, prepared.reason, prepared.message);
        declinedAsRun.add(operation.id);
        return;
      }
      recordAbsorptions(committedSurvivors, operation, prepared.absorbed, document);
      recordInsertedParagraphs(committedSurvivors, operation, prepared.ops);
      const { commentId, suggestionId, revisionIds, retiredCommentIds } = prepared;
      normalizations.push(...adjustments);
      recordColumnInsertion(resolvedOperation, insertedColumnCounts);
      document = prepared.document;
      ops.push(...prepared.ops);
      if (reuseStaging)
        reuseStaging = prepared.verifiedOperation !== undefined && operationStaging.append(prepared.verifiedOperation);
      nextRevisionId = Math.max(nextRevisionId, prepared.nextRevisionId);
      const revisionId = primaryRevisionId({
        operation,
        intents: prepared.intents,
        document: prepared.document,
        revisionIds
      });
      const joined = batch.mode === "direct" ? joinedParagraphsOf(operation.type, prepared.intents) : undefined;
      appliedById.set(operation.id, {
        id: operation.id,
        ...commentId === undefined ? {} : { commentId },
        ...joined === undefined ? {} : { paragraphIdentity: joined },
        ...revisionId === undefined ? {} : { revisionId, revisionIds },
        ...suggestionId === undefined ? {} : { suggestionId },
        ...retiredCommentIds.length === 0 ? {} : { retiredCommentIds }
      });
    };
    const inputOrder = new Map(batch.operations.map(({ id }, index) => [id, index]));
    const batchRemovedBlockIds = new Set(resolved.flatMap(({ operation, keepsTablesApart }) => {
      if (operation.type !== "deleteBlock")
        return [];
      if (batch.mode === "direct")
        return keepsTablesApart === true ? [] : [operation.blockId];
      const located = locateParagraphThroughTextBoxes(beforeBatch, story, operation.blockId);
      return operation.moveId === undefined && takenBackWhole({
        paragraph: located?.blocks[located.index],
        author: options.author ?? "AI",
        suggestionId: suggestionIdOf(batch.mode, operation)
      }) ? [operation.blockId] : [];
    }));
    const orderOf = ({ operation }) => {
      const order = inputOrder.get(operation.id);
      if (order === undefined)
        panic("A resolved insertion lost its batch order.");
      return order;
    };
    const placementOrderOf = (member) => member.besideDeletion === true && placesBlock(member.operation) && placementSide(member.operation) === "after" ? orderOf(member) - batch.operations.length : orderOf(member);
    const gaps = new Map;
    const joinedLandings = new Map;
    const sourceGapOf = new Map;
    for (const member of executionOrder) {
      if (!placesBlock(member.operation))
        continue;
      const place = canonicalInsertionGap({
        operation: member.operation,
        intents: member.intents,
        projection: projected.value,
        landedEarlier: besideDeletions.blocksLandedEarlier(member.operation.id)
      });
      if (place === undefined)
        panic("A resolved block insertion lost its placement.");
      sourceGapOf.set(member, place.gap);
      const { joinsGap } = place;
      const joined = joinsGap === undefined ? undefined : gaps.get(joinsGap);
      const gap = joinsGap !== undefined && joined !== undefined && joined.every(({ operation }) => placesBlock(operation) && placesTable(operation)) ? joinsGap : place.gap;
      if (gap !== place.landing)
        joinedLandings.set(place.landing, gap);
      const members = gaps.get(gap) ?? [];
      members.push(member);
      gaps.set(gap, members);
    }
    const indices = new Map(executionOrder.map((member, index) => [member, index]));
    for (const [landedAt, joinedGap] of joinedLandings) {
      const startingThere = gaps.get(landedAt);
      const joined = gaps.get(joinedGap);
      if (startingThere === undefined || joined === undefined)
        continue;
      gaps.delete(landedAt);
      gaps.set(joinedGap, [...joined, ...startingThere].toSorted((left, right) => (indices.get(left) ?? 0) - (indices.get(right) ?? 0)));
    }
    const intervals = [];
    const groupOf = new Map;
    for (const members of gaps.values()) {
      if (members.length < 2)
        continue;
      const first = members.at(0), last = members.at(-1);
      const from = first === undefined ? undefined : indices.get(first);
      const to = last === undefined ? undefined : indices.get(last);
      if (from === undefined || to === undefined)
        panic("An insertion group lost its execution interval.");
      intervals.push({ first: from, last: to });
      for (const member of members)
        groupOf.set(member, members);
    }
    const merged = [];
    for (const interval of intervals.toSorted((left, right) => left.first - right.first)) {
      const previous = merged.at(-1);
      if (previous !== undefined && interval.first <= previous.last)
        previous.last = Math.max(previous.last, interval.last);
      else
        merged.push({ ...interval });
    }
    const alreadyInReplayOrder = (window) => {
      const first = window.at(0);
      const initial = first?.intents.at(0);
      if (first === undefined || initial?.type !== "insertParagraphs" || initial.at.type !== "before" && initial.at.type !== "after")
        return false;
      const group = groupOf.get(first);
      if (group?.length !== window.length)
        return false;
      const { type: side, blockId } = initial.at;
      const { at: replayAt } = gapAnchorBeforeFollower({
        anchor: { type: "paragraph", at: initial.at },
        projection: projected.value,
        removed: (id) => batchRemovedBlockIds.has(id)
      });
      if (replayAt.type !== side || replayAt.blockId !== blockId)
        return false;
      let previousOrder;
      for (const member of window) {
        const { operation, intents } = member;
        const intent = intents.at(0);
        if (groupOf.get(member) !== group || member.type !== "plain" || !isBlockInsertion(operation) || operation.moveId !== undefined || intents.length !== 1 || intent?.type !== "insertParagraphs" || intent.move !== undefined || intent.newList !== undefined || intent.at.type !== side || intent.at.blockId !== blockId)
          return false;
        const order = placementOrderOf(member);
        if (previousOrder !== undefined && (side === "before" ? order <= previousOrder : order >= previousOrder))
          return false;
        previousOrder = order;
      }
      return true;
    };
    const replayAnchorOf = (first) => {
      const place = canonicalInsertionGap({
        operation: first.operation,
        intents: first.intents,
        projection: projected.value
      }) ?? panic("An admitted insertion lost its source placement.");
      const removed = (id) => batchRemovedBlockIds.has(id) || locateParagraphThroughTextBoxes(document, story, id) === undefined;
      const lowered = tableSideAsParagraph(place.anchor, projected.value);
      return gapAnchorBeforeFollower({
        anchor: lowered.type === "paragraph" && removed(lowered.at.blockId) ? place.anchor : lowered,
        projection: projected.value,
        removed
      });
    };
    const windows = new Map;
    for (const interval of merged) {
      const first = executionOrder.at(interval.first);
      if (first === undefined)
        panic("An insertion window lost its first operation.");
      const window = executionOrder.slice(interval.first, interval.last + 1);
      if (batchLease === undefined && batch.mode !== "suggested" && alreadyInReplayOrder(window))
        continue;
      windows.set(first, window);
    }
    const completed = new Set;
    for (const resolvedOperation of executionOrder) {
      if (completed.has(resolvedOperation.operation.id))
        continue;
      if (resolvedOperation.plan.address.type !== "annotation")
        annotated ??= document;
      const window = windows.get(resolvedOperation);
      if (window === undefined) {
        commitOperation(resolvedOperation, prepareOperation({
          document,
          resolvedOperation,
          nextRevisionId,
          columnInsertions: insertedColumnCounts,
          ...reuseStaging ? { verifyOperation: operationStaging.apply } : {}
        }));
        continue;
      }
      const admitted = [];
      const declinedMembers = [];
      const admissionColumns = new Map(insertedColumnCounts);
      let admissionDocument = document;
      let admissionRevisionId = nextRevisionId;
      let admissionCensus = batchLease === undefined ? { type: "paragraphs", ids: undefined } : { type: "package" };
      const rejectParagraphWindow = () => {
        if (batchLease !== undefined)
          return "lease";
        if (batch.mode === "suggested")
          return "suggestion";
        if (!window.every(isPlainInsertion))
          return "windowShape";
        return;
      };
      const paragraphWindowRejection = rejectParagraphWindow();
      const cursor = startParagraphAdmissionCursor(paragraphWindowRejection);
      const admissionSurvivors = copySurvivors(committedSurvivors);
      for (const member of window) {
        completed.add(member.operation.id);
        const admissionOptions = {
          document: admissionDocument,
          columnInsertions: admissionColumns,
          resolvedOperation: member,
          nextRevisionId: admissionRevisionId,
          survivors: admissionSurvivors
        };
        const nextLease = cursor.nextLease();
        let prepared = prepareOperation({
          ...admissionOptions,
          ...nextLease.type === "bounded" ? { paragraphAllocationLease: nextLease.lease } : {}
        });
        if (nextLease.type === "bounded" && prepared.type === "declined")
          prepared = prepareOperation(admissionOptions);
        const group = groupOf.get(member);
        const lead = group === undefined ? undefined : admitted.find((entry) => groupOf.get(entry.resolvedOperation) === group)?.resolvedOperation;
        if (prepared.type === "declined" && prepared.reason === "pendingParagraphMarkDeletion" && lead !== undefined) {
          const replayed = prepareOperation({
            ...admissionOptions,
            resolvedOperation: {
              ...member,
              intents: placeInsertionIntents({
                intents: member.intents,
                anchor: replayAnchorOf(lead),
                placement: "following"
              })
            }
          });
          if (replayed.type !== "declined")
            prepared = replayed;
        }
        if (prepared.type === "declined") {
          declinedMembers.push({ resolvedOperation: member, prepared });
          continue;
        }
        recordColumnInsertion(member, admissionColumns);
        const paragraphs = admissionCensus.type === "paragraphs" ? plainInsertedParagraphIds(prepared.ops) : undefined;
        cursor.commit(paragraphs);
        let ids;
        if (admissionCensus.type === "paragraphs" && paragraphs !== undefined) {
          admissionCensus.ids ??= new Set(leasedIdCensus(admissionDocument).paragraph);
          ids = [];
          for (const id of paragraphs) {
            if (admissionCensus.ids.has(id))
              continue;
            admissionCensus.ids.add(id);
            ids.push({ kind: ID_LEASE_KINDS.PARAGRAPH, id });
          }
        } else {
          ids = introducedDocumentIds({
            before: admissionDocument,
            after: prepared.document
          });
          admissionCensus = { type: "package" };
        }
        admitted.push({
          resolvedOperation: member,
          firstRevisionId: admissionRevisionId,
          allocations: prepared.allocations,
          ops: prepared.ops,
          commentAllocation: prepared.commentAllocation,
          ids
        });
        recordAbsorptions(admissionSurvivors, member.operation, prepared.absorbed, admissionDocument);
        recordInsertedParagraphs(admissionSurvivors, member.operation, prepared.ops);
        admissionDocument = prepared.document;
        admissionRevisionId = prepared.nextRevisionId;
      }
      const admissionOf = new Map(admitted.map((member) => [member.resolvedOperation, member]));
      const ordered = [];
      const scheduled = new Set;
      for (const member of admitted) {
        if (scheduled.has(member.resolvedOperation))
          continue;
        const group = groupOf.get(member.resolvedOperation);
        const partners = group === undefined ? [] : group.flatMap((sourceMember) => {
          const admission = admissionOf.get(sourceMember);
          return admission === undefined ? [] : [admission];
        });
        const first = partners.at(0);
        if (first === undefined || partners.length === 1) {
          scheduled.add(member.resolvedOperation);
          ordered.push({ member, operation: member.resolvedOperation });
          continue;
        }
        const anchor = replayAnchorOf(first.resolvedOperation);
        const placed = partners.toSorted((left, right) => {
          const leftGap = sourceGapOf.get(left.resolvedOperation) ?? panic("An insertion group lost its source gap.");
          const rightGap = sourceGapOf.get(right.resolvedOperation) ?? panic("An insertion group lost its source gap.");
          return (leftGap - rightGap || placementOrderOf(left.resolvedOperation) - placementOrderOf(right.resolvedOperation)) * (anchor.at.type === "before" ? 1 : -1);
        });
        for (const [index, partner] of placed.entries()) {
          scheduled.add(partner.resolvedOperation);
          ordered.push({
            member: partner,
            operation: {
              ...partner.resolvedOperation,
              intents: placeInsertionIntents({
                intents: partner.resolvedOperation.intents,
                anchor,
                placement: index === 0 ? "first" : "following"
              })
            }
          });
        }
      }
      const paragraphRejection = paragraphWindowRejection ?? (ordered.every(({ operation }) => isPlainInsertion(operation)) ? undefined : "windowShape");
      const paragraphReplay = planReplayParagraphIds(paragraphRejection, paragraphRejection === undefined ? ordered.map(({ member, operation }) => ({
        id: operation.operation.id,
        ops: member.ops,
        ids: member.ids
      })) : []);
      for (const declinedMember of declinedMembers)
        commitOperation(declinedMember.resolvedOperation, declinedMember.prepared);
      for (const { member, operation: replayOperation } of ordered) {
        const idLease = batchLease === undefined ? undefined : insertionMemberIdLease({
          lease: batchLease,
          siblings: admitted.filter((other) => other !== member).map(({ ids }) => ids)
        });
        let reservedBlockIds = session.reservedBlockIds;
        let paragraphAllocationLease;
        if (paragraphReplay.type === "admitted") {
          paragraphAllocationLease = paragraphReplay.leases.get(replayOperation.operation.id);
          if (paragraphAllocationLease === undefined)
            panic("An insertion lost its paragraph lease.");
        } else {
          const reserved = new Set(session.reservedBlockIds);
          for (const other of admitted) {
            if (other === member)
              continue;
            for (const { kind, id } of other.ids) {
              if (kind === "paragraph")
                reserved.add(formatParaId(id));
            }
          }
          const droppedCarrier = droppedInsertionCarrier({
            admitted: member.resolvedOperation.intents,
            replayed: replayOperation.intents,
            ops: member.ops
          });
          if (droppedCarrier !== undefined)
            reserved.add(droppedCarrier);
          reservedBlockIds = reserved;
        }
        const replayOptions = {
          document,
          columnInsertions: insertedColumnCounts,
          resolvedOperation: replayOperation,
          nextRevisionId: member.firstRevisionId,
          reservedBlockIds,
          ...paragraphAllocationLease === undefined ? {} : { paragraphAllocationLease },
          ...reuseStaging ? { verifyOperation: operationStaging.apply } : {},
          ...member.commentAllocation === undefined ? {} : { commentAllocation: member.commentAllocation },
          ...idLease === undefined ? {} : { idLease }
        };
        let prepared = prepareOperation({
          ...replayOptions,
          allocations: member.allocations
        });
        if (prepared.type === "declined")
          prepared = prepareOperation({
            ...replayOptions,
            nextRevisionId: Math.max(nextRevisionId, admissionRevisionId)
          });
        if (prepared.type === "declined" && prepared.reason === "noopOperation" && replayOperation.operation.type === "deleteBlock") {
          commitOperation(replayOperation, prepared);
          continue;
        }
        if (prepared.type === "declined")
          panic(`Admitted insertion failed when ordered: ${prepared.message}`);
        commitOperation(replayOperation, prepared);
      }
      nextRevisionId = Math.max(nextRevisionId, admissionRevisionId);
    }
    const applyingHalves = new Map;
    for (const { operation } of resolved) {
      const moveId = blockMoveId(operation);
      if (moveId !== undefined && appliedById.has(operation.id))
        applyingHalves.set(moveId, (applyingHalves.get(moveId) ?? 0) + 1);
    }
    const orphaned = new Set([...pairedMoves].filter((moveId) => applyingHalves.get(moveId) === 1));
    if (orphaned.size > 0) {
      const orphanedMove = (operation) => {
        const moveId = blockMoveId(operation);
        return moveId !== undefined && orphaned.has(moveId);
      };
      const plain = this.apply({
        ...options,
        batch: {
          ...batch,
          operations: batch.operations.map((operation) => orphanedMove(operation) ? withoutMove(operation) : operation)
        }
      });
      const appliedIds = new Set(plain.applied.map(({ id }) => id));
      return {
        ...plain,
        normalizations: [
          ...plain.normalizations ?? [],
          ...batch.operations.flatMap((operation) => {
            const moveId = blockMoveId(operation);
            return moveId !== undefined && orphaned.has(moveId) && appliedIds.has(operation.id) ? [{ id: operation.id, code: "unpairedMove", moveId }] : [];
          })
        ]
      };
    }
    const declinedLayoutChanges = new Set(batch.atomic ? [] : batch.operations.flatMap((operation) => placesBlock(operation) && declinedAsRun.has(operation.id) || (operation.type === "deleteTable" || operation.type === "deleteTableRow" || operation.type === "insertTableRow") && !appliedById.has(operation.id) && besideDeletions.deleted.size > 0 ? [operation.id] : []));
    if (declinedLayoutChanges.size > 0 && batch.operations.some(({ type }) => type === "deleteBlock" || type === "mergeBlockWithNext")) {
      const rest = this.apply({
        ...options,
        batch: {
          ...batch,
          operations: batch.operations.filter(({ id }) => !declinedLayoutChanges.has(id))
        }
      });
      const declinedSkips = skipped.flatMap((failure) => {
        if (!declinedLayoutChanges.has(failure.id))
          return [];
        const canonicalRefusal = refusals.get(failure.id);
        return [canonicalRefusal ? { ...failure, canonicalRefusal } : failure];
      });
      const allSkipped = [...rest.skipped, ...declinedSkips].toSorted((left, right) => (inputOrder.get(left.id) ?? 0) - (inputOrder.get(right.id) ?? 0));
      return {
        ...rest,
        skipped: allSkipped,
        issues: getFolioDocumentOperationIssues(batch.operations, allSkipped),
        receipts: getFolioDocumentOperationReceiptsForStory({
          operations: batch.operations,
          applied: rest.applied,
          story: publicStory
        })
      };
    }
    if (batch.atomic && skipped.length > 0) {
      for (const { id } of appliedById.values())
        skip(id, "atomicBatchRejected");
      return result([], null);
    }
    if (ops.length === 0)
      return result(batch.operations.flatMap(({ id }) => appliedById.has(id) ? [{ id }] : []), null);
    const prepared = projected.value.selectionAt(state).andThen((selection) => reuseStaging ? operationStaging.prepare(state, selection) : operationStaging.prepareOps(state, ops, selection));
    if (prepared.isErr()) {
      const { reason, ground, message } = prepared.error;
      const skipReason = stagingRefusalReason(reason, ground);
      for (const { id } of appliedById.values()) {
        if (reason !== "noChange")
          refusals.set(id, ground);
        skip(id, skipReason, message);
      }
      return result([], null);
    }
    addJoinedParagraphReceipts({
      absorptions: prepared.value.touched.absorbed,
      operations: batch.operations,
      applied: appliedById
    });
    if (batch.mode === "direct") {
      const finalBody = findStoryBody(prepared.value.document, story);
      if (finalBody === undefined)
        panic("A committed public operation lost its story.");
      const finalIds = new Set(paragraphsThroughTextBoxes(prepared.value.document, story).map(({ paragraph }) => paragraph.paraId));
      for (const operation of batch.operations) {
        const entry = appliedById.get(operation.id);
        if (entry === undefined)
          continue;
        const identity = entry.paragraphIdentity;
        if (identity?.type === "joined") {
          if (finalIds.has(identity.retiredBlockId) && finalIds.has(identity.blockId))
            entry.paragraphIdentity = {
              type: "retained",
              blockId: identity.blockId
            };
          continue;
        }
        if (operation.type === "deleteBlock" && finalIds.has(operation.blockId))
          entry.paragraphIdentity = {
            type: "retained",
            blockId: operation.blockId
          };
      }
    } else if (batch.mode !== "suggested") {
      const trackedOperations = [...appliedById.values()];
      const originalDocument = readModel(session.document);
      const review = createCanonicalBatchReview({
        story,
        admission: lockAdmission,
        before: { document: originalDocument, projection: state.doc },
        after: {
          document: prepared.value.document,
          projection: prepared.value.projection.doc
        }
      });
      addRetiredCommentReceipts({
        before: state,
        after: prepared.value.projection.doc,
        applied: trackedOperations,
        operations: batch.operations.filter((operation) => operation.type !== "deleteBlock" || operation.moveId === undefined || !pairedMoves.has(operation.moveId)),
        sourceRanges: new Map(resolved.flatMap(({ operation, deletionSpans }) => deletionSpans === undefined ? [] : [[operation.id, deletionSpans]])),
        acceptedCommentIds: review.acceptedCommentIds
      });
      const message = canonicalTrackedBatchFidelityError({
        review,
        createdCommentIds: new Set(trackedOperations.flatMap(({ commentId }) => commentId === undefined ? [] : [commentId])),
        retiredCommentIds: trackedOperations.flatMap(({ retiredCommentIds }) => retiredCommentIds ?? [])
      });
      if (message !== null) {
        for (const { id } of trackedOperations)
          skip(id, "invalidResult", message);
        return result([], null, "refused");
      }
    }
    keepStandingRevisionReceipts({
      document: prepared.value.document,
      applied: appliedById
    });
    const applied = batch.operations.flatMap(({ id }) => {
      const entry = appliedById.get(id);
      if (entry === undefined)
        return [];
      return [
        batch.dryRun ? {
          id,
          ...entry.paragraphIdentity === undefined ? {} : { paragraphIdentity: entry.paragraphIdentity },
          ...entry.retiredCommentIds === undefined ? {} : { retiredCommentIds: entry.retiredCommentIds }
        } : entry
      ];
    });
    if (batch.dryRun)
      return result(applied, null);
    const startVersion = session.version;
    if (!this.options.publish(prepared.value)) {
      for (const { id } of applied)
        skip(id, "documentNotEditable");
      return result([], null);
    }
    const handle = {
      type: "documentOperationUndo",
      id: `canonical-${this.handleNamespace}-${String(this.nextHandle++)}`
    };
    this.handles.push({
      handle,
      version: session.version,
      startVersion,
      story
    });
    const excess = this.handles.length - this.options.undoLimit;
    if (excess > 0)
      this.handles.splice(0, excess);
    return result(applied, handle);
  }
  undo(handle) {
    const index = this.handles.findIndex(({ handle: existing }) => existing.id === handle.id && existing.type === handle.type);
    if (index < 0)
      return {
        status: "rejected",
        undoHandle: handle,
        reason: "unknownHandle"
      };
    if (index !== this.handles.length - 1)
      return { status: "rejected", undoHandle: handle, reason: "notLatest" };
    const entry = this.handles.at(-1);
    const { session } = this.options;
    if (!entry || entry.version !== session.version)
      return {
        status: "rejected",
        undoHandle: handle,
        reason: "documentChanged"
      };
    const state = this.options.getState(entry.story);
    if (!state)
      return {
        status: "rejected",
        undoHandle: handle,
        reason: "storyUnavailable"
      };
    const prepared = session.prepareUndo(state, entry.story);
    if (prepared.isErr())
      return {
        status: "rejected",
        undoHandle: handle,
        reason: "inverseRefused",
        message: prepared.error.message
      };
    if (!this.options.publish(prepared.value))
      return {
        status: "rejected",
        undoHandle: handle,
        reason: "documentNotEditable"
      };
    this.handles.pop();
    const previous = this.handles.at(-1);
    if (previous && previous.version === entry.startVersion)
      previous.version = session.version;
    return { status: "undone", undoHandle: handle };
  }
  resolveBlockDeletion({
    operation,
    paragraph,
    projection,
    projectionStory,
    doc,
    tracked,
    suggested,
    gainsFollower,
    keepsTablesApart,
    followsInsertedTable,
    keepsSectionMark,
    followsInsertedParagraph,
    precedesInsertedTable,
    bordersRemovedTable,
    precedesRemovedTable,
    batchRemovesTable,
    previousGainsFollower,
    blockBeforeJoin,
    tableBeforeGainsFollower,
    endsOnceAccepted,
    deletedRun,
    refusal
  }) {
    if (operation.comment !== undefined && !tracked)
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    if (tracked && goesWholeOnAcceptance(paragraph.node))
      return refusal("noopOperation");
    const end = paragraph.start + paragraph.node.content.size;
    const afterPosition = doc.resolve(positionAfter(paragraph, doc));
    const after = afterPosition.nodeAfter;
    const before = nodeBeforeBoundaries(doc.resolve(paragraph.start - 1));
    const neighbour = (node) => {
      const id = node?.attrs["paraId"];
      return node?.type.name === "paragraph" && typeof id === "string" ? projection.paragraph(id) : undefined;
    };
    const following = nodePastBoundaries(afterPosition);
    const next = neighbour(following);
    const previous = followsInsertedTable ? undefined : neighbour(before);
    const pastPendingTables = followsInsertedTable ? undefined : neighbour(paragraphPastPendingTables(doc.resolve(paragraph.start - 1), batchRemovesTable));
    const pastDeletedTables = followsInsertedTable ? undefined : neighbour(paragraphPastTables(doc.resolve(paragraph.start - 1), batchRemovesTable));
    const commentFrom = projection.addressAt(paragraph.start);
    const commentTo = projection.addressAt(end);
    if (commentFrom.isErr() || commentTo.isErr())
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    const endsSectionBeforeRemovedTable = precedesRemovedTable && paragraph.node.attrs["_sectionProperties"] != null && operation.moveId === undefined;
    const joinsIntoSectionMark = keepsSectionMark && !keepsTablesApart && (followsInsertedParagraph || previous !== undefined && (previousGainsFollower || previous.node.attrs["_sectionProperties"] == null));
    const keepsSectionBreakBeforeBlock = tracked && joinsIntoSectionMark;
    const staysForSectionMark = keepsSectionMark && !followsInsertedParagraph && (followsInsertedTable || before !== null && before.type.name !== "paragraph");
    const tracking = (resolved) => Result.ok({
      ...operation.comment === undefined ? { type: "plain", operation, ...resolved } : {
        type: "commented",
        operation,
        comment: {
          text: operation.comment.text,
          from: commentFrom.value,
          to: commentTo.value
        },
        ...resolved
      },
      ...joinsIntoSectionMark ? { keepsSectionBreak: true } : {}
    });
    if (joinsIntoSectionMark && previous === undefined)
      return tracking({
        intents: [
          {
            type: "deleteParagraphs",
            story: projectionStory,
            blockIds: [paragraph.blockId]
          }
        ],
        normalizations: [],
        from: paragraph.start,
        to: end,
        followsTableInsertion: true
      });
    if (operation.moveId === undefined && !gainsFollower && (keepsTablesApart || tracked && staysForSectionMark || tracked && !keepsSectionBreakBeforeBlock && (after?.type.name === "table" || precedesInsertedTable) && isInsertedPPrMark(paragraph.node.attrs["pPrMark"]) && holdsOriginalWords(paragraph.node))) {
      const start = paragraph.start;
      if (start === end)
        return refusal("noopOperation");
      const from = projection.addressAt(start);
      const to = projection.addressAt(end);
      if (from.isErr() || to.isErr())
        return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
      return tracking({
        intents: [
          { type: "replaceText", from: from.value, to: to.value, text: "" }
        ],
        normalizations: [],
        from: start,
        to: end,
        ...keepsTablesApart ? { keepsTablesApart: true } : {}
      });
    }
    const deletesFinalJoin = after === null && tracked && !suggested && previous?.source.pPrMark?.kind === "del" && !isDeletedPPrMark(paragraph.node.attrs["pPrMark"]);
    if (!keepsSectionBreakBeforeBlock && (next !== undefined || gainsFollower || deletesFinalJoin || endsSectionBeforeRemovedTable || tracked && (after !== null || operation.moveId !== undefined))) {
      const intents = [
        {
          type: "deleteParagraphs",
          story: projectionStory,
          blockIds: [paragraph.blockId]
        }
      ];
      const retiresBefore = tracked && (operation.moveId !== undefined && next === undefined && after === null || endsOnceAccepted || deletesFinalJoin) && !gainsFollower && previous !== undefined;
      const retiresRun = retiresBefore && !noDeletedRunBefore(deletedRun);
      let from = paragraph.start;
      if (retiresRun)
        from = deletedRun.type === "bounded" || deletedRun.type === "pastTables" ? deletedRun.claimFrom : previous.start;
      else if (previousGainsFollower && (deletesFinalJoin || retiresBefore && endsOnceAccepted))
        from = neighbour(blockBeforeJoin)?.start ?? paragraph.start;
      const runCarrier = retiresRun && (deletedRun.type === "kept" || deletedRun.type === "runStart") ? deletedRun.type : undefined;
      return tracking({
        intents,
        normalizations: [],
        from,
        to: end,
        ...runCarrier === undefined ? {} : {
          retiresRunBreak: {
            carrier: runCarrier,
            block: paragraph.start - 1
          }
        },
        ...after === null && !gainsFollower ? {} : { removesParagraphBeforeBlock: true },
        ...!tracked && next !== undefined && !gainsFollower ? { mayEndContainer: true } : {}
      });
    }
    let range;
    if (!tracked) {
      const blockBefore = nodeBeforeBoundaries(doc.resolve(paragraph.start - 1));
      const betweenTables = blockBefore?.type.name === "table" && nodePastBoundaries(doc.resolve(end + 1))?.type.name === "table";
      if (after !== null && !joinsIntoSectionMark && (!followsInsertedTable || precedesRemovedTable) && (blockBefore === null || (!betweenTables || bordersRemovedTable) && (paragraph.node.attrs["_sectionProperties"] == null || previous?.node.attrs["_sectionProperties"] != null)))
        return tracking({
          intents: [
            {
              type: "deleteParagraphs",
              story: projectionStory,
              blockIds: [paragraph.blockId]
            }
          ],
          normalizations: [],
          from: paragraph.start,
          to: end,
          removesParagraphBeforeBlock: true
        });
      const own = (from, to) => {
        const start = projection.addressAt(from);
        const stop = projection.addressAt(to);
        return start.isErr() || stop.isErr() ? refusal("unsupportedBlock", undefined, INVALID_REQUEST) : Result.ok(from === to ? [] : [
          {
            type: "replaceText",
            from: start.value,
            to: stop.value,
            text: ""
          }
        ]);
      };
      if (previous === undefined && after === null && tableBeforeGainsFollower)
        return tracking({
          intents: [
            {
              type: "deleteParagraphs",
              story: projectionStory,
              blockIds: [paragraph.blockId]
            }
          ],
          normalizations: [],
          from: paragraph.start,
          to: end,
          mayEndContainer: true,
          followsTableInsertion: true
        });
      const markerWithoutText = after === null && previous !== undefined && projectionStory !== OP_STORIES.MAIN && (projectionStory.kind === "footnote" || projectionStory.kind === "endnote") && !paragraphHoldsContent(paragraph.source);
      const cleared = markerWithoutText ? Result.ok([]) : own(paragraph.start, end);
      if (cleared.isErr())
        return cleared;
      const intents = [...cleared.value];
      const joined = deletedRun.type === "pastTables" ? projection.paragraphStartingAt(deletedRun.claimFrom - 1) : pastDeletedTables;
      if ((previous === undefined || deletedRun.type === "pastTables") && after === null && joined !== undefined && operation.moveId === undefined) {
        intents.push({
          type: "joinParagraphs",
          story: projectionStory,
          blockId: joined.blockId,
          nextBlockId: paragraph.blockId,
          survivor: directJoinSurvivor({ laterMarkRemains: true })
        });
        return tracking({
          intents,
          normalizations: [],
          from: joined.start,
          to: end
        });
      }
      const collapsesRunStart = previous !== undefined && deletedRun.type === "runStart";
      if (previous !== undefined)
        intents.push({
          type: "joinParagraphs",
          story: projectionStory,
          blockId: previous.blockId,
          nextBlockId: paragraph.blockId,
          survivor: directJoinSurvivor({
            laterMarkRemains: after === null || paragraph.node.attrs["_sectionProperties"] != null
          })
        });
      if (intents.length === 0)
        return refusal("noopOperation");
      let joinOrder = {};
      if (collapsesRunStart)
        joinOrder = { collapsesRunStart: true };
      else if (previous !== undefined && deletedRun.type === "bounded")
        joinOrder = { from: deletedRun.claimFrom };
      else if (previous !== undefined && previousGainsFollower)
        joinOrder = { joinsParagraphBefore: true };
      return Result.ok({
        type: "plain",
        operation,
        intents,
        normalizations: [],
        from: previous === undefined ? paragraph.start : previous.start,
        to: end,
        ...joinOrder,
        ...joinsIntoSectionMark ? { keepsSectionBreak: true } : {}
      });
    } else if (deletedRun.type === "pastTables" || previous !== undefined && deletedRun.type === "bounded") {
      return tracking({
        intents: [
          {
            type: "deleteParagraphs",
            story: projectionStory,
            blockIds: [paragraph.blockId]
          }
        ],
        normalizations: [],
        from: deletedRun.claimFrom,
        to: end
      });
    } else if (previous !== undefined && (deletedRun.type === "kept" || deletedRun.type === "runStart")) {
      return tracking({
        intents: [
          {
            type: "deleteParagraphs",
            story: projectionStory,
            blockIds: [paragraph.blockId]
          }
        ],
        normalizations: [],
        from: previous.start,
        to: end,
        retiresRunBreak: {
          carrier: deletedRun.type,
          block: paragraph.start - 1
        }
      });
    } else if (previous !== undefined) {
      let retiring = previous;
      for (;; ) {
        if (!markGoesWhenAccepted(retiring.node.attrs["pPrMark"]) || paragraphContentOf(retiring.node, "accepted"))
          break;
        const earlier = neighbour(nodeBeforeBoundaries(doc.resolve(retiring.start - 1)));
        if (earlier === undefined)
          break;
        retiring = earlier;
      }
      const boundariesBefore = doc.resolve(paragraph.start - 1).nodeBefore !== before;
      if (retiring !== previous || boundariesBefore && !keepsSectionBreakBeforeBlock)
        return tracking({
          intents: [
            {
              type: "deleteParagraphs",
              story: projectionStory,
              blockIds: [paragraph.blockId]
            }
          ],
          normalizations: [],
          from: retiring.start,
          to: end
        });
      range = {
        from: previous.start + previous.node.content.size,
        to: end
      };
      if (previousGainsFollower && noDeletedRunBefore(deletedRun)) {
        const from = projection.addressAt(range.from);
        const to = projection.addressAt(end);
        if (from.isErr() || to.isErr())
          return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
        return tracking({
          intents: [
            { type: "replaceText", from: from.value, to: to.value, text: "" }
          ],
          normalizations: [],
          from: previous.start,
          to: end,
          retiresBreakBefore: true
        });
      }
    } else if (after === null && !gainsFollower && !tableBeforeGainsFollower && operation.moveId === undefined && pastPendingTables !== undefined && pastPendingTables.source.pPrMark === undefined && pastPendingTables.source.sectionProperties === undefined)
      return tracking({
        intents: [
          {
            type: "deleteParagraphs",
            story: projectionStory,
            blockIds: [paragraph.blockId]
          }
        ],
        normalizations: [],
        from: pastPendingTables.start,
        to: end
      });
    else {
      if (after === null && tableBeforeGainsFollower) {
        const from = projection.addressAt(paragraph.start);
        const to = projection.addressAt(end);
        if (from.isErr() || to.isErr())
          return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
        return tracking({
          intents: [
            { type: "replaceText", from: from.value, to: to.value, text: "" }
          ],
          normalizations: [],
          from: paragraph.start,
          to: end,
          retiresBreakBefore: true,
          followsTableInsertion: true
        });
      }
      if (after === null && !gainsFollower && operation.moveId === undefined && pastPendingTables !== undefined) {
        const from = projection.addressAt(paragraph.start);
        const to = projection.addressAt(end);
        if (from.isErr() || to.isErr())
          return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
        return tracking({
          intents: [
            { type: "replaceText", from: from.value, to: to.value, text: "" }
          ],
          normalizations: [],
          from: pastPendingTables.start,
          to: end,
          retiresBreakBefore: true
        });
      }
      const start = paragraph.start;
      if (start === end)
        return refusal("noopOperation");
      range = { from: start, to: end };
    }
    const from = projection.addressAt(range.from);
    const to = projection.addressAt(range.to);
    if (from.isErr() || to.isErr())
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    const intents = [
      { type: "replaceText", from: from.value, to: to.value, text: "" }
    ];
    return tracking({
      intents,
      normalizations: [],
      from: Math.min(range.from, paragraph.start),
      to: Math.max(range.to, end)
    });
  }
  resolve(options) {
    const restated = this.restatedBesideEmptyControl(options);
    if (restated.isErr())
      return Result.err(restated.error);
    const { operation, listStart } = restated.value;
    return this.resolveOperation({
      ...options,
      operation,
      ...listStart === undefined ? {} : { listStart }
    });
  }
  restatedBesideEmptyControl({
    operation,
    options,
    state,
    story
  }) {
    const blockId = operation.type === "replaceRange" || operation.type === "formatRange" || operation.type === "commentOnRange" ? operation.range.blockId : operation.blockId;
    const anchor = Object.hasOwn(options.snapshot.anchors, blockId) ? options.snapshot.anchors[blockId] : undefined;
    const projection = this.options.session.projectStory(story);
    if (anchor === undefined || projection.isErr() || projection.value.paragraph(blockId) !== undefined)
      return Result.ok({ operation });
    const control = emptyControlOfFiller(state.doc, blockId);
    if (control === undefined)
      return Result.ok({ operation });
    const refusal = (reason, message, ground) => Result.err(new CanonicalPublicOperationResolutionError({
      reason,
      message: message ?? `The operation was refused: ${reason}.`,
      detail: message,
      ...ground === undefined ? {} : { ground }
    }));
    const fillerHash = hashFolioAIBlockContent("");
    if (operation.precondition && fillerHash !== operation.precondition.blockTextHash)
      return refusal("preconditionFailed");
    if (fillerHash !== anchor.textHash)
      return refusal("changedBlock");
    const beside = besideEmptyControl({
      operation,
      control,
      projection: projection.value
    });
    switch (beside.type) {
      case "refused":
        return refusal("unsupportedBlock", beside.message, INVALID_REQUEST);
      case "beside":
        return Result.ok({ operation: beside.operation });
      case "listStart":
        return Result.ok({
          operation: beside.operation,
          listStart: beside.listStart
        });
      default: {
        const unreachable = beside;
        return unreachable;
      }
    }
  }
  resolveOperation({
    operation,
    requestedInsertion,
    listStart,
    options,
    state,
    story,
    diff,
    tracked,
    suggested,
    mintList,
    besideDeletions,
    batchComments
  }) {
    const refusal = (reason, message, ground) => Result.err(new CanonicalPublicOperationResolutionError({
      reason,
      message: message ?? `The operation was refused: ${reason}.`,
      detail: message,
      ...ground === undefined ? {} : { ground }
    }));
    const skipAlike = (reason, message) => Result.err(new CanonicalPublicOperationResolutionError({
      reason,
      message,
      detail: message
    }));
    const notInTable = () => skipAlike("unsupportedBlock", "The block is not in a table.");
    switch (operation.type) {
      case "replaceInBlock":
      case "replaceRange":
      case "replaceBlock":
      case "splitBlock":
      case "formatRange":
      case "mergeBlockWithNext":
      case "commentOnRange":
      case "commentOnBlock":
      case "deleteBlock":
      case "setBlockParagraphProperties":
      case "insertAfterBlock":
      case "insertBeforeBlock":
      case "insertTable":
      case "insertSignatureTable":
      case "deleteTable":
      case "insertTableRow":
      case "deleteTableRow":
      case "insertTableColumn":
      case "deleteTableColumn":
      case "mergeTableCells":
      case "splitTableCell":
      case "deleteNote":
        break;
      default: {
        const unreachable = operation;
        return unreachable;
      }
    }
    const blockId = operation.type === "replaceRange" || operation.type === "formatRange" || operation.type === "commentOnRange" ? operation.range.blockId : operation.blockId;
    const anchor = Object.hasOwn(options.snapshot.anchors, blockId) ? options.snapshot.anchors[blockId] : undefined;
    const projection = this.options.session.projectStory(story);
    if (!anchor || projection.isErr())
      return refusal("missingBlock");
    const paragraph = projection.value.paragraph(blockId);
    if (!paragraph)
      return holdsParagraph(state.doc, blockId) ? refusal("unsupportedBlock", "The session has no address in this paragraph.", INVALID_REQUEST) : refusal("missingBlock");
    if ((operation.type === "insertTable" || operation.type === "insertSignatureTable") && !supportsTableInsertionMode(operation.type, options.batch.mode ?? "tracked-changes"))
      return refusal("unsupportedMode");
    const noteReferences = collectNoteReferenceLabels(state.doc);
    const clean = buildCleanBlockText(paragraph.node, paragraph.start - 1, {
      fieldResults: "text",
      noteReferences
    });
    const restyles = operation.type === "replaceBlock" && operation.styleId !== undefined && operation.styleId !== (paragraph.source.formatting?.styleId ?? null);
    const pendingRefusal = [
      pendingMarkEditOf(operation.type),
      ...restyles ? ["paragraphProperties"] : []
    ].map((edit) => pendingMarkEditRefusal({
      edit,
      doc: state.doc,
      paragraphPos: paragraph.start - 1,
      paragraph: paragraph.node,
      cleanText: clean.text
    })).find((refused) => refused !== undefined);
    if (pendingRefusal !== undefined)
      return Result.err(new CanonicalPublicOperationResolutionError({
        reason: pendingRefusal.reason,
        message: pendingRefusal.message ?? `The operation was refused: ${pendingRefusal.reason}.`,
        detail: pendingRefusal.message,
        ...pendingRefusal.canonicalRefusal === undefined ? {} : { ground: pendingRefusal.canonicalRefusal }
      }));
    const hash = hashFolioAIBlockContent(clean.text);
    if (operation.precondition && hash !== operation.precondition.blockTextHash)
      return refusal("preconditionFailed");
    if (hash !== anchor.textHash)
      return refusal("changedBlock");
    if (staysInAnchorCell({
      operation,
      doc: projection.value.doc,
      anchor: paragraph
    }) && inDeletedTablePart(projection.value.doc, paragraph.start - 1))
      return refusal("pendingDeletion", `The anchor's table row or cell is pending deletion, and a paragraph put in that cell goes with it once the deletion is accepted. Reject that deletion first, or put the paragraph beside the table with tablePlacement: "besideTable".`);
    const blockAfter = state.doc.resolve(positionAfter(paragraph, state.doc)).nodeAfter;
    const preservesRangeOrder = (source, after) => {
      if (tracked || after?.type.name !== "table")
        return false;
      const located = locateParagraphThroughTextBoxes(readModel(this.options.session.document), story, source.blockId);
      return located !== undefined && retainsBoundariesOnTableSideDeletion(located);
    };
    const followed = blockAfter?.type.name === "paragraph" && (tracked || !tableLandsAfter({
      paragraph,
      projection: projection.value,
      noteReferences,
      besideDeletions
    }));
    const gone = tracked && !suggested ? goneWholeBefore(state.doc, paragraph.start - 1) : [];
    const keptByMerge = new Set(options.batch.operations.flatMap((other) => other.type === "mergeBlockWithNext" && (other.separator ?? "") !== "" ? [other.blockId] : []));
    const goneStop = gone.findIndex((id) => keptByMerge.has(id) || besideDeletions.tables.after.has(id) || besideDeletions.paragraphsAfter.has(id));
    if (goneStop >= 0)
      gone.splice(goneStop);
    const opening = gone.some((id) => besideDeletions.deleted.has(id)) ? undefined : gone.at(-1);
    const joinStart = (opening === undefined ? undefined : projection.value.paragraph(opening)?.start) ?? paragraph.start;
    const blockBefore = nodeBeforeBoundaries(state.doc.resolve(joinStart - 1));
    const previousId = blockBefore?.type.name === "paragraph" ? blockBefore.attrs["paraId"] : undefined;
    const endsContainer = blockAfter === null || tracked && followersGoOnAcceptance(state.doc, positionAfter(paragraph, state.doc));
    const lastPutBefore = (before) => lastPutBetween({
      besideDeletions,
      before,
      blockId,
      opening,
      endsContainer,
      inputOrder: options.batch.operations
    });
    const batchRemovesTable = (block) => {
      if (besideDeletions.tables.deleted.size > 0 && tableParagraphIds(block).some((id) => besideDeletions.tables.deleted.has(id)))
        return true;
      const rows = besideDeletions.tables.deletedRows.get(block);
      if (rows === undefined)
        return false;
      return tracked ? tableGoes(block, { mode: "accept", deletedRows: rows }) : rows.size === block.childCount;
    };
    const tableWillBeRemoved = (block) => block.type.name === "table" && (tracked && tableGoes(block, { mode: "accept" }) || batchRemovesTable(block));
    const marksSectionEnd = (source) => {
      if (source.node.attrs["_sectionProperties"] == null)
        return false;
      const follower = nodePastBoundaries(state.doc.resolve(source.start - 1 + source.node.nodeSize));
      const firstAfter = besideDeletions.placedBeside(source.blockId).find((placed) => placementSide(placed) === "after");
      return follower !== null && follower.type.name !== "paragraph" && !tableWillBeRemoved(follower) && (firstAfter === undefined || placesTable(firstAfter));
    };
    const resolveDeletedPlacement = () => {
      let beforePos = joinStart - 1;
      for (let boundary = state.doc.resolve(beforePos).nodeBefore;boundary !== null && standsBesideBlocks(boundary); boundary = state.doc.resolve(beforePos).nodeBefore)
        beforePos -= boundary.nodeSize;
      let afterPos = positionAfter(paragraph, state.doc);
      let before = blockBefore;
      let after = blockAfter;
      const idOf = (block) => block?.type.name === "paragraph" ? block.attrs["paraId"] : undefined;
      const goesWithItsBreak = (block) => {
        const id = idOf(block);
        return typeof id === "string" && block.attrs["_sectionProperties"] == null && (goesWholeOnAcceptance(block) || markGoesWhenAccepted(block.attrs["pPrMark"]) && besideDeletions.deleted.has(id)) && besideDeletions.placedBeside(id).length === 0;
      };
      while (before !== null && (standsBesideBlocks(before) || tableWillBeRemoved(before) || goesWithItsBreak(before))) {
        beforePos -= before.nodeSize;
        before = state.doc.resolve(beforePos).nodeBefore;
      }
      while (after !== null && standsBesideBlocks(after)) {
        afterPos += after.nodeSize;
        after = state.doc.resolve(afterPos).nodeAfter;
      }
      while (after !== null && tableWillBeRemoved(after)) {
        const beyond = state.doc.resolve(afterPos + after.nodeSize).nodeAfter;
        if (!batchRemovesTable(after) && beyond?.type.name === "paragraph" && typeof beyond.attrs["paraId"] === "string" && besideDeletions.deleted.has(beyond.attrs["paraId"]))
          break;
        afterPos += after.nodeSize;
        after = beyond;
      }
      const tableOrOneBefore = (block) => {
        const settled = deletedRunFollowersOf(besideDeletions, tracked);
        const visited = [];
        const settle = (result) => {
          for (const id of visited)
            settled.set(id, result);
          return result;
        };
        let current = block;
        for (;; ) {
          if (current === null)
            return settle(false);
          if (current.type.name === "table")
            return settle(true);
          const id = idOf(current);
          if (typeof id !== "string")
            return settle(false);
          if (tableLandsBeside({
            blockId: id,
            side: "before",
            projection: projection.value,
            noteReferences,
            besideDeletions
          }))
            return settle(true);
          const deletedByBatch = besideDeletions.deleted.has(id);
          let addedMarkGoes = false;
          if (tracked && deletedByBatch && isInsertedPPrMark(current.attrs["pPrMark"])) {
            const located = locateParagraphThroughTextBoxes(readModel(this.options.session.document), story, id);
            const blocks = located?.blocks ?? [];
            const index = located?.index ?? -1;
            const sourceParagraph = blocks[index];
            const sourceFollowing = blocks[index + 1];
            addedMarkGoes = sourceFollowing?.type === "paragraph" || sourceFollowing?.type === "table" && !holdsOriginalWords(current) || addedMarkDeletedBeforeTable(sourceParagraph?.type === "paragraph" ? sourceParagraph : undefined, sourceFollowing, options.author ?? "AI");
          }
          const deletion = deletedByBatch ? projection.value.paragraph(id) : undefined;
          const goesWhole = tracked ? current.attrs["_sectionProperties"] == null && (goesWholeOnAcceptance(current) || deletedByBatch && (current.attrs["pPrMark"] == null || markGoesWhenAccepted(current.attrs["pPrMark"]) || addedMarkGoes)) : deletion !== undefined && !marksSectionEnd(deletion);
          if (!goesWhole)
            return settle(false);
          const known = settled.get(id);
          if (known !== undefined)
            return settle(known);
          visited.push(id);
          const beside = besideDeletions.placedBeside(id);
          if (beside.some((placed) => placementSide(placed) === "before"))
            return settle(false);
          const firstAfter = beside.find((placed) => placementSide(placed) === "after");
          if (firstAfter !== undefined)
            return settle(placesTable(firstAfter));
          const deleted = projection.value.paragraph(id);
          if (deleted === undefined)
            return settle(false);
          let pos = positionAfter(deleted, state.doc);
          current = state.doc.resolve(pos).nodeAfter;
          while (current !== null && (standsBesideBlocks(current) || tableWillBeRemoved(current))) {
            pos += current.nodeSize;
            current = state.doc.resolve(pos).nodeAfter;
          }
        }
      };
      const follower = followed ? "paragraph" : "block";
      const beforeId = idOf(before);
      const joinStopped = goneStop >= 0 || typeof beforeId === "string" && besideDeletions.paragraphsAfter.has(beforeId);
      const readsThroughJoin = after !== null && (!joinStopped || isInsertedPPrMark(paragraph.node.attrs["pPrMark"])) && before?.type.name === "paragraph" && isDeletedPPrMark(before.attrs["pPrMark"]) && paragraph.source.formatting === undefined;
      return deletedParagraphPlacement({
        beside: besideDeletions.placedBeside(blockId),
        lastBefore: lastPutBefore(readsThroughJoin ? undefined : beforeId),
        firstAfter: besideDeletions.firstBetween(blockId, idOf(after)),
        tableBefore: before?.type.name === "table",
        tableAfter: tableOrOneBefore(after),
        after: blockAfter === null ? "none" : follower,
        keepsSectionMark: marksSectionEnd(paragraph),
        preservesRangeOrder: () => preservesRangeOrder(paragraph, blockAfter)
      });
    };
    const besideDeleted = besideDeletions.deleted.has(blockId) ? resolveDeletedPlacement() : undefined;
    const keepsTablesApart = besideDeleted?.type === "keepsTablesApart";
    if (isTableStructureOperation(operation))
      return resolveTableStructure({
        operation,
        paragraph,
        projection: projection.value,
        story,
        refusal,
        paragraphOf: (id) => Object.hasOwn(options.snapshot.anchors, id) ? projection.value.paragraph(id) : undefined,
        notInTable,
        skipAlike,
        deleted: besideDeletions.deleted,
        template: options.tableTemplates?.get(operation.id),
        styles: () => createStyleEngine(readModel(this.options.session.document).package.styles)
      });
    const staysInCell = staysInAnchorCell({
      operation,
      doc: projection.value.doc,
      anchor: paragraph
    });
    const nextAfterLanding = (place) => staysInCell || findOutermostTableBoundary(projection.value.doc, paragraph.start - 1) === null ? projection.value.paragraphStartingAt(positionAfter(place, projection.value.doc)) : [...besideDeletions.deleted].flatMap((id) => {
      const deleted = projection.value.paragraph(id);
      return deleted !== undefined && besideDeletions.placedBeside(id).some((placed) => placed.id === operation.id && placementSide(placed) === "before") ? [deleted] : [];
    }).at(0);
    if (operation.type === "insertTable" || operation.type === "insertSignatureTable") {
      const landedEarlier = besideDeletions.landedEarlier(operation.id);
      const wordsWritten = besideDeletions.wordsWrittenEarlier(operation.id);
      const movedPast = tracked || listStart !== undefined || (operation.position ?? "after") !== "after" ? undefined : movedPastDeletion({
        operation,
        next: nextAfterLanding(besidePendingJoin({
          side: "after",
          paragraph,
          projection: projection.value,
          noteReferences,
          landedEarlier,
          wordsWritten
        }).place),
        projection: projection.value,
        noteReferences,
        besideDeletions,
        inputOrder: options.batch.operations,
        preservesRangeOrder,
        keepsSectionMark: marksSectionEnd
      });
      const besideDeletion = movedPast !== undefined || !tracked && listStart === undefined && besideDeleted?.type === "placedAfter" && besideDeleted.operationIds.has(operation.id);
      let placedOperation = operation;
      if (movedPast !== undefined)
        placedOperation = { ...operation, blockId: movedPast.blockId };
      else if (besideDeletion)
        placedOperation = { ...operation, position: "after" };
      const inserted = resolveTableInsertion({
        operation: placedOperation,
        ...listStart === undefined ? {} : { listStart },
        paragraph: movedPast ?? paragraph,
        projection: projection.value,
        story,
        noteReferences,
        refusal,
        skipAlike,
        template: options.tableTemplates?.get(operation.id),
        landedEarlier,
        blocksLandedEarlier: besideDeletions.blocksLandedEarlier(operation.id)
      });
      return besideDeletion && inserted.isOk() ? Result.ok({ ...inserted.value, besideDeletion: true }) : inserted;
    }
    if (isBlockInsertion(operation) && listStart !== undefined)
      return resolveBlockInsertion({
        operation,
        listStart,
        paragraph,
        named: paragraph,
        formattingSource: paragraph,
        projection: projection.value,
        document: readModel(this.options.session.document),
        noteReferences,
        story,
        mintList,
        refusal,
        skipAlike,
        staysInCell
      });
    if (isBlockInsertion(operation)) {
      const landedEarlier = besideDeletions.landedEarlier(operation.id);
      const wordsWritten = besideDeletions.wordsWrittenEarlier(operation.id);
      const after = operation.type === "insertAfterBlock" ? placeAfter({
        paragraph,
        projection: projection.value,
        noteReferences,
        landedEarlier,
        wordsWritten
      }) : undefined;
      const movedPast = after === undefined || tracked ? undefined : movedPastDeletion({
        operation,
        next: nextAfterLanding(after.place),
        projection: projection.value,
        noteReferences,
        besideDeletions,
        inputOrder: options.batch.operations,
        preservesRangeOrder,
        keepsSectionMark: marksSectionEnd
      });
      const besideDeletion = movedPast !== undefined || !tracked && operation.type === "insertBeforeBlock" && !followed && besideDeletions.deleted.has(blockId) && !keepsTablesApart && !marksSectionEnd(paragraph) && besideDeletions.placedBeside(blockId).some(({ id }) => id === operation.id);
      let insertion = operation;
      if (movedPast !== undefined)
        insertion = { ...operation, blockId: movedPast.blockId };
      else if (besideDeletion && besideDeleted?.type === "placedAfter")
        insertion = { ...operation, type: "insertAfterBlock" };
      const placing = {
        paragraph,
        projection: projection.value,
        noteReferences,
        landedEarlier,
        wordsWritten
      };
      let placed;
      if (movedPast !== undefined && after !== undefined)
        placed = { place: movedPast, formattingSource: after.formattingSource };
      else if (insertion.type === "insertAfterBlock")
        placed = after ?? placeAfter(placing);
      else
        placed = besidePendingJoin({ ...placing, side: "before" });
      const gap = insertion.type === "insertAfterBlock" ? placed.place.start - 1 + placed.place.node.nodeSize : placed.place.start - 1;
      if (joinStopsAtTableAfter({
        insertedBlock: "paragraph",
        doc: projection.value.doc,
        paragraphPos: gap,
        noteReferences
      }))
        return refusal(PENDING_JOIN_INSERTION_REFUSAL.reason, PENDING_JOIN_INSERTION_REFUSAL.message);
      const named = requestedInsertion === undefined ? paragraph : projection.value.paragraph(requestedInsertion.blockId) ?? panic("A redirected insertion lost its source paragraph.");
      const formattingSource = requestedInsertion === undefined ? placed.formattingSource : (requestedInsertion.type === "insertAfterBlock" ? placeAfter({ ...placing, paragraph: named }) : besidePendingJoin({
        ...placing,
        paragraph: named,
        side: "before"
      })).formattingSource;
      const inserted = resolveBlockInsertion({
        operation: insertion,
        paragraph: placed.place,
        named,
        formattingSource,
        projection: projection.value,
        document: readModel(this.options.session.document),
        noteReferences,
        story,
        mintList,
        refusal,
        skipAlike,
        landedEarlier: besideDeletions.blocksLandedEarlier(operation.id),
        staysInCell
      });
      if (!besideDeletion || inserted.isErr())
        return inserted;
      return Result.ok({
        ...inserted.value,
        besideDeletion: true,
        ...insertion.type === operation.type ? {} : { orderedAt: paragraph.start }
      });
    }
    if (operation.type === "setBlockParagraphProperties")
      return resolveParagraphProperties({
        operation,
        paragraph,
        projection: projection.value,
        mintList,
        refusal
      });
    if (operation.type === "deleteBlock") {
      const keepsSectionMark = operation.moveId === undefined && marksSectionEnd(paragraph);
      const gainsFollower = !followed && !keepsSectionMark && (besideDeletions.insertedBeside.has(blockId) || !tracked && besideDeletions.tables.after.has(blockId)) && !keepsTablesApart;
      const before = blockBefore;
      const after = blockAfter;
      const endsOnceAccepted = tracked && operation.moveId === undefined && followersGoOnAcceptance(state.doc, positionAfter(paragraph, state.doc));
      const lastBefore = lastPutBefore(previousId);
      const followsPutTable = !followed && lastBefore !== undefined && placesTable(lastBefore);
      const followsInsertedTable = keepsTablesApart || followsPutTable;
      const tableBeforeGainsFollower = !followed && before !== null && before.type.name !== "paragraph" && paragraphIdsIn(before).some((id) => besideDeletions.paragraphsAfter.has(id));
      const deleted = this.resolveBlockDeletion({
        operation,
        paragraph,
        projection: projection.value,
        projectionStory: story,
        doc: state.doc,
        tracked,
        suggested,
        gainsFollower,
        keepsTablesApart,
        followsInsertedTable,
        keepsSectionMark,
        followsInsertedParagraph: lastBefore !== undefined && !placesTable(lastBefore),
        precedesInsertedTable: besideDeletions.tables.after.has(blockId) && !besideDeletions.paragraphsAfter.has(blockId),
        bordersRemovedTable: before !== null && tableWillBeRemoved(before) || after !== null && tableWillBeRemoved(after),
        precedesRemovedTable: after !== null && tableWillBeRemoved(after),
        batchRemovesTable,
        previousGainsFollower: (!followed || endsOnceAccepted) && typeof previousId === "string" && (besideDeletions.paragraphsAfter.has(previousId) || besideDeletions.deleted.has(previousId) || keepsSectionMark && besideDeletions.insertedBeside.has(blockId)),
        blockBeforeJoin: blockBefore,
        tableBeforeGainsFollower,
        endsOnceAccepted,
        deletedRun: followed && !endsOnceAccepted ? { type: "none" } : deletedRunBefore({
          doc: state.doc,
          paragraphStart: joinStart,
          besideDeletions,
          tracked,
          bounds: tracked || keepsSectionMark,
          ...blockAfter === null && !followed && operation.moveId === undefined ? {
            tableGoesWithBatch: tableWillBeRemoved,
            goneAfter: opening !== undefined
          } : {}
        }),
        refusal
      });
      if (deleted.isErr())
        return deleted;
      return Result.ok({
        ...deleted.value,
        ...gainsFollower ? { besideDeletion: true } : {},
        ...followsPutTable ? { followsPutTable: true } : {}
      });
    }
    let start = 0;
    let end = clean.text.length;
    let text = "";
    switch (operation.type) {
      case "replaceInBlock": {
        if (operation.find === "")
          return refusal("emptyOperation");
        start = clean.text.indexOf(operation.find);
        if (start < 0)
          return refusal("missingFind");
        if (clean.text.indexOf(operation.find, start + 1) >= 0)
          return refusal("ambiguousFind");
        end = start + operation.find.length;
        text = operation.replace;
        break;
      }
      case "deleteNote": {
        const named = clean.structuralBoundaries.filter((boundary) => boundary.type === "noteReference" && clean.text.slice(boundary.offset, boundary.offset + boundary.length) === operation.marker);
        const reference = named.at(0);
        if (reference === undefined)
          return refusal("missingFind");
        if (named.length > 1)
          return refusal("ambiguousFind");
        start = reference.offset;
        end = start + operation.marker.length;
        break;
      }
      case "commentOnBlock":
        if (operation.quote !== undefined) {
          start = clean.text.indexOf(operation.quote);
          if (start < 0)
            return refusal("missingFind");
          if (clean.text.indexOf(operation.quote, start + 1) >= 0)
            return refusal("ambiguousFind");
          end = start + operation.quote.length;
        }
        break;
      case "replaceRange":
      case "formatRange":
      case "commentOnRange":
        start = operation.range.startOffset;
        end = operation.range.endOffset;
        if (hashFolioAIBlockText(clean.text.slice(start, end)) !== operation.range.selectedTextHash)
          return refusal("staleRange");
        text = operation.type === "replaceRange" ? operation.replace : "";
        break;
      case "replaceBlock":
        text = operation.text;
        break;
      case "splitBlock":
        start = operation.offset;
        end = start + (operation.separator?.length ?? 0);
        if (start <= 0 || start >= clean.text.length || clean.text.slice(start, end) !== (operation.separator ?? ""))
          return refusal("staleRange");
        break;
      case "mergeBlockWithNext":
        if (/\r/u.test(operation.separator ?? ""))
          return refusal("unsupportedBlock", "A join separator cannot contain a carriage return.", INVALID_REQUEST);
        start = clean.text.length;
        end = start;
        break;
      default: {
        const unreachable = operation;
        return unreachable;
      }
    }
    const characterSplit = describeCharacterSplit(clean.text, [start, end], ANNOTATING_OPERATION_TYPES.has(operation.type) ? "codePoint" : "grapheme");
    if (characterSplit !== null)
      return refusal("splitsCharacter", characterSplit);
    const replacesText = operation.type === "replaceInBlock" || operation.type === "replaceRange" || operation.type === "replaceBlock" || operation.type === "deleteNote";
    const references = noteReferenceSpansWithin(clean, start, end);
    if (cutsIntoNoteReference(clean, start, end))
      return refusal("protectedReference");
    const range = resolveCleanTextRange({
      cleanBlock: clean,
      startOffset: start,
      endOffset: end
    });
    if (!range)
      return Result.err(new CanonicalPublicOperationResolutionError({
        reason: "unsupportedBlock",
        message: "The range crosses a field result or page-break run.",
        detail: undefined
      }));
    const dropsFormatting = operation.type === "replaceBlock" && operation.preserveFormatting === false;
    const emphasis = replacesText && hasInlineEmphasis(text) ? parseInlineEmphasisRuns(text) : undefined;
    if (replacesText && references.length > 0 && (dropsFormatting || emphasis !== undefined))
      return refusal("protectedReference");
    if (emphasis !== undefined)
      text = stripInlineEmphasisMarkers(text);
    const rebuilds = !tracked && dropsFormatting;
    const emphasized = tracked ? [] : emphasizedSpans(emphasis);
    const rewritesWhole = rebuilds || emphasized.length > 0;
    const kept = segmentsAroundNoteReferences(clean.text.slice(start, end), replacesText ? text : clean.text.slice(start, end), references);
    const editsReferences = operation.type === "deleteNote" || kept === null && replacesText && noteReferenceEditsAllowed();
    const segments = editsReferences ? {
      source: [{ offset: 0, text: clean.text.slice(start, end) }],
      replacement: [text]
    } : kept;
    if (segments === null)
      return refusal("protectedReference");
    const prose = replacesText ? segments.replacement.join("") : "";
    if (!editsReferences && /\[\^(?:e)?\d+\]/u.test(prose))
      return refusal("protectedReference", "A replacement writes no note marker of its own.");
    if (/\r/u.test(prose))
      return refusal("unsupportedBlock", "Canonical public replacements require plain text.", INVALID_REQUEST);
    const from = projection.value.addressAt(range.from);
    const to = projection.value.addressAt(range.to);
    if (from.isErr() || to.isErr())
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    const resolvedComment = resolveComment({
      operation,
      from: from.value,
      to: to.value
    });
    if (operation.type === "commentOnBlock" || operation.type === "commentOnRange") {
      if (options.batch.mode === "suggested" && start === end)
        return refusal("emptyOperation", "A comment needs paragraph text to cover.");
      return Result.ok({
        ...resolvedComment,
        intents: [],
        normalizations: [],
        from: range.from,
        to: range.to
      });
    }
    const restyle = restyles && operation.type === "replaceBlock" && operation.styleId !== undefined ? statedPropertiesIntents({
      story,
      blockId: paragraph.blockId,
      properties: { styleId: operation.styleId },
      mintList
    }) : [];
    if (resolvedComment.type === "plain" && operation.type !== "splitBlock" && operation.type !== "formatRange" && operation.type !== "mergeBlockWithNext" && restyle.length === 0 && !rewritesWhole && clean.text.slice(start, end) === text)
      return refusal("noopOperation");
    let intent;
    switch (operation.type) {
      case "splitBlock":
        intent = {
          type: "splitParagraph",
          at: from.value,
          to: to.value,
          newHalf: "second",
          newBlockId: createEditorIntentIdAllocator({
            reservedBlockIds: this.options.session.reservedBlockIds
          })(readModel(this.options.session.document), {
            type: "splitParagraph",
            at: from.value,
            to: to.value
          }, this.options.session.idLease).newBlockId
        };
        break;
      case "mergeBlockWithNext": {
        const next = projection.value.nextParagraphInContainer(blockId);
        if (next === undefined)
          return skipAlike("unsupportedBlock", "No paragraph follows the container's last block.");
        intent = {
          type: "joinParagraphs",
          story,
          blockId,
          nextBlockId: next.blockId,
          survivor: directJoinSurvivor()
        };
        break;
      }
      case "formatRange": {
        const formatting = operation.formatting;
        const patch = {
          ...formatting.bold === undefined ? {} : { bold: formatting.bold },
          ...formatting.italic === undefined ? {} : { italic: formatting.italic },
          ...formatting.underline === undefined ? {} : {
            underline: formatting.underline === null ? null : { style: formatting.underline ? "single" : "none" }
          },
          ...formatting.strike === undefined ? {} : { strike: formatting.strike, doubleStrike: null },
          ...formatting.fontSizePt === undefined ? {} : {
            fontSize: formatting.fontSizePt === null ? null : formatting.fontSizePt * 2
          },
          ...formatting.fontFamily === undefined ? {} : {
            fontFamily: formatting.fontFamily === null ? null : {
              ascii: formatting.fontFamily,
              hAnsi: formatting.fontFamily
            }
          },
          ...formatting.highlight === undefined ? {} : { highlight: formatting.highlight },
          ...formatting.color === undefined ? {} : {
            color: formatting.color === null ? null : {
              rgb: formatting.color.replace(/^#/u, "").toUpperCase()
            }
          }
        };
        intent = { type: "formatRun", from: from.value, to: to.value, patch };
        break;
      }
      case "deleteNote":
        intent = {
          type: "replaceText",
          from: from.value,
          to: to.value,
          text: ""
        };
        break;
      case "replaceInBlock":
      case "replaceRange":
      case "replaceBlock":
        intent = {
          type: "replaceText",
          from: from.value,
          to: to.value,
          text,
          ...options.replacementBackground === "keep" ? {} : { runPropsPatch: { highlight: null, shading: null } }
        };
        break;
      default: {
        const unreachable = operation;
        return panic(`Unknown canonical public operation ${unreachable}`);
      }
    }
    const intents = [];
    const normalizations = [];
    let deletionSpans;
    let retireCommentIds;
    if (intent.type === "replaceText") {
      const replacementSource = {
        source: clean.text.slice(start, end),
        replacement: text,
        noteReferences: references,
        editsReferences,
        fields: clean.structuralBoundaries.flatMap((boundary) => boundary.type === "field" ? [{ offset: boundary.offset - start, length: boundary.length }] : [])
      };
      let planChanges = planTextChanges;
      if (tracked)
        planChanges = (source, target) => changesFromSegments(diff(source, target));
      if (rewritesWhole)
        planChanges = rewriteWhole;
      let planned = planReplacementChanges({
        ...replacementSource,
        planChanges,
        ...tracked ? { keepFieldsOf: planTextChanges } : {}
      });
      const addedComments = tracked ? batchCommentSpans(batchComments, blockId, clean.text) : [];
      const commentedAt = (index) => {
        const position = clean.offsets[index];
        return position !== undefined && paragraph.node.nodeAt(position - paragraph.start)?.marks.some((mark) => mark.type.name === "comment") === true;
      };
      const commentTouchesGap = (gap) => commentedAt(gap - 1) || commentedAt(gap) || addedComments.some((span) => span.start <= gap && gap <= span.end);
      const touchesComment = (changes) => changes?.some((change) => {
        const changeStart = start + change.start;
        const changeEnd = start + change.end;
        for (let index = changeStart;index < changeEnd; index++)
          if (commentedAt(index))
            return true;
        if (changeEnd > changeStart && addedComments.some((span) => span.start < changeEnd && changeStart < span.end))
          return true;
        return change.text.length > 0 && (commentTouchesGap(changeStart) || commentTouchesGap(changeEnd));
      }) === true;
      if (tracked && touchesComment([{ start: 0, end: end - start, text }])) {
        const directCuts = planReplacementChanges({
          ...replacementSource,
          planChanges: planTextChanges
        });
        if (touchesComment(planned) || touchesComment(directCuts))
          planned = directCuts;
      }
      if (planned === null)
        return panic("Planned changes must reproduce the replacement.");
      const wholeSourceChange = (() => {
        if (planned.length !== 1)
          return false;
        const onlyChange = planned.at(0);
        if (onlyChange === undefined)
          return false;
        const { start: changeStart, end: changeEnd } = onlyChange;
        return changeStart === 0 && changeEnd === replacementSource.source.length;
      })();
      if (operation.type === "replaceBlock" && wholeSourceChange) {
        const document = readModel(this.options.session.document);
        const ids = rangeCommentsAnchoredInBlock(document, state.doc, story, operation.blockId);
        if (ids.length > 0)
          retireCommentIds = ids;
      }
      const separated = cutAroundRepeatedSeparators(replacementSource.source, planned);
      const changes = separated.map((change) => ({
        start: start + change.start,
        end: start + change.end,
        text: change.text
      }));
      const textBoxAnchors = [];
      paragraph.node.descendants((node, pos) => {
        if (node.type.name === "textBoxAnchor") {
          const anchorFrom = paragraph.start + pos;
          textBoxAnchors.push({
            from: anchorFrom,
            to: anchorFrom + node.nodeSize
          });
          return false;
        }
        return true;
      });
      const placePiece = (change, bounds) => {
        const gap = resolveCleanTextRange({
          cleanBlock: clean,
          startOffset: change.start,
          endOffset: change.end
        });
        if (!gap)
          return;
        const lastCharacter = change.end > change.start && !endsWithNoteReference(clean, change.start, change.end) ? clean.offsets[change.end - 1] : undefined;
        const lastHolder = lastCharacter === undefined ? null : paragraph.node.nodeAt(lastCharacter - paragraph.start);
        const afterLast = lastCharacter === undefined ? undefined : lastCharacter + (lastHolder === null || lastHolder.isText ? 1 : lastHolder.nodeSize);
        const pieceFrom = bounds?.minFrom === undefined ? gap.from : Math.max(gap.from, bounds.minFrom);
        const rawTo = afterLast === undefined ? gap.to : Math.max(pieceFrom, Math.min(gap.to, afterLast));
        const pieceTo = bounds?.maxTo === undefined ? rawTo : Math.max(pieceFrom, Math.min(rawTo, bounds.maxTo));
        return { ...change, from: pieceFrom, to: pieceTo };
      };
      const placeChanges = (pieces) => {
        const placed = [];
        for (const change of pieces) {
          const whole = placePiece(change);
          if (whole === undefined)
            return;
          const crossed = whole.from < whole.to ? textBoxAnchors.filter((boxAnchor) => boxAnchor.from < whole.to && boxAnchor.to > whole.from) : [];
          if (crossed.length === 0) {
            placed.push(whole);
            continue;
          }
          let cursorStart = change.start;
          let minFrom;
          let remainingText = change.text;
          for (const boxAnchor of crossed) {
            let splitOffset = cursorStart;
            while (splitOffset < change.end && (clean.offsets[splitOffset] ?? whole.to) < boxAnchor.to) {
              splitOffset += 1;
            }
            if (splitOffset > cursorStart) {
              const before = placePiece({ start: cursorStart, end: splitOffset, text: remainingText }, {
                ...minFrom === undefined ? {} : { minFrom },
                maxTo: boxAnchor.from
              });
              if (before === undefined)
                return;
              placed.push(before);
              remainingText = "";
            }
            cursorStart = splitOffset;
            minFrom = boxAnchor.to;
          }
          if (cursorStart < change.end || remainingText.length > 0) {
            const after = placePiece({ start: cursorStart, end: change.end, text: remainingText }, minFrom === undefined ? undefined : { minFrom });
            if (after === undefined)
              return;
            placed.push(after);
          }
        }
        return placed;
      };
      const addressable = (placed) => placed.every(({ from: changeFrom, to: changeTo }) => projection.value.addressAt(changeFrom, changeFrom < changeTo ? "afterMarkers" : undefined).isOk() && projection.value.addressAt(changeTo, changeFrom < changeTo ? "beforeMarkers" : undefined).isOk());
      let replacementChanges = placeChanges(changes);
      if (replacementChanges === undefined)
        return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
      if (!addressable(replacementChanges)) {
        const whole = placeChanges(segments.source.flatMap((piece, index) => {
          const replacement = segments.replacement[index] ?? "";
          if (replacement === piece.text)
            return [];
          const pieceStart = start + piece.offset;
          return [
            {
              start: pieceStart,
              end: pieceStart + piece.text.length,
              text: replacement
            }
          ];
        }));
        if (whole === undefined)
          return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
        replacementChanges = whole;
      }
      if (tracked && !suggested)
        deletionSpans = replacementChanges.filter((span) => span.from < span.to);
      if (intent.runPropsPatch !== undefined) {
        const nodeAtCharacter = (index) => {
          const position = clean.offsets[start + index];
          return position === undefined ? null : paragraph.node.nodeAt(position - paragraph.start);
        };
        const local = replacementChanges.map((change) => ({
          start: change.start - start,
          end: change.end - start,
          text: change.text
        }));
        const keptTouched = [
          ...touchedBackgroundStretches(local, {
            length: end - start,
            hasBackground: (index) => nodeAtCharacter(index)?.marks.some((mark) => BACKGROUND_MARK_NAMES.has(mark.type.name)) ?? false
          })
        ].filter((index) => local.every((change) => index < change.start || index >= change.end)).toSorted((left, right) => left - right);
        if (tracked && keptTouched.some((index) => nodeAtCharacter(index)?.marks.some((mark) => mark.type.name === "runPropertyChange" && expectRunPropertyChangeMarkAttrs(mark).changes.length > 0)))
          return refusal("pendingRunPropertyChange");
        const stretches = [];
        for (const index of keptTouched) {
          const last = stretches.at(-1);
          if (last !== undefined && last.end === index)
            last.end = index + 1;
          else
            stretches.push({ start: index, end: index + 1 });
        }
        for (const stretch of stretches) {
          const cleared = resolveCleanTextRange({
            cleanBlock: clean,
            startOffset: start + stretch.start,
            endOffset: start + stretch.end
          });
          const clearedFrom = cleared && projection.value.addressAt(cleared.from, "afterMarkers");
          const clearedTo = cleared && projection.value.addressAt(cleared.to, "beforeMarkers");
          if (!clearedFrom || !clearedTo || clearedFrom.isErr() || clearedTo.isErr())
            return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
          intents.push({
            type: "formatRun",
            from: clearedFrom.value,
            to: clearedTo.value,
            patch: intent.runPropsPatch
          });
        }
      }
      const directPlan = tracked ? planReplacementChanges({
        ...replacementSource,
        planChanges: planTextChanges
      }) : null;
      const directChanges = directPlan === null ? undefined : placeChanges(cutAroundRepeatedSeparators(replacementSource.source, directPlan).map(({ start: localStart, end: localEnd, text: replacement }) => ({
        start: start + localStart,
        end: start + localEnd,
        text: replacement
      })));
      const addressedDirectChanges = directChanges !== undefined && addressable(directChanges) ? directChanges : undefined;
      const formattingSources = addressedDirectChanges === undefined ? undefined : replacementRunSources({
        paragraph: paragraph.node,
        paragraphStart: paragraph.start,
        offsets: clean.offsets,
        start,
        end,
        direct: addressedDirectChanges,
        tracked: replacementChanges,
        projection: projection.value
      });
      for (const change of addressedDirectChanges ?? replacementChanges) {
        const gap = { from: change.from, to: change.to };
        if (change.text.length > 0 && gap.from < gap.to) {
          let first = null;
          let uniform = true;
          paragraph.node.nodesBetween(gap.from - paragraph.start, gap.to - paragraph.start, (node) => {
            if (!node.isText || node.marks.some((mark) => mark.type.name === "deletion"))
              return;
            const marks = node.marks.filter((mark) => mark.type.name !== "insertion");
            if (first === null)
              first = marks;
            else if (!Mark.sameSet(first, marks))
              uniform = false;
          });
          if (!uniform && normalizations.length === 0)
            normalizations.push({
              id: operation.id,
              code: "uniformReplacementFormatting"
            });
        }
      }
      let wordsStart;
      for (const [index, change] of [
        ...replacementChanges.entries()
      ].reverse()) {
        let gap = { from: change.from, to: change.to };
        const sources = formattingSources?.[index];
        if (!tracked && change.text !== "" && gap.from < gap.to) {
          const sourceHolder = projection.value.doc.resolve(gap.from);
          if (sourceHolder.parent.type.name === "sdt" && gap.to > sourceHolder.after()) {
            const tailStart = sourceHolder.after();
            const tailFrom = projection.value.addressAt(tailStart, "afterMarkers");
            const tailTo = projection.value.addressAt(gap.to, "beforeMarkers");
            if (tailFrom.isErr() || tailTo.isErr())
              return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
            intents.push({
              type: "replaceText",
              from: tailFrom.value,
              to: tailTo.value,
              text: "",
              inside: controlEdgesAt(projection.value.doc, tailStart, gap.to)
            });
            gap = { from: gap.from, to: sourceHolder.end() };
          }
        }
        const replacementEdges = retireCommentIds === undefined ? { start: "afterMarkers", end: "beforeMarkers" } : { start: "beforeMarkers", end: "afterMarkers" };
        const edges = gap.from < gap.to ? replacementEdges : undefined;
        const caret = edges === undefined && retireCommentIds === undefined ? projection.value.acceptedCaretAt(gap.from) : undefined;
        const changeFrom = caret ?? (retireCommentIds === undefined ? projection.value.addressAt(gap.from, edges?.start) : Result.ok({ story, blockId, offset: 0, zeroWidthBefore: 0 }));
        const changeTo = caret ?? projection.value.addressAt(gap.to, edges?.end);
        if (changeFrom.isErr() || changeTo.isErr())
          return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
        let inside = controlEdgesAt(projection.value.doc, gap.from, gap.to);
        if (gap.from === gap.to && (inside.start === true || inside.end === true)) {
          const edge = projection.value.doc.resolve(gap.from);
          if (range.from < edge.start() || range.to > edge.end())
            inside = {};
        }
        if (gap.from === gap.to && (change.start === start || change.start === end) && surveyAcceptedReplacedAnnotations(state.doc, range.from, range.to).carried.some((mark) => mark.type.name === "hyperlink")) {
          inside = {
            ...inside,
            ...change.start === start ? { start: true } : { end: true }
          };
        }
        if (index === 0)
          wordsStart = changeFrom.value;
        intents.push({
          type: "replaceText",
          from: changeFrom.value,
          to: changeTo.value,
          text: change.text,
          ...retireCommentIds === undefined ? {} : { retireCommentIds },
          ...sources === undefined ? {} : { formattingSources: sources },
          ...Object.keys(inside).length === 0 ? {} : { inside },
          ...rebuilds ? { runProps: {} } : {},
          ...intent.runPropsPatch === undefined ? {} : { runPropsPatch: intent.runPropsPatch }
        });
      }
      if (wordsStart !== undefined)
        for (const { start: spanStart, end: spanEnd, patch } of emphasized) {
          const { story: wordsStory, blockId: wordsBlockId } = wordsStart;
          intents.push({
            type: "formatRun",
            from: spanStart === 0 ? wordsStart : {
              story: wordsStory,
              blockId: wordsBlockId,
              offset: wordsStart.offset + spanStart
            },
            to: {
              story: wordsStory,
              blockId: wordsBlockId,
              offset: wordsStart.offset + spanEnd
            },
            patch
          });
        }
      if (rebuilds) {
        const patch = droppedParagraphFormatting(paragraph.source.formatting);
        if (Object.keys(patch).length > 0)
          intents.push({
            type: "formatParagraph",
            at: { story, blockId: paragraph.blockId, offset: 0 },
            patch
          });
      }
      intents.push(...restyle);
    } else if (operation.type === "mergeBlockWithNext" && intent.type === "joinParagraphs") {
      const separator = operation.separator ?? "";
      if (separator !== "") {
        const at = projection.value.addressAt(paragraph.start + paragraph.node.content.size);
        if (at.isErr())
          return refusal("unsupportedBlock", undefined, at.error.ground);
        intents.push({
          type: "replaceText",
          from: at.value,
          to: at.value,
          text: separator
        });
      }
      intents.push(intent);
      intents.push(...statedPropertiesIntents({
        story,
        blockId: !tracked && intent.survivor === "first" ? intent.blockId : intent.nextBlockId,
        properties: operation.mergedParagraphProperties,
        mintList
      }));
    } else if (operation.type === "splitBlock" && intent.type === "splitParagraph") {
      if (tracked && !suggested && end > start)
        deletionSpans = [range];
      intents.push(intent);
      for (const [half, properties] of [
        [paragraph.blockId, operation.firstParagraphProperties],
        [intent.newBlockId, operation.secondParagraphProperties]
      ])
        intents.push(...statedPropertiesIntents({
          story,
          blockId: half,
          properties,
          mintList
        }));
    } else
      intents.push(intent);
    const nextParagraph = operation.type === "mergeBlockWithNext" && intent.type === "joinParagraphs" ? projection.value.paragraph(intent.nextBlockId) : undefined;
    if (operation.type === "mergeBlockWithNext" && intent.type === "joinParagraphs" && nextParagraph === undefined)
      return refusal("unsupportedBlock", undefined, INVALID_REQUEST);
    let claimedTo = range.to;
    if (operation.type === "mergeBlockWithNext")
      claimedTo = paragraph.start + paragraph.node.content.size;
    if (nextParagraph)
      claimedTo = nextParagraph.start + nextParagraph.node.content.size;
    return Result.ok({
      ...resolvedComment,
      intents,
      normalizations,
      from: range.from,
      to: claimedTo,
      ...deletionSpans !== undefined && { deletionSpans },
      ...retireCommentIds === undefined ? {} : { retireCommentIds }
    });
  }
}
export {
  CANONICAL_PUBLIC_OPERATION_DISPOSITIONS,
  CanonicalPublicOperations
};
