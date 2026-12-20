// src/canonical/canonicalSession.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { Fragment } from "prosemirror-model";
import {
  AllSelection,
  NodeSelection,
  Selection,
  TextSelection
} from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { hasIllegalXmlCharacters } from "@stll/docx-core";
import {
  lockedControlMessage,
  tableReviewGeometry,
  tableWithPhysicalColumns
} from "@stll/docx-core/model";
import {
  combineRecordedRevisions,
  commentOpeningAtAcceptedCaret,
  DOCUMENT_OP_REFUSAL_REASONS,
  DOCUMENT_OP_TYPES,
  documentStories,
  editorParagraphGroups,
  findStoryBody,
  formatParaId,
  freshLeasedIds,
  ID_LEASE_KINDS,
  isBlockBoundary,
  normalizeForOps,
  OP_STORIES,
  packageParagraphIds,
  paragraphIdsIn,
  paragraphsThroughTextBoxes,
  sameStory,
  suggestedCommentIds,
  suggestionRevisionIds,
  suggestionRevisionInfos,
  survivingComments,
  validateOpsDocument
} from "@stll/docx-core/ops";
import {
  splitsGraphemeCluster,
  splitsSurrogatePair
} from "../ai-edits/character-boundaries.js";
import { getTrackedChangeGroupsForIds } from "../ai-edits/read.js";
import {
  CommentMarkerCache,
  paragraphCommentMarkers,
  positionedCommentGaps,
  visitCommentMarkerItems
} from "../docx/commentAnchorIndex.js";
import {
  copyHeaderFooterBaselineHandles,
  copyHeaderFooterPackageBaselines,
  getDocumentSourceBaseline
} from "../docx/headerFooterVerbatim.js";
import { ListNormalizationCache } from "../docx/listModelNormalization.js";
import { copyNormalizedSourceParts } from "../docx/normalizedSourceParts.js";
import {
  cloneDocumentWithParagraphPropertySources,
  copyDocumentParagraphPropertySourceContract,
  getProseParagraphPropertySourceToken,
  markParagraphPropertySourceTransfers
} from "../docx/paragraphPropertySource.js";
import { visitInlineContentSlots } from "../docx/paragraphTraversal.js";
import {
  createRelationshipRehomer
} from "../docx/storyRelationshipRehoming.js";
import { isCellMergeContinuation } from "../docx/tableParser.js";
import {
  referencedHeaderFooters,
  retiredHeaderFooters
} from "../docx/unreferencedHeaderFooters.js";
import { calculateRowSpans } from "../docx/verticalMergeProjection.js";
import { canonicalOperationStagingAccess } from "../internal/canonicalOperationStaging.js";
import {
  recordCanonicalTyping
} from "../internal/canonicalTyping.js";
import {
  backwardRangeAcrossGroupDrawings,
  outsideGroupDrawing,
  rangeAcrossGroupDrawings
} from "../prosemirror/anchoredTextBoxes.js";
import {
  canonicalCellSelectionRanges,
  canonicalContentPosition,
  canonicalSelectionRange
} from "../prosemirror/canonicalSelectionRange.js";
import { expectCommentRangeBoundaryAttrs } from "../prosemirror/commentRangeBoundaryAttrs.js";
import {
  markupViewSources,
  markupViewStateSources
} from "../prosemirror/conversion/markupViewSource.js";
import { storyConversionOptions } from "../prosemirror/conversion/storyConversionOptions.js";
import {
  collectPairedBookmarkIds,
  footnoteToProseDoc,
  headerFooterToProseDoc,
  ProjectionBlockCache,
  toProseDoc
} from "../prosemirror/conversion/toProseDoc.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../prosemirror/extensions/nodes/CommentRangeBoundaryExtension.js";
import { heldUnreferencedNotes as notesHeldWithoutReference } from "../prosemirror/noteReferenceReview.js";
import { runFormattingPatchFromMarks } from "../prosemirror/runFormattingFromMarks.js";
import {
  CANONICAL_CONDITION,
  CANONICAL_RULE
} from "../types/canonicalCapabilities.js";
import {
  readModel
} from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { itemBefore } from "../utils/listItems.js";
import { rehomedIntent, rehomedOp } from "./canonicalContentPlacement.js";
import { CanonicalIdLease } from "./canonicalIdLease.js";
import {
  canonicalNativeCells,
  InlineProjectionCache,
  projectCanonicalInline
} from "./canonicalInlineProjection.js";
import { normalizeCanonicalListRendering } from "./canonicalListRendering.js";
import {
  CANONICAL_ADMISSION
} from "./canonicalLockGuard.js";
import {
  DEFAULT_CANONICAL_MUTATION_OPS
} from "./canonicalMutationOps.js";
import {
  ParagraphIdIndex,
  sameIdOrder,
  storyFactContributions
} from "./canonicalProjectionBlocks.js";
import { groundForDocumentOpRefusal } from "./canonicalRefusalGrounds.js";
import {
  unsupportedEditReason,
  unsupportedSeedReason
} from "./canonicalSeedContent.js";
import { restoreCanonicalSelection } from "./canonicalSelection.js";
import {
  canonicalSourceRestores,
  normalizeCanonicalSource,
  withUneditedSourceRestored
} from "./canonicalSourceNormalization.js";
import { mapTocSelection } from "./canonicalTocSelection.js";
import { controlEdgesAt } from "./controlEdges.js";
import {
  preserveOwnedSources,
  preservePropertySources,
  preservePropertySourcesWholeStories
} from "./propertySourcePreservation.js";
var CanonicalSessionErrorBase = TaggedError("CanonicalSessionError");

class CanonicalSessionError extends CanonicalSessionErrorBase {
}
var INVALID_REQUEST = {
  condition: CANONICAL_CONDITION.invalidRequest
};
var STALE = { condition: CANONICAL_CONDITION.stale };
var INTERNAL = {
  condition: CANONICAL_CONDITION.internal
};
var COMPOSING = {
  condition: CANONICAL_CONDITION.composing
};
var ID_SPACE = {
  condition: CANONICAL_CONDITION.idSpace
};
var HOST_TRANSACTION = {
  condition: CANONICAL_CONDITION.hostTransaction
};
var editIssueGround = (issue) => issue.kind === "content" ? INTERNAL : INVALID_REQUEST;
var commentIdsAnchoredIn = (document, story) => {
  const ids = new Set;
  const visit = (value) => {
    if (typeof value !== "object" || value === null)
      return;
    if (Array.isArray(value)) {
      for (const item of value)
        visit(item);
      return;
    }
    const record = value;
    const id = record["id"];
    if ((record["type"] === "commentRangeStart" || record["type"] === "commentRangeEnd" || record["type"] === "commentReference") && typeof id === "number")
      ids.add(id);
    for (const child of Object.values(record))
      visit(child);
  };
  visit(findStoryBody(document, story)?.content);
  return ids;
};
var refuse = (message, ground) => Result.err(new CanonicalSessionError({ ground, message, reason: "refused" }));
var refuseOp = ({
  reason,
  message
}) => refuse(message, groundForDocumentOpRefusal(reason));
var lockRefusal = (violation) => Result.err(new CanonicalSessionError({
  ground: { rule: CANONICAL_RULE.contentControlLock },
  message: `Refused: ${lockedControlMessage(violation)}`,
  reason: "refused"
}));
var noChange = (message) => Result.err(new CanonicalSessionError({
  ground: INVALID_REQUEST,
  message,
  reason: "noChange"
}));
var intentRefusal = ({
  reason,
  message
}) => {
  if (reason === DOCUMENT_OP_REFUSAL_REASONS.NO_CHANGE)
    return noChange(message);
  return refuseOp({ reason, message });
};
var COMMENT_OPERATION_TYPES = new Set([
  DOCUMENT_OP_TYPES.CREATE_COMMENT,
  DOCUMENT_OP_TYPES.UPDATE_COMMENT_CONTENT,
  DOCUMENT_OP_TYPES.SET_COMMENT_RESOLUTION,
  DOCUMENT_OP_TYPES.DELETE_COMMENT,
  DOCUMENT_OP_TYPES.RESTORE_COMMENT_STATE
]);
var operationStory = (op) => {
  switch (op.type) {
    case DOCUMENT_OP_TYPES.CREATE_COMMENT:
    case DOCUMENT_OP_TYPES.UPDATE_COMMENT_CONTENT:
    case DOCUMENT_OP_TYPES.SET_COMMENT_RESOLUTION:
    case DOCUMENT_OP_TYPES.DELETE_COMMENT:
    case DOCUMENT_OP_TYPES.RESTORE_COMMENT_STATE:
    case DOCUMENT_OP_TYPES.CREATE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.REMOVE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.ADD_NOTE:
    case DOCUMENT_OP_TYPES.REMOVE_NOTE:
    case DOCUMENT_OP_TYPES.SET_SECTION_PROPS:
    case DOCUMENT_OP_TYPES.RESTORE_STORY_PARTS:
    case DOCUMENT_OP_TYPES.SET_PACKAGE_RESOURCES:
    case DOCUMENT_OP_TYPES.CREATE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.DELETE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.SET_SECTION_ENDPOINT:
      return null;
    default: {
      if ("story" in op)
        return op.story;
      if ("at" in op)
        return op.at.story;
      if ("from" in op)
        return op.from.story;
      const unreachable = op;
      return unreachable;
    }
  }
};
var editsHeaderFooter = (op) => {
  const story = operationStory(op);
  return story !== null && story !== OP_STORIES.MAIN && (story.kind === "header" || story.kind === "footer");
};
var operationChangesPackage = (op) => {
  const story = operationStory(op);
  return story === null || !sameStory(story, OP_STORIES.MAIN) && !editsHeaderFooter(op);
};
var operationChangesStructure = (op) => {
  switch (op.type) {
    case DOCUMENT_OP_TYPES.DELETE_BLOCKS:
    case DOCUMENT_OP_TYPES.INSERT_BLOCKS:
    case DOCUMENT_OP_TYPES.SPLIT_BLOCK:
    case DOCUMENT_OP_TYPES.JOIN_BLOCKS:
    case DOCUMENT_OP_TYPES.REPLACE_BLOCKS:
    case DOCUMENT_OP_TYPES.INSERT_TABLE:
    case DOCUMENT_OP_TYPES.DELETE_TABLE:
    case DOCUMENT_OP_TYPES.SET_CUSTOM_XML_MARKUP:
    case DOCUMENT_OP_TYPES.SET_CONTAINER_BLOCKS:
    case DOCUMENT_OP_TYPES.INSERT_ROW:
    case DOCUMENT_OP_TYPES.DELETE_ROW:
    case DOCUMENT_OP_TYPES.SET_TABLE_ROWS:
    case DOCUMENT_OP_TYPES.INSERT_COLUMN:
    case DOCUMENT_OP_TYPES.DELETE_COLUMN:
    case DOCUMENT_OP_TYPES.MERGE_CELLS:
    case DOCUMENT_OP_TYPES.SPLIT_CELL:
    case DOCUMENT_OP_TYPES.SET_TABLE:
    case DOCUMENT_OP_TYPES.RESOLVE_REVISION:
    case DOCUMENT_OP_TYPES.SET_TABLE_GRID:
    case DOCUMENT_OP_TYPES.SET_CELL_PROPS:
    case DOCUMENT_OP_TYPES.SET_ROW_PROPS:
    case DOCUMENT_OP_TYPES.SET_TABLE_PROPS:
    case DOCUMENT_OP_TYPES.SET_REVISION_INFO:
    case DOCUMENT_OP_TYPES.SET_CONTENT_CONTROL:
      return true;
    case DOCUMENT_OP_TYPES.CREATE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.REMOVE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.ADD_NOTE:
    case DOCUMENT_OP_TYPES.REMOVE_NOTE:
    case DOCUMENT_OP_TYPES.SET_SECTION_PROPS:
    case DOCUMENT_OP_TYPES.RESTORE_STORY_PARTS:
    case DOCUMENT_OP_TYPES.SET_PACKAGE_RESOURCES:
    case DOCUMENT_OP_TYPES.CREATE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.DELETE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.SET_SECTION_ENDPOINT:
      return true;
    case DOCUMENT_OP_TYPES.INSERT_TEXT:
    case DOCUMENT_OP_TYPES.INSERT_CONTENT:
    case DOCUMENT_OP_TYPES.DELETE_RANGE:
    case DOCUMENT_OP_TYPES.SPLIT_INLINE:
    case DOCUMENT_OP_TYPES.JOIN_INLINE:
    case DOCUMENT_OP_TYPES.SET_RUN_PROPS:
    case DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS:
    case DOCUMENT_OP_TYPES.SET_PARAGRAPH_REVIEW:
    case DOCUMENT_OP_TYPES.REPLACE_INLINE:
    case DOCUMENT_OP_TYPES.CREATE_COMMENT:
    case DOCUMENT_OP_TYPES.UPDATE_COMMENT_CONTENT:
    case DOCUMENT_OP_TYPES.SET_COMMENT_RESOLUTION:
    case DOCUMENT_OP_TYPES.DELETE_COMMENT:
    case DOCUMENT_OP_TYPES.RESTORE_COMMENT_STATE:
      return false;
    default: {
      const unreachable = op;
      return unreachable;
    }
  }
};
var operationChangesBodyProjection = (op) => {
  switch (op.type) {
    case DOCUMENT_OP_TYPES.CREATE_COMMENT:
    case DOCUMENT_OP_TYPES.UPDATE_COMMENT_CONTENT:
    case DOCUMENT_OP_TYPES.SET_COMMENT_RESOLUTION:
    case DOCUMENT_OP_TYPES.DELETE_COMMENT:
    case DOCUMENT_OP_TYPES.RESTORE_COMMENT_STATE:
    case DOCUMENT_OP_TYPES.CREATE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.REMOVE_HEADER_FOOTER:
    case DOCUMENT_OP_TYPES.ADD_NOTE:
    case DOCUMENT_OP_TYPES.REMOVE_NOTE:
    case DOCUMENT_OP_TYPES.SET_SECTION_PROPS:
    case DOCUMENT_OP_TYPES.RESTORE_STORY_PARTS:
    case DOCUMENT_OP_TYPES.SET_PACKAGE_RESOURCES:
    case DOCUMENT_OP_TYPES.CREATE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.DELETE_NUMBERING_INSTANCE:
    case DOCUMENT_OP_TYPES.SET_SECTION_ENDPOINT:
      return true;
    default: {
      if ("story" in op)
        return sameStory(op.story, OP_STORIES.MAIN);
      if ("at" in op)
        return sameStory(op.at.story, OP_STORIES.MAIN);
      if ("from" in op)
        return sameStory(op.from.story, OP_STORIES.MAIN);
      const unreachable = op;
      return unreachable;
    }
  }
};
var CANONICAL_PROJECTION_META = "folioCanonicalProjection";

class CanonicalProjection {
  doc;
  story;
  content;
  blocks;
  index;
  facts;
  reusable;
  starts;
  addresses;
  constructor(options, held) {
    this.doc = options.doc;
    this.story = options.story;
    this.content = options.content;
    this.blocks = options.blocks;
    this.index = options.index;
    this.facts = options.facts;
    this.reusable = options.reusable;
    this.addresses = held?.addresses ?? new Map;
    if (held !== undefined) {
      this.starts = held.starts;
      return;
    }
    const starts = [];
    let position = 0;
    for (let child = 0;child < this.doc.childCount; child += 1) {
      starts.push(position);
      position += this.doc.child(child).nodeSize;
    }
    this.starts = starts;
  }
  heldAs(doc) {
    return new CanonicalProjection({
      doc,
      story: this.story,
      content: this.content,
      blocks: this.blocks,
      index: this.index,
      facts: this.facts,
      reusable: this.reusable
    }, { starts: this.starts, addresses: this.addresses });
  }
  addressOf(block, paragraph) {
    const entry = this.blocks[block]?.paragraphs[paragraph] ?? panic("Missing canonical paragraph");
    const known = this.addresses.get(entry.blockId);
    if (known !== undefined)
      return Result.ok(known);
    const inline = entry.inline();
    if (inline.isErr())
      return Result.err(inlineRefusal(inline.error));
    const address = {
      blockId: entry.blockId,
      container: entry.container ?? this.content,
      start: (this.starts[block] ?? panic("Missing block start")) + entry.offset,
      text: inline.value.text,
      gaps: inline.value.gaps,
      node: entry.node,
      source: entry.source
    };
    this.addresses.set(entry.blockId, address);
    return Result.ok(address);
  }
  alignedAddressOf(block, paragraph) {
    const address = this.addressOf(block, paragraph);
    return address.isOk() ? address.value : undefined;
  }
  paragraphAround(position) {
    const slot = this.slotAround(position);
    return slot === undefined ? undefined : this.alignedAddressOf(slot.block, slot.paragraph);
  }
  slotAround(position) {
    let low = 0;
    let high = this.starts.length - 1;
    let block = -1;
    while (low <= high) {
      const middle = low + high >> 1;
      if ((this.starts[middle] ?? 0) < position) {
        block = middle;
        low = middle + 1;
      } else
        high = middle - 1;
    }
    const paragraphs = this.blocks[block]?.paragraphs;
    if (paragraphs === undefined)
      return;
    const relative = position - (this.starts[block] ?? 0);
    low = 0;
    high = paragraphs.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = low + high >> 1;
      if ((paragraphs[middle]?.offset ?? 0) <= relative) {
        found = middle;
        low = middle + 1;
      } else
        high = middle - 1;
    }
    const paragraph = paragraphs[found];
    if (paragraph === undefined || relative > paragraph.offset + paragraph.node.content.size)
      return;
    return { block, paragraph: found };
  }
  addressAt(position, edge = "caret") {
    const unaddressed = (message) => refuse(message, { condition: CANONICAL_CONDITION.invalidRequest });
    if (!Number.isInteger(position))
      return unaddressed("The input position is not an integer.");
    position = canonicalContentPosition(this.doc, position);
    const slot = this.slotAround(position);
    if (slot === undefined)
      return unaddressed("The input is outside a plain paragraph.");
    const address = this.addressOf(slot.block, slot.paragraph);
    if (address.isErr())
      return address;
    const paragraph = address.value;
    const relative = position - paragraph.start;
    const offset = paragraph.gaps.offsetOf(relative);
    if (offset < 0)
      return unaddressed("The input splits an indivisible inline element.");
    if (splitsSurrogatePair(paragraph.text, offset))
      return unaddressed("The input would split a surrogate pair.");
    const gaps = paragraph.gaps.at(offset) ?? panic("Missing canonical boundary");
    const gap = gaps.find((entry) => entry.position === relative) ?? panic("Missing canonical native gap");
    let ordinal = gap.zeroWidthBefore;
    if (edge === "afterMarkers")
      ordinal = gap.last;
    if (edge === "beforeMarkers")
      ordinal = gap.first;
    return Result.ok({
      story: this.story,
      blockId: paragraph.blockId,
      offset,
      ...gaps.length > 1 || ordinal > 0 || gap.first !== gap.last ? { zeroWidthBefore: ordinal } : {}
    });
  }
  acceptedCaretAt(position) {
    const address = this.addressAt(position);
    if (address.isErr() || this.facts.rangedIds.size === 0)
      return address;
    const source = this.paragraph(address.value.blockId)?.source;
    if (source === undefined)
      return address;
    const opening = commentOpeningAtAcceptedCaret(source, {
      offset: address.value.offset,
      zeroWidthBefore: address.value.zeroWidthBefore ?? 0
    });
    return opening === undefined ? address : Result.ok({ ...address.value, ...opening });
  }
  rangeEdgesAt(from, to) {
    const paragraphOf = (position) => this.paragraphAround(canonicalContentPosition(this.doc, position));
    const first = paragraphOf(from);
    const last = paragraphOf(to);
    const startsWhole = first !== undefined && canonicalContentPosition(this.doc, from) === first.start && canonicalContentPosition(this.doc, to) >= first.start + first.node.content.size;
    const endsWhole = last !== undefined && canonicalContentPosition(this.doc, to) === last.start + last.node.content.size && canonicalContentPosition(this.doc, from) <= last.start;
    return {
      start: startsWhole ? "beforeMarkers" : "afterMarkers",
      end: endsWhole ? "afterMarkers" : "beforeMarkers"
    };
  }
  inputAddressAt(position, edge = "caret") {
    const address = this.addressAt(position, edge);
    if (address.isErr())
      return address;
    const paragraph = this.paragraph(address.value.blockId);
    if (paragraph === undefined)
      panic("Input lost its paragraph.");
    let destination = position;
    paragraph.node.forEach((node, start) => {
      if (node.marks.some((mark) => mark.type.name === "deletion") && destination > paragraph.start + start && destination < paragraph.start + start + node.nodeSize)
        destination = paragraph.start + start + node.nodeSize;
    });
    destination = outsideGroupDrawing(this.doc, destination);
    return destination === position ? address : this.addressAt(destination, edge);
  }
  positionAt(address, seam = 0) {
    const slot = sameStory(address.story, this.story) ? this.index.get(address.blockId) : undefined;
    let paragraph;
    if (slot !== undefined && slot.paragraph >= 0) {
      const aligned = this.addressOf(slot.block, slot.paragraph);
      if (aligned.isErr())
        return Result.err(aligned.error);
      paragraph = aligned.value;
    }
    if (!sameStory(address.story, this.story) || paragraph === undefined || !Number.isInteger(address.offset) || address.offset < 0 || address.offset > paragraph.text.length || splitsSurrogatePair(paragraph.text, address.offset)) {
      return refuse("The canonical selection is outside a plain paragraph.", INVALID_REQUEST);
    }
    const gaps = paragraph.gaps.at(address.offset) ?? panic("Missing canonical boundary");
    const lastOrdinal = (gaps.at(-1) ?? panic("Missing canonical seam")).last;
    const ordinal = address.zeroWidthBefore ?? lastOrdinal;
    const seams = gaps.filter(({ zeroWidthBefore }) => zeroWidthBefore === ordinal);
    const gap = seams.at(seam) ?? seams.at(0) ?? gaps.find(({ first, last }) => first <= ordinal && ordinal <= last);
    if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal > lastOrdinal)
      return refuse("The canonical selection is outside a paragraph gap.", INVALID_REQUEST);
    if (gap === undefined)
      return refuse("This source gap is inside a collapsed or erased inline boundary and has no editor position.", INVALID_REQUEST);
    return Result.ok(paragraph.start + gap.position);
  }
  selectionAt(state) {
    const selection = state.selection;
    let type;
    let anchorPosition = selection.anchor;
    let headPosition = selection.head;
    if (selection instanceof TextSelection)
      type = "text";
    else if (selection instanceof CellSelection) {
      type = "cell";
      anchorPosition = Selection.atStart(selection.$anchorCell.nodeAfter ?? panic("Missing anchor cell")).from + selection.$anchorCell.pos + 1;
      headPosition = Selection.atEnd(selection.$headCell.nodeAfter ?? panic("Missing head cell")).to + selection.$headCell.pos + 1;
    } else if (selection instanceof NodeSelection && selection.node.isInline && selection.node.isAtom && selection.node.type.name !== "noteMarker")
      type = "inlineNode";
    else if (selection instanceof AllSelection) {
      type = "all";
      const range = canonicalSelectionRange(state);
      anchorPosition = range.from;
      headPosition = range.to;
    } else
      return refuse("Canonical input requires text, an inline atom, or the whole document selection.", INVALID_REQUEST);
    const anchor = this.addressAt(anchorPosition);
    if (anchor.isErr())
      return anchor;
    const collapsed = anchorPosition === headPosition;
    const head = collapsed ? anchor : this.addressAt(headPosition);
    if (head.isErr())
      return head;
    const anchorSeam = this.seamOf(anchorPosition, anchor.value);
    const headSeam = collapsed ? anchorSeam : this.seamOf(headPosition, head.value);
    return Result.ok({
      type,
      anchor: anchor.value,
      head: head.value,
      ...anchorSeam > 0 ? { anchorSeam } : {},
      ...headSeam > 0 ? { headSeam } : {}
    });
  }
  seamOf(position, address) {
    const normalized = canonicalContentPosition(this.doc, position);
    const slot = this.slotAround(normalized);
    if (slot === undefined)
      return 0;
    const paragraph = this.addressOf(slot.block, slot.paragraph);
    if (paragraph.isErr())
      return 0;
    const gaps = paragraph.value.gaps.at(address.offset) ?? [];
    const ordinal = address.zeroWidthBefore ?? gaps.at(-1)?.last ?? 0;
    const relative = normalized - paragraph.value.start;
    return Math.max(gaps.filter(({ zeroWidthBefore }) => zeroWidthBefore === ordinal).findIndex((gap) => gap.position === relative), 0);
  }
  get firstParagraph() {
    const block = this.blocks.findIndex(({ paragraphs }) => paragraphs.length > 0);
    return block < 0 ? undefined : this.alignedAddressOf(block, 0);
  }
  paragraph(blockId) {
    const slot = this.index.get(blockId);
    if (slot === undefined || slot.paragraph < 0)
      return;
    return this.alignedAddressOf(slot.block, slot.paragraph);
  }
  paragraphStartingAt(before) {
    const paragraph = this.paragraphAround(before + 1);
    return paragraph?.start === before + 1 ? paragraph : undefined;
  }
  nextParagraphInContainer(blockId) {
    const slot = this.index.get(blockId);
    if (slot === undefined || slot.paragraph < 0)
      return;
    const paragraph = this.alignedAddressOf(slot.block, slot.paragraph);
    if (paragraph === undefined)
      return;
    const index = paragraph.container.indexOf(paragraph.source);
    if (index >= 0) {
      let at = index + 1;
      while (paragraph.source.sectionProperties === undefined && paragraph.container[at] !== undefined && isBlockBoundary(paragraph.container[at] ?? panic("A block is listed.")))
        at += 1;
      const following = paragraph.container[at];
      if (following?.type !== "paragraph" || following.paraId === undefined)
        return;
      const address = this.paragraph(following.paraId);
      return address?.container === paragraph.container ? address : undefined;
    }
    let block = slot.block;
    let next = slot.paragraph + 1;
    while (block < this.blocks.length && next >= (this.blocks[block]?.paragraphs.length ?? 0)) {
      block += 1;
      next = 0;
    }
    if (block >= this.blocks.length)
      return;
    const following = this.alignedAddressOf(block, next);
    return paragraph.container === following?.container ? following : undefined;
  }
}
var changedStories = ({
  document,
  previous
}) => {
  const stories = [];
  if (document.package.document.content !== previous.package.document.content)
    stories.push(OP_STORIES.MAIN);
  for (const kind of ["header", "footer"]) {
    const parts = kind === "header" ? document.package.headers : document.package.footers;
    const prior = kind === "header" ? previous.package.headers : previous.package.footers;
    if (parts === prior)
      continue;
    for (const [rId, body] of parts ?? []) {
      if (body.content !== prior?.get(rId)?.content)
        stories.push({ kind, rId });
    }
  }
  for (const kind of ["footnote", "endnote"]) {
    const notes = kind === "footnote" ? document.package.footnotes : document.package.endnotes;
    const prior = kind === "footnote" ? previous.package.footnotes : previous.package.endnotes;
    if (notes === prior)
      continue;
    const priorById = new Map(prior?.map((note) => [note.id, note]));
    for (const note of notes ?? []) {
      const original = priorById.get(note.id);
      if (note.content !== original?.content || note.noteType !== original?.noteType)
        stories.push({ kind, id: note.id });
    }
  }
  return stories;
};
var newStoryProjectionCaches = () => ({
  blocks: new ProjectionBlockCache,
  inline: new InlineProjectionCache,
  lists: new ListNormalizationCache,
  comments: new CommentMarkerCache
});
var holdsTextBox = (paragraph) => {
  let found = false;
  visitInlineContentSlots(paragraph, ({ item }) => {
    if (item.type === "run" && item.content.some((content) => content.type === "shape" && content.shape.textBody !== undefined))
      found = true;
  });
  return found;
};
var placeShownSelection = (transaction, projection) => {
  const current = transaction.selection;
  if (current instanceof TextSelection) {
    const size = transaction.doc.content.size;
    const nearestAddressable = (position) => {
      for (let distance = 0;distance <= size; distance += 1)
        for (const candidate of [position - distance, position + distance])
          if (candidate >= 0 && candidate <= size && projection.addressAt(candidate).isOk())
            return candidate;
      return;
    };
    const anchor = nearestAddressable(current.anchor);
    const head = nearestAddressable(current.head);
    if (anchor === undefined || head === undefined)
      return;
    const addressed = {
      anchor: projection.addressAt(anchor).unwrap(),
      head: projection.addressAt(head).unwrap()
    };
    const seams = {
      anchorSeam: projection.seamOf(anchor, addressed.anchor),
      headSeam: projection.seamOf(head, addressed.head)
    };
    const placed = {
      anchor: projection.positionAt(addressed.anchor, seams.anchorSeam),
      head: projection.positionAt(addressed.head, seams.headSeam)
    };
    if (placed.anchor.isErr() || placed.head.isErr())
      return;
    if (placed.anchor.value !== current.anchor || placed.head.value !== current.head)
      transaction.setSelection(TextSelection.create(transaction.doc, placed.anchor.value, placed.head.value));
    return {
      type: "text",
      ...addressed,
      ...seams.anchorSeam > 0 ? { anchorSeam: seams.anchorSeam } : {},
      ...seams.headSeam > 0 ? { headSeam: seams.headSeam } : {}
    };
  }
  const read = projection.selectionAt(transaction);
  return read.isOk() ? read.value : undefined;
};
var structureRefusal = () => new CanonicalSessionError({
  ground: INTERNAL,
  reason: "refused",
  message: "The projection changed paragraph structure."
});
var visitSourceParagraphs = (blocks, visit, insideSkippedContinuation = false) => {
  for (const block of blocks)
    visitBlockSources(block, blocks, visit, insideSkippedContinuation);
};
var visitBlockSources = (block, container, visit, insideSkippedContinuation) => {
  if (block.type === "paragraph") {
    visit(block, container, insideSkippedContinuation);
    return;
  }
  if (block.type === "blockSdt" || block.type === "blockCustomXml") {
    visitSourceParagraphs(block.content, visit, insideSkippedContinuation);
    return;
  }
  if (block.type !== "table")
    return;
  const display = tableWithPhysicalColumns(block);
  if (display !== block) {
    const geometry = tableReviewGeometry(block);
    if (geometry !== undefined) {
      for (const row of block.rows)
        for (const cell of row.cells)
          if (!geometry.holdsCell(cell))
            visitSourceParagraphs(cell.content, visit, true);
    }
  }
  const rowSpans = calculateRowSpans(display);
  for (const [rowIndex, row] of display.rows.entries()) {
    let column = row.formatting?.gridBefore ?? 0;
    for (const cell of row.cells) {
      const skippedContinuation = isCellMergeContinuation(cell) && (rowSpans.get(`${rowIndex}-${column}`)?.skip ?? false);
      visitSourceParagraphs(cell.content, visit, insideSkippedContinuation || skippedContinuation);
      column += cell.formatting?.gridSpan ?? 1;
    }
  }
};
var visitTextBoxSources = (paragraph, visit) => {
  visitInlineContentSlots(paragraph, ({ item }) => {
    if (item.type !== "run")
      return;
    for (const content of item.content)
      if (content.type === "shape" && content.shape.textBody !== undefined)
        visitSourceParagraphs(content.shape.textBody.content, (source, container) => {
          visit(source, container);
          visitTextBoxSources(source, visit);
        });
  });
};
var collectSources = (content, start, end, takenElsewhere) => {
  const found = {
    located: new Map,
    boxed: new Map,
    idsByBlock: [],
    all: [],
    continuation: new Set,
    repeated: false
  };
  const at = { top: start, ids: [] };
  const visit = (source, container, continuation) => {
    found.all.push(source);
    visitTextBoxSources(source, (boxed, boxContent) => {
      if (boxed.paraId !== undefined && !found.boxed.has(boxed.paraId))
        found.boxed.set(boxed.paraId, {
          source: boxed,
          container: boxContent,
          top: at.top
        });
    });
    if (continuation)
      found.continuation.add(source);
    if (source.paraId === undefined)
      return;
    if (found.located.has(source.paraId) || takenElsewhere(source.paraId))
      found.repeated = true;
    found.located.set(source.paraId, { source, container, top: at.top });
    at.ids.push(source.paraId);
  };
  for (let top = start;top < end; top += 1) {
    at.top = top;
    at.ids = [];
    found.idsByBlock.push(at.ids);
    visitBlockSources(content[top] ?? panic("Missing story block"), content, visit, false);
  }
  return found;
};

class OpenComments {
  ids;
  kept;
  constructor(open) {
    this.ids = new Set(open);
    this.kept = open;
  }
  get current() {
    let same = this.kept.length === this.ids.size;
    let at = 0;
    for (const id of this.ids) {
      if (!same)
        break;
      same = this.kept[at] === id;
      at += 1;
    }
    if (!same)
      this.kept = [...this.ids];
    return this.kept;
  }
}
var NO_OPEN_COMMENTS = new Set;
var inlineRefusal = (message) => new CanonicalSessionError({
  ground: INTERNAL,
  reason: "refused",
  message
});
var showsComments = (paragraph) => {
  let shows = false;
  paragraph.descendants((node) => {
    if (node.type.name === COMMENT_RANGE_BOUNDARY_NODE_NAME || node.marks.some((mark) => mark.type.name === "comment"))
      shows = true;
    return !shows;
  });
  return shows;
};
var walkInline = (args, walk) => {
  const project = (projected) => {
    const inline = walk.inline === undefined ? projectCanonicalInline(projected) : walk.inline.project(projected);
    return inline.isOk() ? Result.ok(inline.value) : Result.err(inline.error.message);
  };
  if (!walk.deferInline || args.commentContext.openIds.size > 0 || walk.markersOf(args.source).length > 0 || showsComments(args.paragraph)) {
    const inline = project(args);
    if (inline.isErr())
      return inline;
    return Result.ok(() => inline);
  }
  const native = canonicalNativeCells(args.paragraph);
  if (native.isErr())
    return Result.err(native.error.message);
  const deferred = {
    ...args,
    commentContext: { ...args.commentContext, openIds: NO_OPEN_COMMENTS }
  };
  let inline;
  return Result.ok(() => inline ??= project(deferred));
};
var projectTextBoxParagraphs = ({
  box,
  offset,
  walk,
  paragraphs
}) => {
  const open = new OpenComments([]);
  const commentContext = {
    rangedIds: walk.facts.rangedIds,
    pointIds: walk.facts.pointIds,
    openIds: open.ids
  };
  box.descendants((node, childOffset) => {
    if (node.type.name !== "paragraph")
      return true;
    const paraId = node.attrs["paraId"];
    const located = typeof paraId === "string" ? walk.locateBoxed(paraId) : undefined;
    if (typeof paraId !== "string" || located === undefined || !walk.takeBoxed(located.source))
      return false;
    const inline = walkInline({
      source: located.source,
      paragraph: node,
      pairedBookmarkIds: walk.facts.pairedBookmarkIds,
      commentContext
    }, walk);
    if (inline.isOk())
      paragraphs.push({
        blockId: paraId,
        container: located.container,
        offset: offset + 1 + childOffset + 1,
        inline: inline.value,
        node,
        source: located.source
      });
    passCommentMarkers(walk.markersOf(located.source), open);
    return false;
  });
};
var projectBlock = (top, index, walk) => {
  const paragraphs = [];
  let local = true;
  let failure;
  const commentContext = {
    rangedIds: walk.facts.rangedIds,
    pointIds: walk.facts.pointIds,
    openIds: walk.open.ids
  };
  const visit = (node, offset, parent) => {
    if (failure !== undefined)
      return false;
    if (node.type.name === "textBox") {
      if (node.attrs["_docxPlacement"] === "standalone" && node.attrs["_docxHostParagraph"] != null && !walk.claimTextBoxHost())
        failure = structureRefusal();
      else
        projectTextBoxParagraphs({ box: node, offset, walk, paragraphs });
      return false;
    }
    if (node.type.name === "blockCommentRangeBoundary") {
      const { marker } = expectCommentRangeBoundaryAttrs(node);
      if (marker.type === "commentRangeStart")
        walk.open.ids.add(marker.id);
      else
        walk.open.ids.delete(marker.id);
      return false;
    }
    if (node.type.name !== "paragraph")
      return true;
    if (parent?.attrs["_omittedGridSlot"] != null)
      return false;
    if ((parent?.type.name === "blockSdt" || parent?.type.name === "blockCustomXml") && parent.attrs["_originallyEmpty"] === true)
      return false;
    const paraId = node.attrs["paraId"];
    const located = typeof paraId === "string" ? walk.locate(paraId) : undefined;
    if (typeof paraId !== "string" || located === undefined) {
      failure = structureRefusal();
      return false;
    }
    const { source, container } = located;
    if (!walk.take(source)) {
      failure = structureRefusal();
      return false;
    }
    if (located.top !== index)
      local = false;
    passCommentMarkers(walk.positionedComments.before.get(source), walk.open);
    const inline = walkInline({
      source,
      paragraph: node,
      pairedBookmarkIds: walk.facts.pairedBookmarkIds,
      commentContext
    }, walk);
    if (inline.isErr()) {
      failure = inlineRefusal(inline.error);
      return false;
    }
    paragraphs.push({
      blockId: paraId,
      container: container === walk.content ? undefined : container,
      offset: offset + 1,
      inline: inline.value,
      node,
      source
    });
    walk.passComments(source);
    passCommentMarkers(walk.positionedComments.after.get(source), walk.open);
    return false;
  };
  if (visit(top, 0, null) && top.content.size > 0)
    top.descendants((node, offset, parent) => visit(node, offset + 1, parent));
  if (failure !== undefined)
    return Result.err(failure);
  return Result.ok({ paragraphs, local });
};
var passCommentMarkers = (markers, open) => {
  for (const item of markers ?? []) {
    if (item.type === "commentRangeStart")
      open.ids.add(item.id);
    if (item.type === "commentRangeEnd")
      open.ids.delete(item.id);
  }
};
var commentPasser = (markersOf, open) => (paragraph) => passCommentMarkers(markersOf(paragraph), open);
var projectEveryBlock = ({
  doc,
  content,
  story,
  markersOf,
  inline,
  deferInline
}) => {
  const pairedBookmarkIds = collectPairedBookmarkIds(content);
  const rangedIds = new Set;
  const referencedIds = new Set;
  const commentWalk = {
    markersOf,
    visit(item) {
      if (item.type === "commentRangeStart")
        rangedIds.add(item.id);
      if (item.type === "commentReference")
        referencedIds.add(item.id);
    }
  };
  visitCommentMarkerItems(content, commentWalk);
  visitSourceParagraphs(content, (source) => visitTextBoxSources(source, (boxed) => visitCommentMarkerItems([boxed], commentWalk)));
  const facts = {
    pairedBookmarkIds,
    rangedIds,
    pointIds: new Set([...referencedIds].filter((id) => !rangedIds.has(id)))
  };
  const open = new OpenComments([]);
  const passComments = commentPasser(markersOf, open);
  const aligned = doc.childCount === content.length;
  const found = collectSources(content, 0, content.length, () => false);
  let reusable = aligned && !found.repeated;
  const sources = found.located;
  const allSources = new Set(found.all);
  const continuationSources = found.continuation;
  const idsByBlock = found.idsByBlock;
  const projectedSources = new Set;
  const projectedBoxed = new Set;
  const orderedSources = [...allSources];
  const sourceOrder = new Map(orderedSources.map((source, index) => [source, index]));
  const textBoxHosts = new Set;
  const positionedComments = positionedCommentGaps(content, continuationSources);
  let nextSource = 0;
  const walk = {
    facts,
    open,
    content,
    locate: (paraId) => sources.get(paraId),
    locateBoxed: (paraId) => found.boxed.get(paraId),
    takeBoxed: (source) => {
      if (projectedBoxed.has(source))
        return false;
      projectedBoxed.add(source);
      return true;
    },
    markersOf,
    claimTextBoxHost: () => {
      reusable = false;
      let index = nextSource;
      while (index < orderedSources.length && continuationSources.has(orderedSources[index] ?? panic("No source")))
        index += 1;
      const host = orderedSources[index];
      if (host === undefined || !holdsTextBox(host))
        return false;
      textBoxHosts.add(host);
      nextSource = index + 1;
      passCommentMarkers(positionedComments.before.get(host), open);
      passComments(host);
      passCommentMarkers(positionedComments.after.get(host), open);
      return true;
    },
    take: (source) => {
      if (projectedSources.has(source))
        return false;
      projectedSources.add(source);
      nextSource = (sourceOrder.get(source) ?? panic("Unordered source")) + 1;
      return true;
    },
    passComments,
    positionedComments,
    inline,
    deferInline
  };
  const blocks = [];
  for (let index = 0;index < doc.childCount; index += 1) {
    const node = doc.child(index);
    const openBefore = open.current;
    const projected = projectBlock(node, index, walk);
    if (projected.isErr())
      return projected;
    if (!projected.value.local)
      reusable = false;
    blocks.push({
      node,
      source: aligned ? content[index] : undefined,
      paragraphs: projected.value.paragraphs,
      sourceIds: aligned ? idsByBlock[index] ?? [] : [],
      openBefore,
      openAfter: open.current
    });
  }
  if (projectedSources.size + continuationSources.size + textBoxHosts.size !== allSources.size || [...projectedSources].some((source) => continuationSources.has(source) || textBoxHosts.has(source)) || [...textBoxHosts].some((source) => continuationSources.has(source))) {
    return refuse("The projection changed paragraph structure.", INTERNAL);
  }
  return Result.ok(new CanonicalProjection({
    doc,
    story,
    content,
    blocks,
    index: ParagraphIdIndex.of(blocks),
    facts,
    reusable
  }));
};
var projectChangedBlocks = (previous, { doc, content, story, markersOf, inline }) => {
  if (!previous.reusable || !sameStory(previous.story, story))
    return;
  const before = previous.blocks;
  const count = content.length;
  if (doc.childCount !== count)
    return;
  const unchanged = (block, at) => block !== undefined && block.source === content[at] && block.node === doc.child(at);
  let start = 0;
  while (start < count && start < before.length && unchanged(before[start], start))
    start += 1;
  let after = 0;
  while (after < count - start && after < before.length - start && unchanged(before[before.length - 1 - after], count - 1 - after))
    after += 1;
  const end = before.length - after;
  const newEnd = count - after;
  if (!sameIdOrder(storyFactContributions(previous.content.slice(start, end), markersOf), storyFactContributions(content.slice(start, newEnd), markersOf)))
    return;
  const removed = new Set;
  for (let index = start;index < end; index += 1)
    for (const id of before[index]?.sourceIds ?? [])
      removed.add(id);
  const found = collectSources(content, start, newEnd, (paraId) => previous.index.get(paraId) !== undefined && !removed.has(paraId));
  if (found.repeated)
    return;
  const sources = found.located;
  const continuationSources = found.continuation;
  const open = new OpenComments(before[start - 1]?.openAfter ?? []);
  const projectedSources = new Set;
  const projectedBoxed = new Set;
  const walk = {
    facts: previous.facts,
    open,
    content,
    locate: (paraId) => sources.get(paraId),
    locateBoxed: (paraId) => found.boxed.get(paraId),
    takeBoxed: (source) => {
      if (projectedBoxed.has(source))
        return false;
      projectedBoxed.add(source);
      return true;
    },
    markersOf,
    claimTextBoxHost: () => false,
    take: (source) => {
      if (projectedSources.has(source))
        return false;
      projectedSources.add(source);
      return true;
    },
    passComments: commentPasser(markersOf, open),
    positionedComments: positionedCommentGaps(content.slice(start, newEnd), continuationSources),
    inline,
    deferInline: false
  };
  const window = [];
  for (let index = start;index < newEnd; index += 1) {
    const node = doc.child(index);
    const openBefore = open.current;
    const projected = projectBlock(node, index, walk);
    if (projected.isErr() || !projected.value.local)
      return;
    window.push({
      node,
      source: content[index],
      paragraphs: projected.value.paragraphs,
      sourceIds: found.idsByBlock[index - start] ?? [],
      openBefore,
      openAfter: open.current
    });
  }
  if (projectedSources.size + continuationSources.size !== found.all.length || [...projectedSources].some((source) => continuationSources.has(source)))
    return;
  const following = before[end];
  if (following !== undefined && !sameIdOrder(open.current, following.openBefore))
    return;
  const blocks = [...before.slice(0, start), ...window, ...before.slice(end)];
  return new CanonicalProjection({
    doc,
    story,
    content,
    blocks,
    index: previous.index.replaced({ start, end, removed, window, blocks }),
    facts: previous.facts,
    reusable: true
  });
};
var project = ({
  document,
  styles,
  story = OP_STORIES.MAIN,
  caches,
  previous,
  deferInline
}) => {
  const body = findStoryBody(document, story);
  if (!body)
    return refuse("The canonical story no longer exists.", STALE);
  const currentStyles = Object.hasOwn(document.package, "styles") ? document.package.styles : styles;
  const options = {
    ...storyConversionOptions({
      styles: currentStyles,
      theme: document.package.theme,
      numbering: document.package.numbering
    }),
    tableReviewGeometry: "physical"
  };
  const converted = Result.try({
    try: () => {
      if (story === OP_STORIES.MAIN)
        return toProseDoc(document, caches === undefined ? options : { ...options, blockCache: caches.blocks });
      if (story.kind === "header" || story.kind === "footer")
        return headerFooterToProseDoc(body.content, options);
      return footnoteToProseDoc(body.content, options);
    },
    catch: (cause) => new CanonicalSessionError({
      ground: INTERNAL,
      reason: "refused",
      message: `Canonical projection failed: ${cause instanceof Error ? cause.message : String(cause)}`
    })
  });
  if (converted.isErr())
    return converted;
  const walk = {
    doc: converted.value,
    content: body.content,
    story,
    markersOf: caches?.comments.read ?? paragraphCommentMarkers,
    inline: caches?.inline,
    deferInline: deferInline === true && previous === undefined
  };
  const kept = previous === undefined ? undefined : projectChangedBlocks(previous, walk);
  const result = kept === undefined ? projectEveryBlock(walk) : Result.ok(kept);
  if (result.isOk() && !markupViewSources.has(result.value.doc))
    markupViewSources.set(result.value.doc, {
      document,
      story,
      options
    });
  return result;
};
var intentStory = (intent) => {
  switch (intent.type) {
    case "setHyperlink":
    case "removeHyperlink":
    case "insertHyperlink":
    case "replaceFragment":
    case "pasteBlocks":
    case "replaceText":
    case "formatRun":
    case "insertAtom":
      return intent.from.story;
    case "moveFragment":
    case "moveBlocks":
      return intent.target.story;
    case "generateTOC":
    case "splitParagraph":
    case "formatParagraph":
      return intent.at.story;
    case "setList": {
      const first = intent.items.at(0);
      return first?.at.story ?? panic("A list intent requires a paragraph.");
    }
    case "joinParagraphs":
    case "insertParagraphs":
    case "deleteParagraphs":
      return intent.story;
    case "table":
    case "tableRow":
    case "tableBlock":
      return intent.operation.story;
    default: {
      const unreachable = intent;
      return unreachable;
    }
  }
};
var UNDO_GROUP_WINDOW_MS = 500;
var samePosition = (left, right) => sameStory(left.story, right.story) && left.blockId === right.blockId && left.offset === right.offset && (left.zeroWidthBefore ?? 0) === (right.zeroWidthBefore ?? 0);
var sameSelection = (left, right) => left.type === right.type && samePosition(left.anchor, right.anchor) && samePosition(left.head, right.head);
var undoOpsOf = (group) => group.undo.type === "replayed" ? group.undo.inverse : group.entries.toReversed().flatMap((entry) => entry.inverse);
var continuesGroup = (previous, next) => {
  switch (next.semantic) {
    case "typing":
    case "deleteBackward":
    case "deleteForward":
      return previous.grouping === "run" && next.grouping === "run" && previous.semantic === next.semantic && previous.boundary === next.boundary && next.time >= previous.time && next.time - previous.time <= UNDO_GROUP_WINDOW_MS && sameSelection(previous.postSelection, next.preSelection) && samePosition(next.preSelection.anchor, next.preSelection.head);
    case "composition":
      return next.grouping === "compositionCorrection" && previous.semantic === "composition" && previous.boundary === next.boundary && sameSelection(previous.postSelection, next.preSelection);
    case "paste":
    case "replacement":
    case "structure":
      return false;
    default: {
      const unreachable = next.semantic;
      return panic(`Unknown canonical input semantic ${unreachable}`);
    }
  }
};
var authorizedProjections = new WeakMap;
var canonicalProjectionAuthorization = (transaction, session) => {
  const authorization = authorizedProjections.get(transaction);
  if (authorization?.session === session && authorization.version === session.version && transaction.doc.eq(authorization.doc))
    return authorization;
  return;
};
var isCanonicalProjectionTransaction = (transaction, session) => canonicalProjectionAuthorization(transaction, session) !== undefined;
var nodeShapeOf = (node) => JSON.stringify({
  type: node.type.name,
  attrs: node.attrs,
  children: node.content.content.map((child) => ({
    type: child.type.name,
    marks: child.marks.map((mark) => mark.toJSON())
  }))
});
var projectionChangeOf = (projected, published) => {
  const at = projected.content.findDiffStart(published.content);
  if (at === null)
    return "a plugin appended a document change";
  const expected = projected.resolve(Math.min(at, projected.content.size));
  const actual = published.resolve(Math.min(at, published.content.size));
  return `a plugin changed the ${expected.parent.type.name} in body block ${expected.index(0)} from ${nodeShapeOf(expected.parent)} to ${nodeShapeOf(actual.parent)}`;
};
var publishCanonicalProjection = ({
  state,
  commit,
  session
}) => {
  const authorization = canonicalProjectionAuthorization(commit.transaction, session);
  if (authorization === undefined)
    return refuse("The staged canonical projection is unauthorized.", INTERNAL);
  const applied = Result.try({
    try: () => state.applyTransaction(commit.transaction),
    catch: (cause) => new CanonicalSessionError({
      ground: INTERNAL,
      reason: "refused",
      message: `Canonical plugin staging failed: ${cause instanceof Error ? cause.message : String(cause)}`
    })
  });
  if (applied.isErr())
    return applied;
  const staged = applied.value;
  if (!staged.transactions.includes(commit.transaction))
    return refuse("A plugin refused or changed the canonical projection: a plugin filtered the projection transaction.", HOST_TRANSACTION);
  if (!staged.state.doc.eq(commit.projection.doc) || staged.transactions.some((transaction) => transaction.docChanged && !isCanonicalProjectionTransaction(transaction, session)))
    return refuse(`A plugin refused or changed the canonical projection: ${projectionChangeOf(commit.projection.doc, staged.state.doc)}.`, HOST_TRANSACTION);
  const published = commit.publish();
  if (published.isErr())
    return published;
  const source = markupViewSources.get(authorization.doc);
  markupViewStateSources.set(staged.state, {
    ...source,
    document: commit.document,
    story: commit.projection.story
  });
  return Result.ok(staged);
};
var storyProjectionKey = (story) => {
  switch (story.kind) {
    case "header":
    case "footer":
      return `${story.kind}:${story.rId}`;
    case "footnote":
    case "endnote":
      return `${story.kind}:${story.id}`;
    default: {
      const unreachable = story;
      return panic(`Unknown canonical story ${unreachable}`);
    }
  }
};
var sameStoryParts = (left, right) => ["headers", "footers"].every((kind) => canonicalJson([...left.package[kind]?.keys() ?? []].toSorted()) === canonicalJson([...right.package[kind]?.keys() ?? []].toSorted()));
var saveBaselineOf = (saved, buffer) => {
  const baseline = {
    originalBuffer: buffer,
    package: {
      document: { ...saved.package.document, content: [] },
      ...saved.package.headers === undefined ? {} : { headers: saved.package.headers },
      ...saved.package.footers === undefined ? {} : { footers: saved.package.footers }
    }
  };
  copyHeaderFooterBaselineHandles(baseline, saved);
  return baseline;
};
var noteParagraphsOf = (document) => {
  const paragraphs = new Map;
  const notes = [
    ...(document.package.footnotes ?? []).map(({ id, content }) => ({
      story: { kind: "footnote", id },
      content
    })),
    ...(document.package.endnotes ?? []).map(({ id, content }) => ({
      story: { kind: "endnote", id },
      content
    }))
  ];
  for (const { story, content } of notes)
    for (const { paragraph } of paragraphsThroughTextBoxes(document, story))
      if (paragraph.paraId !== undefined)
        paragraphs.set(paragraph.paraId.toUpperCase(), {
          paragraph,
          note: content
        });
  return paragraphs;
};
var storyParagraphsOf = (document) => {
  const paragraphs = new Map;
  for (const story of documentStories(document))
    for (const { paragraph } of paragraphsThroughTextBoxes(document, story))
      if (paragraph.paraId !== undefined)
        paragraphs.set(paragraph.paraId.toUpperCase(), paragraph);
  return paragraphs;
};

class CanonicalSession {
  currentDocument;
  currentProjection;
  sourceBlockIds;
  currentVersion = 0;
  saveTouched;
  touchedSinceOpen;
  openedDocument;
  saveStructure;
  saveBaseline;
  pendingSaveBaseline = null;
  mutationOps;
  intentIdAllocator = null;
  hasMutationOps() {
    return this.mutationOps !== null;
  }
  attachMutationOps(ops) {
    this.mutationOps = ops;
  }
  requireMutationOps() {
    if (this.mutationOps === null) {
      return panic("CanonicalSession mutation ops were used before they were attached.");
    }
    return this.mutationOps;
  }
  allocateIntentIds(...args) {
    if (this.intentIdAllocator === null) {
      this.intentIdAllocator = this.requireMutationOps().createEditorIntentIdAllocator();
    }
    return this.intentIdAllocator(...args);
  }
  mode = { type: "editing" };
  allocatedBlockIds = new Set;
  nextBlockId = 1;
  leased;
  sourceOwners = new Map;
  storyProjections = new Map;
  currentSelection = null;
  storySelections = new Map;
  applied = [];
  groupingBoundary = 0;
  lifecycle = {
    type: "committed"
  };
  undone = [];
  historyDropListeners = new Set;
  committedListeners = new Set;
  newOpId;
  styles;
  sourceRestores;
  get sourceMintedParaIds() {
    return new Set(this.sourceRestores.flatMap(({ minted }) => minted));
  }
  heldUnreferencedNotes;
  referencedHeaderFootersAtOpen;
  retiredHeaderFootersCache;
  caches;
  lockAdmission;
  constructor({
    document,
    projection,
    styles,
    sourceRestores = [],
    saveSource,
    caches,
    idLease,
    newOpId = () => crypto.randomUUID(),
    mutationOps = null,
    lockAdmission = CANONICAL_ADMISSION.edit
  }) {
    this.lockAdmission = lockAdmission;
    this.newOpId = newOpId;
    this.mutationOps = mutationOps;
    this.leased = idLease === undefined ? undefined : new CanonicalIdLease(idLease, document);
    this.sourceRestores = saveSource?.sourceRestores ?? sourceRestores;
    this.caches = caches;
    this.heldUnreferencedNotes = saveSource?.heldUnreferencedNotes ?? notesHeldWithoutReference(document);
    this.referencedHeaderFootersAtOpen = saveSource?.referencedHeaderFootersAtOpen ?? referencedHeaderFooters(document);
    this.openedDocument = saveSource?.openedDocument ?? document;
    this.saveTouched = new Set(saveSource?.saveTouched);
    this.touchedSinceOpen = new Set(saveSource?.touchedSinceOpen);
    this.saveStructure = saveSource?.saveStructure ?? "stable";
    this.saveBaseline = saveSource?.saveBaseline ?? null;
    this.currentDocument = document;
    this.currentProjection = projection;
    const blockIds = packageParagraphIds(document.package);
    this.sourceBlockIds = saveSource?.sourceBlockIds ?? new Set(blockIds);
    for (const blockId of blockIds)
      this.allocatedBlockIds.add(blockId.toUpperCase());
    this.advanceBlockId();
    this.styles = styles == null ? styles : structuredClone(styles);
    this.rememberSources(document.package.document.content);
  }
  fork() {
    const document = cloneDocumentWithParagraphPropertySources(this.document);
    return seedCanonicalSession(document, document.package.styles, { mutationOps: this.mutationOps, lockAdmission: this.lockAdmission }, this);
  }
  getCommittedComments() {
    return structuredClone(survivingComments(this.currentDocument));
  }
  get editingMode() {
    return this.mode.type;
  }
  setMode(mode) {
    if (this.mode.type !== mode.type || this.mode.type === "suggesting" && mode.type === "suggesting" && this.mode.author !== mode.author)
      this.breakUndoGroup();
    this.mode = mode.type === "editing" ? { type: "editing" } : { type: "suggesting", author: mode.author };
  }
  hasStyle(styleId) {
    return (this.styles ?? this.currentDocument.package.styles)?.styles.some((style) => style.styleId === styleId) ?? false;
  }
  advanceBlockId() {
    while (this.allocatedBlockIds.has(this.nextBlockId.toString(16).padStart(8, "0").toUpperCase()))
      this.nextBlockId += 1;
  }
  freshBlockId() {
    if (this.leased !== undefined) {
      const fresh = this.freshBlockIds([1]);
      if (fresh.isErr())
        return fresh;
      const id = fresh.value[0]?.[0];
      return id === undefined ? refuse("The paragraph identity lease is exhausted.", ID_SPACE) : Result.ok(id);
    }
    if (this.nextBlockId > 2147483647)
      return refuse("The paragraph identity space is exhausted.", ID_SPACE);
    return Result.ok(this.nextBlockId.toString(16).padStart(8, "0").toUpperCase());
  }
  freshBlockIds(counts) {
    const total = counts.reduce((sum, count) => sum + count, 0);
    const ids = [];
    if (this.leased !== undefined) {
      const leased = freshLeasedIds({
        lease: this.leased.lease,
        kind: ID_LEASE_KINDS.PARAGRAPH,
        count: total,
        taken: (id) => this.allocatedBlockIds.has(formatParaId(id))
      });
      if (leased.length < total)
        return refuse("The paragraph identity lease is exhausted.", ID_SPACE);
      ids.push(...leased.map(formatParaId));
    }
    for (let candidate = this.nextBlockId;ids.length < total; candidate += 1) {
      if (candidate > 2147483647)
        return refuse("The paragraph identity space is exhausted.", ID_SPACE);
      const id = candidate.toString(16).padStart(8, "0").toUpperCase();
      if (!this.allocatedBlockIds.has(id))
        ids.push(id);
    }
    const groups = [];
    let offset = 0;
    for (const count of counts) {
      groups.push(ids.slice(offset, offset + count));
      offset += count;
    }
    return Result.ok(groups);
  }
  intentMode(document, intent) {
    const leased = this.leased === undefined ? {} : { idLease: this.leased.lease };
    if (this.mode.type === "editing" && !this.intentNeedsIdentityIds(document, intent))
      return {
        type: "editing",
        reservedBlockIds: this.allocatedBlockIds,
        ...leased
      };
    const ids = this.allocateIntentIds(document, intent, this.leased?.lease);
    return this.mode.type === "editing" ? {
      type: "editing",
      newIds: ids.newIds,
      reservedBlockIds: this.allocatedBlockIds,
      ...leased
    } : {
      type: "suggesting",
      reservedBlockIds: this.allocatedBlockIds,
      ...leased,
      revision: {
        id: ids.revisionId,
        author: this.mode.author,
        date: new Date().toISOString()
      },
      newIds: ids.newIds
    };
  }
  intentNeedsIdentityIds(document, intent) {
    let blockIds;
    switch (intent.type) {
      case "table":
      case "tableRow":
      case "tableBlock":
      case "insertParagraphs":
      case "deleteParagraphs":
        return true;
      case "generateTOC":
      case "setList":
      case "formatParagraph":
        return false;
      case "setHyperlink":
      case "removeHyperlink":
      case "insertHyperlink":
      case "replaceFragment":
      case "pasteBlocks":
      case "moveFragment":
      case "moveBlocks":
        return true;
      case "replaceText":
      case "insertAtom":
      case "formatRun":
        if (intent.from.blockId !== intent.to.blockId)
          return true;
        blockIds = [intent.from.blockId];
        break;
      case "splitParagraph":
        if (intent.to !== undefined && intent.at.blockId !== intent.to.blockId)
          return true;
        blockIds = [intent.at.blockId];
        break;
      case "joinParagraphs":
        blockIds = [intent.blockId, intent.nextBlockId];
        break;
      default: {
        const unreachable = intent;
        return unreachable;
      }
    }
    const hasIdentity = (value) => {
      if (typeof value !== "object" || value === null)
        return false;
      if (Array.isArray(value))
        return value.some(hasIdentity);
      if ("id" in value && typeof value.id === "number" && (("author" in value) || ("sdtType" in value)))
        return true;
      return Object.values(value).some(hasIdentity);
    };
    const story = intentStory(intent);
    return blockIds.some((blockId) => {
      const paragraph = document === this.currentDocument && story === OP_STORIES.MAIN ? this.currentProjection.paragraph(blockId)?.source : findStoryBody(document, story)?.content.find((block) => block.type === "paragraph" && block.paraId === blockId);
      return paragraph !== undefined && hasIdentity(paragraph);
    });
  }
  rememberSources(blocks) {
    for (const block of blocks) {
      if (block.type === "paragraph" && block.paraId !== undefined)
        this.sourceOwners.set(block.paraId, block);
    }
  }
  get document() {
    if (this.isComposing)
      throw new CanonicalSessionError({
        ground: COMPOSING,
        reason: "refused",
        message: "Composition must finish before taking a snapshot."
      });
    return this.currentDocument;
  }
  retiredHeaderFooters() {
    const document = this.currentDocument;
    if (this.retiredHeaderFootersCache?.document !== document)
      this.retiredHeaderFootersCache = {
        document,
        retired: retiredHeaderFooters(document, this.referencedHeaderFootersAtOpen)
      };
    return this.retiredHeaderFootersCache.retired;
  }
  captureSaveSnapshot() {
    if (this.isComposing)
      throw new CanonicalSessionError({
        ground: { condition: CANONICAL_CONDITION.composing },
        reason: "refused",
        message: "Composition must finish before saving the canonical document."
      });
    const retainedBlockIdKeys = new Set([
      ...this.sourceBlockIds,
      ...this.saveBaseline?.blockIds ?? [],
      ...packageParagraphIds(this.currentDocument.package)
    ].map((blockId) => blockId.toUpperCase()));
    const document = withUneditedSourceRestored(cloneDocumentWithParagraphPropertySources(this.currentDocument), this.sourceRestores);
    const noteParagraphs = this.noteParagraphChanges();
    return {
      document,
      ...this.saveBaseline === null ? {} : {
        saveBaseline: {
          buffer: this.saveBaseline.buffer,
          document: this.saveBaseline.document
        }
      },
      version: this.currentVersion,
      changedBlockIds: [...this.saveTouched].filter((blockId) => retainedBlockIdKeys.has(blockId.toUpperCase())),
      structure: this.saveStructure,
      heldUnreferencedNotes: this.heldUnreferencedNotes,
      referencedHeaderFootersAtOpen: this.referencedHeaderFootersAtOpen,
      noteParagraphs,
      restoredSinceSource: this.paragraphsRestoredSinceSource(new Set(noteParagraphs.changedSinceSource.map((id) => id.toUpperCase())))
    };
  }
  paragraphsRestoredSinceSource(changedNotes) {
    if (this.touchedSinceOpen.size === 0)
      return [];
    const current = storyParagraphsOf(this.currentDocument);
    const opened = storyParagraphsOf(this.openedDocument);
    const neighbours = (paragraphs) => {
      const ids = [...paragraphs.keys()];
      return new Map(ids.map((id, index) => [
        id,
        `${ids[index - 1] ?? ""}|${ids[index + 1] ?? ""}`
      ]));
    };
    const currentNeighbours = neighbours(current);
    const openedNeighbours = neighbours(opened);
    return [...this.touchedSinceOpen].filter((id) => {
      const key = id.toUpperCase();
      const now = current.get(key);
      const then = opened.get(key);
      return now !== undefined && then !== undefined && !changedNotes.has(key) && currentNeighbours.get(key) === openedNeighbours.get(key) && (now === then || canonicalJson(now) === canonicalJson(then));
    });
  }
  noteParagraphChanges() {
    if (this.touchedSinceOpen.size === 0)
      return { touched: [], changedSinceSource: [] };
    const current = noteParagraphsOf(this.currentDocument);
    const opened = noteParagraphsOf(this.openedDocument);
    const isNote = (id) => current.has(id.toUpperCase()) || opened.has(id.toUpperCase());
    const noteJson = new Map;
    const jsonOf = (note) => {
      const known = noteJson.get(note);
      if (known !== undefined)
        return known;
      const json = canonicalJson(note);
      noteJson.set(note, json);
      return json;
    };
    return {
      touched: [...this.saveTouched].filter(isNote),
      changedSinceSource: [...this.touchedSinceOpen].filter((id) => {
        const now = current.get(id.toUpperCase());
        const then = opened.get(id.toUpperCase());
        if (now === undefined || then === undefined)
          return now !== then;
        if (now.paragraph !== then.paragraph && canonicalJson(now.paragraph) !== canonicalJson(then.paragraph))
          return true;
        return now.note !== then.note && jsonOf(now.note) !== jsonOf(then.note);
      })
    };
  }
  beginSaveBaseline(version) {
    if (this.isComposing || version !== this.currentVersion)
      return false;
    this.pendingSaveBaseline = {
      version,
      blockIds: packageParagraphIds(this.currentDocument.package),
      touched: new Set,
      structure: "stable"
    };
    return true;
  }
  completeSaveBaseline(version, saved) {
    const pending = this.pendingSaveBaseline;
    if (pending?.version !== version)
      return false;
    this.pendingSaveBaseline = null;
    const blockIds = packageParagraphIds(saved.package);
    const buffer = saved.originalBuffer;
    if (buffer === undefined || getDocumentSourceBaseline(saved).type !== "captured" || blockIds.length !== pending.blockIds.length || blockIds.some((blockId, index) => blockId.toUpperCase() !== pending.blockIds[index]?.toUpperCase()) || !sameStoryParts(saved, this.currentDocument))
      return false;
    this.saveBaseline = {
      version,
      blockIds,
      buffer,
      document: saveBaselineOf(saved, buffer)
    };
    this.saveTouched = pending.touched;
    this.saveStructure = pending.structure;
    return true;
  }
  get projection() {
    return this.currentProjection;
  }
  editCaretAt(projection, position) {
    const caret = this.currentSelection;
    if (caret === null || caret.type !== "text" || caret.anchor.offset !== caret.head.offset || caret.anchor.blockId !== caret.head.blockId || (caret.anchor.zeroWidthBefore ?? null) !== (caret.head.zeroWidthBefore ?? null) || !sameStory(caret.head.story, projection.story))
      return;
    const shown = projection.positionAt(caret.head);
    return shown.isOk() && shown.value === position ? caret.head : undefined;
  }
  get selection() {
    return this.currentSelection;
  }
  recordStorySelection(state, story) {
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const projection = projected.value;
    if (state.doc !== projection.doc && !state.doc.eq(projection.doc))
      return refuse("The story editor shows a stale canonical projection.", STALE);
    const selection = projection.selectionAt(state);
    if (selection.isErr()) {
      this.storySelections.delete(storyProjectionKey(story));
      return selection;
    }
    this.storySelections.set(storyProjectionKey(story), selection.value);
    return Result.ok(undefined);
  }
  storySelection(story) {
    return this.storySelections.get(storyProjectionKey(story)) ?? null;
  }
  get reservedBlockIds() {
    return this.allocatedBlockIds;
  }
  get idLease() {
    return this.leased?.lease;
  }
  adoptIdLease(lease) {
    if (this.leased !== undefined)
      return refuse("The session already holds an id lease.", INVALID_REQUEST);
    if (this.currentVersion !== 0)
      return refuse("The session was edited before it took an id lease.", INVALID_REQUEST);
    this.leased = new CanonicalIdLease(lease, this.currentDocument);
    return Result.ok(undefined);
  }
  extendIdLease(lease) {
    if (this.leased === undefined)
      return refuse("The session was created without an id lease.", INVALID_REQUEST);
    this.leased.extend(lease);
    return Result.ok(undefined);
  }
  get version() {
    return this.currentVersion;
  }
  get canUndo() {
    return this.applied.length > 0;
  }
  get canRedo() {
    return this.undone.length > 0;
  }
  get isComposing() {
    return this.lifecycle.type === "composing";
  }
  breakUndoGroup() {
    this.groupingBoundary += 1;
  }
  beginComposition() {
    if (this.isComposing)
      return refuse("A canonical composition is already pending.", COMPOSING);
    this.lifecycle = { type: "composing" };
    this.breakUndoGroup();
    return Result.ok(undefined);
  }
  endComposition() {
    this.lifecycle = { type: "committed" };
    this.breakUndoGroup();
  }
  checkState(state, projection = this.projection) {
    if (this.isComposing)
      return refuse("Composition must finish before committing another edit.", COMPOSING);
    if (state.doc !== projection.doc && !state.doc.eq(projection.doc)) {
      return refuse("The input uses a stale canonical projection.", STALE);
    }
    return Result.ok(undefined);
  }
  prepareReplace(state, {
    from,
    to,
    text,
    story = OP_STORIES.MAIN,
    semantic = "replacement",
    compositionPhase,
    time = Date.now()
  }) {
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const projection = projected.value;
    const checked = this.checkState(state, projection);
    if (checked.isErr())
      return checked;
    if (!Number.isFinite(time))
      return refuse("The input time is invalid.", INVALID_REQUEST);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to > projection.doc.content.size || from > to || hasIllegalXmlCharacters(text) || /[\t\r\n]/u.test(text)) {
      return refuse("Canonical input accepts a well-formed text replacement.", INVALID_REQUEST);
    }
    if (from === to && text.length === 0)
      return noChange("The input makes no text change.");
    const replacesStructuralSelection = state.selection instanceof AllSelection && from === state.selection.from && to === state.selection.to;
    if (state.selection instanceof CellSelection) {
      if (from !== state.selection.from || to !== state.selection.to)
        return refuse("A replacement range cannot partially address a cell selection.", INVALID_REQUEST);
      const ranges = canonicalCellSelectionRanges(state.selection);
      if (ranges.length === 0)
        return refuse("The selected cells contain no editable text.", INVALID_REQUEST);
      const intents = [];
      let first = true;
      for (const range of ranges) {
        const edges = projection.rangeEdgesAt(range.from, range.to);
        const cellFrom = projection.inputAddressAt(range.from, edges.start);
        if (cellFrom.isErr())
          return cellFrom;
        const cellTo = projection.inputAddressAt(range.to, edges.end);
        if (cellTo.isErr())
          return cellTo;
        intents.push({
          type: "replaceText",
          from: cellFrom.value,
          to: cellTo.value,
          text: first ? text : ""
        });
        first = false;
      }
      return this.prepareIntents(state, { intents, semantic });
    }
    const { from: inputFrom, to: inputTo } = rangeAcrossGroupDrawings(state.doc, replacesStructuralSelection ? canonicalSelectionRange(state) : { from, to });
    const edges = inputFrom === inputTo ? { start: "caret", end: "caret" } : projection.rangeEdgesAt(inputFrom, inputTo);
    const editCaret = this.editCaretAt(projection, inputFrom);
    const start = inputFrom === inputTo && editCaret !== undefined ? Result.ok(editCaret) : projection.inputAddressAt(inputFrom, edges.start);
    if (start.isErr())
      return start;
    const end = inputFrom === inputTo ? start : projection.inputAddressAt(inputTo, edges.end);
    if (end.isErr())
      return end;
    const preSelection = projection.selectionAt(state);
    if (preSelection.isErr())
      return preSelection;
    const inside = controlEdgesAt(state.doc, inputFrom, inputTo);
    const intent = {
      type: "replaceText",
      from: start.value,
      to: end.value,
      text,
      ...Object.keys(inside).length === 0 ? {} : { inside },
      ...state.storedMarks === null ? {} : {
        runPropsPatch: runFormattingPatchFromMarks(state.selection.$from.marks(), state.storedMarks)
      }
    };
    const compiled = this.requireMutationOps().compileEditorIntent(this.currentDocument, {
      intent,
      mode: this.intentMode(this.currentDocument, intent)
    });
    if (compiled.isErr()) {
      return compiled.error.reason === DOCUMENT_OP_REFUSAL_REASONS.NO_CHANGE ? noChange(compiled.error.message) : refuseOp(compiled.error);
    }
    const { ops, selection: caret } = compiled.value;
    const postSelection = {
      type: "text",
      anchor: caret,
      head: caret
    };
    const preDocument = this.currentDocument;
    const isCaret = state.selection.empty;
    const deletion = isCaret && text.length === 0 && (semantic === "deleteBackward" || semantic === "deleteForward") ? deletionRange(state, semantic === "deleteBackward" ? "backward" : "forward") : null;
    const run = isCaret && (semantic === "typing" && from === to && from === state.selection.head || deletion?.isOk() && deletion.value.from === from && deletion.value.to === to);
    const grouping = run ? "run" : "isolated";
    const groupingKey = {
      preSelection: preSelection.value,
      postSelection,
      semantic,
      grouping: compositionPhase === "correction" ? "compositionCorrection" : grouping,
      time,
      boundary: this.groupingBoundary
    };
    const group = this.applied.at(-1);
    const previous = group?.entries.at(-1);
    const joins = group !== undefined && previous !== undefined && continuesGroup(previous, groupingKey);
    return this.stage({
      state,
      story,
      ops,
      selection: postSelection,
      origin: "input",
      history: joins ? "joined" : "opened",
      ...semantic === "typing" && inputFrom === inputTo && text.length > 0 ? { typing: { at: start.value, after: caret, text } } : {},
      ...compiled.value.applied === undefined ? {} : { stagedApplied: compiled.value.applied },
      onPublish: (inverse, version, shown) => {
        const entry = {
          type: "applied",
          ops,
          inverse,
          ...groupingKey,
          preDocument,
          postDocument: this.currentDocument,
          version,
          origin: "input"
        };
        if (group !== undefined && joins) {
          group.entries.push(entry);
          group.postSelection = shown;
        } else {
          this.applied.push({
            entries: [entry],
            undo: { type: "entries" },
            preSelection: preSelection.value,
            postSelection: shown
          });
        }
        this.undone.length = 0;
      }
    });
  }
  prepareCellSelectionStructure(state, structure, {
    resourceOps = [],
    semantic = "structure",
    story = OP_STORIES.MAIN
  } = {}) {
    if (!(state.selection instanceof CellSelection))
      return refuse("The structural edit needs a cell selection.", INVALID_REQUEST);
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const projection = projected.value;
    const intents = [];
    let first;
    for (const range of canonicalCellSelectionRanges(state.selection)) {
      const edges = projection.rangeEdgesAt(range.from, range.to);
      const cellFrom = projection.inputAddressAt(range.from, edges.start);
      if (cellFrom.isErr())
        return cellFrom;
      const cellTo = projection.inputAddressAt(range.to, edges.end);
      if (cellTo.isErr())
        return cellTo;
      first ??= cellFrom.value;
      if (cellFrom.value.blockId !== cellTo.value.blockId || cellFrom.value.offset !== cellTo.value.offset)
        intents.push({
          type: "replaceText",
          from: cellFrom.value,
          to: cellTo.value,
          text: ""
        });
    }
    if (first === undefined)
      return refuse("The cell selection is empty.", INVALID_REQUEST);
    intents.push(structure({ ...first, offset: 0, zeroWidthBefore: 0 }));
    return this.prepareIntents(state, { intents, resourceOps, semantic });
  }
  prepareIntent(state, intent) {
    return this.prepareIntents(state, { intents: [intent] });
  }
  prepareIntents(state, {
    intents,
    resourceOps = [],
    semantic = "structure",
    contentStory
  }) {
    const first = intents.at(0);
    if (first === undefined)
      return noChange("The intent batch is empty.");
    const story = intentStory(first);
    if (intents.some((intent) => !sameStory(story, intentStory(intent))))
      return refuse("A compound input must address one story.", INVALID_REQUEST);
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const checked = this.checkState(state, projected.value);
    if (checked.isErr())
      return checked;
    const preSelection = projected.value.selectionAt(state);
    if (preSelection.isErr())
      return preSelection;
    let document = this.currentDocument;
    let postSelection = preSelection.value;
    const ops = [...resourceOps];
    const edits = [];
    if (resourceOps.length > 0) {
      const imported = this.requireMutationOps().applyDocumentOps(document, resourceOps);
      if (imported.isErr())
        return refuseOp(imported.error);
      document = imported.value.document;
      edits.push(imported.value);
    }
    const rehomer = createRelationshipRehomer(document);
    const placed = intents.map((intent) => rehomedIntent(rehomer, intent, contentStory));
    const rehoming = rehomer.resourcesOp();
    if (rehoming !== undefined) {
      const rehomed = this.requireMutationOps().applyDocumentOps(document, [
        rehoming
      ]);
      if (rehomed.isErr())
        return refuseOp(rehomed.error);
      document = rehomed.value.document;
      edits.push(rehomed.value);
      ops.push(rehoming);
    }
    for (const intent of placed) {
      const compiled = this.requireMutationOps().compileEditorIntent(document, {
        intent,
        mode: this.intentMode(document, intent),
        firstBlockId: this.nextBlockId
      });
      if (compiled.isErr())
        return intentRefusal(compiled.error);
      const applied = compiled.value.applied === undefined ? this.requireMutationOps().applyDocumentOps(document, compiled.value.ops) : Result.ok(compiled.value.applied);
      if (applied.isErr())
        return intentRefusal(applied.error);
      document = applied.value.document;
      edits.push(applied.value);
      ops.push(...compiled.value.ops);
      if (this.mode.type === "suggesting" && (intent.type === "setHyperlink" || intent.type === "removeHyperlink")) {
        postSelection = {
          type: "text",
          anchor: intent.from,
          head: compiled.value.selection
        };
      } else if (this.mode.type === "suggesting" && intent.type === "generateTOC") {
        postSelection = {
          type: "text",
          anchor: compiled.value.selection,
          head: compiled.value.selection
        };
      } else if (intent.type === "generateTOC") {
        const mapping = {
          at: intent.at,
          after: compiled.value.selection,
          ops: compiled.value.ops
        };
        postSelection = Object.assign({}, postSelection, {
          anchor: mapTocSelection(postSelection.anchor, mapping),
          head: mapTocSelection(postSelection.head, mapping)
        });
      } else if (intent.type !== "setHyperlink" && intent.type !== "removeHyperlink" && intent.type !== "formatRun" && intent.type !== "formatParagraph" && intent.type !== "setList") {
        postSelection = {
          type: "text",
          anchor: compiled.value.selection,
          head: compiled.value.selection
        };
      }
    }
    const stagedApplied = {
      ...this.requireMutationOps().combineEdits(this.currentDocument, edits),
      ...combineRecordedRevisions(edits)
    };
    return this.prepareJournalledOps({
      state,
      ops,
      postSelection,
      stagedApplied,
      semantic
    });
  }
  prepareOps(state, ops, postSelection, {
    contentStory
  } = {}) {
    if (contentStory === undefined)
      return this.prepareJournalledOps({ state, ops, postSelection });
    const rehomer = createRelationshipRehomer(this.currentDocument);
    const placed = ops.map((op) => rehomedOp(rehomer, op, contentStory));
    const rehoming = rehomer.resourcesOp();
    return this.prepareJournalledOps({
      state,
      ops: rehoming === undefined ? placed : [rehoming, ...placed],
      postSelection
    });
  }
  beginVerifiedOperationStaging(access, admission) {
    if (access !== canonicalOperationStagingAccess)
      panic("Only the public-operation compiler may stage verified operations.");
    const base = this.currentDocument;
    const version = this.currentVersion;
    const verified = new WeakMap;
    let document = base;
    const ops = [];
    const effects = [];
    const recorded = [];
    return {
      apply: (before, input) => {
        const op = structuredClone(input);
        return this.requireMutationOps().applyDocumentOps(before, [op]).map((applied) => {
          const {
            document: next,
            inverse,
            touched,
            revisions,
            folded
          } = applied;
          const view = Object.freeze({
            document: next,
            revisions: Object.freeze([...revisions]),
            folded: Object.freeze([...folded])
          });
          verified.set(view, {
            before,
            document: next,
            op,
            effect: { inverse, touched },
            recorded: { revisions, folded }
          });
          return view;
        });
      },
      append: (view) => {
        const step = verified.get(view);
        if (step === undefined || step.before !== document)
          return false;
        verified.delete(view);
        document = step.document;
        ops.push(step.op);
        effects.push(step.effect);
        recorded.push(step.recorded);
        return true;
      },
      prepare: (state, postSelection) => {
        if (version !== this.currentVersion || base !== this.currentDocument)
          return refuse("The compiled operations use a stale canonical document.", STALE);
        const combined = this.requireMutationOps().combineEdits(document, effects.map(({ inverse, touched }) => ({
          document,
          inverse,
          touched
        })));
        return this.prepareJournalledOps({
          state,
          ops: [...ops],
          postSelection,
          stagedApplied: {
            ...combined,
            ...combineRecordedRevisions(recorded)
          },
          admission
        });
      },
      prepareOps: (state, compiled, postSelection) => this.prepareJournalledOps({
        state,
        ops: compiled,
        postSelection,
        admission
      })
    };
  }
  prepareJournalledOps({
    state,
    ops,
    postSelection,
    stagedApplied,
    semantic = "structure",
    admission
  }) {
    const story = postSelection.anchor.story;
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const preSelection = projected.value.selectionAt(state);
    if (preSelection.isErr())
      return preSelection;
    if (ops.length === 0 || stagedApplied?.inverse.length === 0)
      return noChange("The intent makes no document change.");
    const preDocument = this.currentDocument;
    return this.stage({
      state,
      story,
      ops,
      selection: postSelection,
      origin: "input",
      history: "opened",
      ...stagedApplied === undefined ? {} : { stagedApplied },
      ...admission === undefined ? {} : { admission },
      onPublish: (inverse, version, shown) => {
        const entry = {
          type: "applied",
          ops,
          inverse,
          preSelection: preSelection.value,
          postSelection: shown,
          preDocument,
          postDocument: this.currentDocument,
          version,
          origin: "input",
          semantic,
          grouping: "isolated",
          time: Date.now(),
          boundary: this.groupingBoundary
        };
        this.applied.push({
          entries: [entry],
          undo: { type: "entries" },
          preSelection: preSelection.value,
          postSelection: shown
        });
        this.undone.length = 0;
      }
    });
  }
  prepareDerivedUpdate(state, ops) {
    const group = this.applied.at(-1);
    if (group === undefined)
      return noChange("A derived update joins a local edit.");
    if (ops.length === 0)
      return noChange("The derived content is already current.");
    const selection = group.postSelection;
    const story = selection.anchor.story;
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const preDocument = this.currentDocument;
    return this.stage({
      state,
      story,
      ops,
      selection,
      origin: "input",
      history: "joined",
      onPublish: (inverse, version, shown) => {
        group.entries.push({
          type: "applied",
          ops,
          inverse,
          preSelection: selection,
          postSelection: shown,
          preDocument,
          postDocument: this.currentDocument,
          version,
          origin: "input",
          semantic: "structure",
          grouping: "isolated",
          time: Date.now(),
          boundary: this.groupingBoundary
        });
        group.postSelection = shown;
        this.undone.length = 0;
      }
    });
  }
  prepareSplit(state, story = OP_STORIES.MAIN) {
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const projection = projected.value;
    const from = projection.inputAddressAt(state.selection.from);
    if (from.isErr())
      return from;
    const to = state.selection.from === state.selection.to ? from : projection.inputAddressAt(state.selection.to);
    if (to.isErr())
      return to;
    const source = projection.paragraph(from.value.blockId);
    const styles = Object.hasOwn(this.currentDocument.package, "styles") ? this.currentDocument.package.styles : this.styles;
    const nextStyle = styles?.styles.find(({ styleId }) => styleId === source?.source.formatting?.styleId)?.next;
    const fresh = this.freshBlockId();
    if (fresh.isErr())
      return fresh;
    const intents = [
      {
        type: "splitParagraph",
        at: from.value,
        to: to.value,
        newBlockId: fresh.value
      }
    ];
    if (state.selection.empty && source !== undefined && from.value.offset === source.text.length && nextStyle !== undefined && nextStyle !== source.source.formatting?.styleId)
      intents.push({
        type: "formatParagraph",
        at: { ...from.value, offset: 0 },
        patch: { styleId: nextStyle }
      });
    return this.prepareIntents(state, { intents });
  }
  prepareJoin(state, direction, story = OP_STORIES.MAIN) {
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const projection = projected.value;
    const checked = this.checkState(state, projection);
    if (checked.isErr())
      return checked;
    if (!state.selection.empty)
      return refuse("Join requires a collapsed text selection.", INVALID_REQUEST);
    const at = projection.inputAddressAt(state.selection.from);
    if (at.isErr())
      return at;
    const groups = editorParagraphGroups(this.currentDocument, at.value.story);
    const index = groups.findIndex(({ paragraphs }) => paragraphs.some((paragraph) => paragraph.paraId === at.value.blockId));
    if (index < 0 || direction === "backward" && index === 0)
      return noChange("There is no adjacent paragraph to join.");
    const firstGroup = groups.at(direction === "backward" ? index - 1 : index);
    const secondGroup = groups.at(direction === "backward" ? index : index + 1);
    const first = firstGroup?.paragraphs.at(-1);
    const second = secondGroup?.paragraphs.at(0);
    if (!first?.paraId || !second?.paraId)
      return noChange("There is no adjacent paragraph to join.");
    if (projection.paragraph(first.paraId)?.container !== projection.paragraph(second.paraId)?.container)
      return noChange("There is no adjacent paragraph to join.");
    if (!isCanonicalJoinBoundary(state, direction))
      return refuse("Join requires a caret at a paragraph boundary.", INVALID_REQUEST);
    return this.prepareIntent(state, {
      type: "joinParagraphs",
      story: at.value.story,
      blockId: first.paraId,
      nextBlockId: second.paraId
    });
  }
  prepareResolve(state, {
    revisionIds,
    resolution,
    before = []
  }) {
    const checked = this.checkState(state);
    if (checked.isErr())
      return checked;
    if (this.currentDocument.package.settings?.enforcedReview === "trackedChanges") {
      return refuse("Document protection requires revisions to remain pending.", INVALID_REQUEST);
    }
    const preSelection = this.projection.selectionAt(state);
    if (preSelection.isErr())
      return preSelection;
    const resolve = (ids) => [
      {
        type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
        story: OP_STORIES.MAIN,
        revisionIds: ids,
        decision: resolution
      }
    ];
    const changes = getTrackedChangeGroupsForIds(state.doc, revisionIds);
    const locks = this.requireMutationOps().canonicalRevisionLocks({
      document: this.currentDocument,
      story: OP_STORIES.MAIN,
      groups: changes,
      decision: resolution,
      admission: this.lockAdmission
    });
    const firstHeld = locks.held.at(0);
    if (firstHeld !== undefined && locks.held.length === changes.length)
      return lockRefusal(firstHeld.violation);
    const lockHeld = locks.held.flatMap(({ ids }) => ids);
    const resolved = locks.unlocked.flat();
    const ops = [
      ...before,
      ...resolved.length === 0 ? [] : resolve(resolved)
    ];
    const applied = this.requireMutationOps().applyDocumentOps(this.currentDocument, ops);
    if (applied.isErr())
      return refuseOp(applied.error);
    const projected = project({
      document: applied.value.document,
      styles: this.styles,
      caches: this.caches,
      previous: this.currentProjection
    });
    if (projected.isErr())
      return projected;
    const surviving = projected.value.paragraph(preSelection.value.head.blockId);
    const first = projected.value.firstParagraph;
    if (first === undefined)
      return refuse("Resolution left no paragraph.", INTERNAL);
    let offset = surviving ? Math.min(preSelection.value.head.offset, surviving.text.length) : 0;
    if (surviving && splitsSurrogatePair(surviving.text, offset))
      offset -= 1;
    const caret = {
      story: OP_STORIES.MAIN,
      blockId: surviving?.blockId ?? first.blockId,
      offset
    };
    const prepared = this.prepareJournalledOps({
      state,
      ops,
      postSelection: { type: "text", anchor: caret, head: caret },
      stagedApplied: applied.value
    });
    return prepared.isOk() && lockHeld.length > 0 ? Result.ok({ ...prepared.value, lockHeld }) : prepared;
  }
  prepareSuggestion(state, {
    suggestionId,
    resolution,
    author,
    date,
    story: only
  }) {
    const revisions = documentStories(this.currentDocument).filter((story) => only === undefined || sameStory(story, only)).map((story) => ({
      story,
      infos: suggestionRevisionInfos(this.currentDocument, story, suggestionId)
    })).filter(({ infos }) => infos.length > 0);
    const anchored = only === undefined ? undefined : commentIdsAnchoredIn(this.currentDocument, only);
    const commentIds = suggestedCommentIds(this.currentDocument, suggestionId).filter((id) => anchored === undefined || anchored.has(id));
    if (revisions.length === 0 && commentIds.length === 0)
      return noChange(`No pending suggestion ${suggestionId}.`);
    if (resolution === "reject")
      return this.prepareResolve(state, {
        revisionIds: [],
        resolution: "reject",
        before: [
          ...commentIds.map((id) => ({
            type: DOCUMENT_OP_TYPES.DELETE_COMMENT,
            id,
            scope: "thread"
          })),
          ...revisions.toSorted(({ story: left }, { story: right }) => Number(left === OP_STORIES.MAIN) - Number(right === OP_STORIES.MAIN)).map(({ story }) => ({
            type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
            story,
            revisionIds: suggestionRevisionIds(this.currentDocument, story, suggestionId),
            decision: "reject"
          }))
        ]
      });
    const checked = this.checkState(state);
    if (checked.isErr())
      return checked;
    const selection = this.projection.selectionAt(state);
    if (selection.isErr())
      return selection;
    const comments = this.currentDocument.package.document.comments ?? [];
    const ops = [];
    for (const { story, infos } of revisions)
      ops.push({
        type: DOCUMENT_OP_TYPES.SET_REVISION_INFO,
        story,
        infos: infos.map(({ id }) => ({ id, author, date }))
      });
    for (const comment of comments)
      if (commentIds.includes(comment.id))
        ops.push({
          type: DOCUMENT_OP_TYPES.UPDATE_COMMENT_CONTENT,
          id: comment.id,
          content: comment.content,
          patch: { suggestionId: null }
        });
    return this.prepareJournalledOps({
      state,
      ops,
      postSelection: selection.value
    });
  }
  projectStory(story) {
    if (story === OP_STORIES.MAIN)
      return Result.ok(this.projection);
    const key = storyProjectionKey(story);
    const body = findStoryBody(this.currentDocument, story);
    if (body === undefined) {
      this.storyProjections.delete(key);
      return refuse("The canonical story no longer exists.", STALE);
    }
    const cached = this.storyProjections.get(key);
    const { styles, theme } = this.currentDocument.package;
    if (cached?.content === body.content && cached.styles === styles && cached.theme === theme)
      return Result.ok(cached.projection);
    const projected = project({
      document: this.currentDocument,
      styles: this.styles,
      caches: this.caches,
      story,
      ...cached === undefined ? {} : { previous: cached.projection }
    });
    if (projected.isOk())
      this.storyProjections.set(key, {
        content: body.content,
        styles,
        theme,
        projection: projected.value
      });
    return projected;
  }
  prepareOperations(state, ops) {
    if (ops.length === 0)
      return refuse("The operation batch is empty.", INVALID_REQUEST);
    const selected = this.projection.selectionAt(state);
    if (selected.isErr())
      return selected;
    let preparedOps = ops;
    if (ops.every((op) => op.type === DOCUMENT_OP_TYPES.ADD_NOTE || op.type === DOCUMENT_OP_TYPES.REMOVE_NOTE)) {
      const tracked = [];
      let document = this.currentDocument;
      for (const op of ops) {
        if (op.type !== DOCUMENT_OP_TYPES.ADD_NOTE && op.type !== DOCUMENT_OP_TYPES.REMOVE_NOTE)
          panic("A note operation batch contains only note operations.");
        const allocation = this.allocateIntentIds(document, {
          type: "replaceFragment",
          from: { ...op.at, offset: 0 },
          to: { ...op.at, offset: Number.MAX_SAFE_INTEGER },
          paragraphs: [
            {
              type: "paragraph",
              content: [
                {
                  type: "run",
                  content: [{ type: "break", breakType: "page" }]
                }
              ]
            }
          ],
          openStart: 0,
          openEnd: 0
        }, this.leased?.lease);
        const next = {
          ...op,
          ...this.mode.type === "suggesting" ? {
            revision: {
              id: allocation.revisionId,
              author: this.mode.author,
              date: new Date().toISOString()
            }
          } : {},
          newIds: allocation.newIds
        };
        if (ops.length > 1) {
          const applied = this.requireMutationOps().applyDocumentOp(cloneDocumentWithParagraphPropertySources(document), structuredClone(next));
          if (applied.isErr())
            return refuseOp(applied.error);
          document = applied.value.document;
        }
        tracked.push(next);
      }
      preparedOps = tracked;
    }
    const addedNotes = preparedOps.filter((op) => op.type === DOCUMENT_OP_TYPES.ADD_NOTE);
    const atSelection = addedNotes.find(({ at }) => [selected.value.anchor, selected.value.head].some((end) => sameStory(at.story, end.story) && at.blockId === end.blockId && at.offset === end.offset));
    const caret = atSelection === undefined ? undefined : {
      ...atSelection.at,
      offset: atSelection.at.offset + addedNotes.filter(({ at }) => sameStory(at.story, atSelection.at.story) && at.blockId === atSelection.at.blockId && at.offset <= atSelection.at.offset).length
    };
    const postSelection = addedNotes.length === preparedOps.length && caret !== undefined ? { type: "text", anchor: caret, head: caret } : selected.value;
    const preDocument = this.currentDocument;
    return this.stage({
      state,
      ops: preparedOps,
      selection: postSelection,
      origin: "input",
      history: "opened",
      onPublish: (inverse, version, shown) => {
        this.applied.push({
          entries: [
            {
              type: "applied",
              ops: preparedOps,
              inverse,
              preSelection: selected.value,
              postSelection: shown,
              preDocument,
              postDocument: this.currentDocument,
              version,
              origin: "input",
              semantic: "structure",
              grouping: "isolated",
              time: Date.now(),
              boundary: this.groupingBoundary
            }
          ],
          undo: { type: "entries" },
          preSelection: selected.value,
          postSelection: shown
        });
        this.undone.length = 0;
      }
    });
  }
  rebasedStepApplies(group, ops, stack) {
    if (group.rebased !== true)
      return Result.ok(undefined);
    const applied = this.requireMutationOps().applyDocumentOps(this.currentDocument, ops);
    if (applied.isOk())
      return Result.ok(applied.value);
    const dropped = stack === "undo" ? { undo: this.applied.length, redo: 0 } : { undo: 0, redo: this.undone.length };
    if (stack === "undo")
      this.applied.length = 0;
    else
      this.undone.length = 0;
    this.reportHistoryDrop(dropped);
    return refuse(`The ${stack} step no longer applies after a remote edit: ${applied.error.message}`, STALE);
  }
  onHistoryDrop(listener) {
    this.historyDropListeners.add(listener);
    return () => {
      this.historyDropListeners.delete(listener);
    };
  }
  onCommitted(listener) {
    this.committedListeners.add(listener);
    return () => {
      this.committedListeners.delete(listener);
    };
  }
  reportHistoryDrop(drop) {
    if (drop.undo === 0 && drop.redo === 0)
      return;
    for (const listener of this.historyDropListeners)
      listener(drop);
  }
  prepareRemote(state, change, story = OP_STORIES.MAIN) {
    const projected = this.projectStory(story);
    if (projected.isErr())
      return projected;
    const checked = this.checkState(state, projected.value);
    if (checked.isErr())
      return checked;
    const applied = this.requireMutationOps().applyDocumentOps(this.currentDocument, change.batch.ops);
    if (applied.isErr())
      return refuseOp(applied.error);
    const shown = projected.value.selectionAt(state);
    const before = shown.isOk() ? shown.value : this.currentSelection;
    const selection = this.requireMutationOps().remoteSelection({
      selection: before,
      over: change.type === "replaced" ? change.moves ?? change.batch : change.batch,
      previous: this.currentDocument,
      document: applied.value.document,
      story
    });
    const history = this.rebasedHistory(change, selection);
    const storySelections = [...this.storySelections].flatMap(([key, held]) => findStoryBody(applied.value.document, held.head.story) === undefined ? [] : [
      [
        key,
        this.requireMutationOps().remoteSelection({
          selection: held,
          over: change.batch,
          previous: this.currentDocument,
          document: applied.value.document,
          story: held.head.story
        })
      ]
    ]);
    return this.stage({
      state,
      story,
      ops: change.batch.ops,
      selection,
      origin: "remote",
      history: "remote",
      stagedApplied: applied.value,
      previousProjection: projected.value,
      opId: change.batch.opId,
      onPublish: () => {
        this.storySelections.clear();
        for (const [key, moved] of storySelections)
          this.storySelections.set(key, moved);
        const shownStory = selection.head.story;
        if (shownStory !== OP_STORIES.MAIN && findStoryBody(applied.value.document, shownStory) !== undefined)
          this.storySelections.set(storyProjectionKey(shownStory), selection);
        this.applied.splice(0, this.applied.length, ...history.applied);
        this.undone.splice(0, this.undone.length, ...history.undone);
        this.breakUndoGroup();
        this.reportHistoryDrop(history.dropped);
      }
    });
  }
  rebasedHistory(change, fallback) {
    if (change.type === "replaced")
      return {
        applied: [],
        undone: [],
        dropped: { undo: this.applied.length, redo: this.undone.length }
      };
    const groups = this.applied.toReversed();
    const undo = this.requireMutationOps().rebaseHistorySteps({
      document: this.currentDocument,
      over: change.batch,
      fallback,
      steps: groups.map((group) => ({
        ops: undoOpsOf(group),
        before: group.postSelection,
        after: group.preSelection
      }))
    });
    const applied = undo.flatMap((step, index) => {
      const group = groups.at(index);
      return group === undefined ? [] : [
        {
          entries: group.entries,
          undo: { type: "replayed", inverse: step.ops },
          preSelection: step.after,
          postSelection: step.before,
          rebased: true
        }
      ];
    });
    const undoneSteps = this.undone.toReversed();
    const redo = this.requireMutationOps().rebaseHistorySteps({
      document: this.currentDocument,
      over: change.batch,
      fallback,
      steps: undoneSteps.map(({ group, redoOps }) => ({
        ops: redoOps,
        before: group.preSelection,
        after: group.postSelection
      }))
    });
    const undone = redo.flatMap((step, index) => {
      const entry = undoneSteps.at(index);
      return entry === undefined ? [] : [
        {
          type: "undone",
          group: {
            ...entry.group,
            preSelection: step.before,
            postSelection: step.after,
            rebased: true
          },
          redoOps: step.ops
        }
      ];
    });
    return {
      applied: applied.toReversed(),
      undone: undone.toReversed(),
      dropped: {
        undo: groups.length - applied.length,
        redo: undoneSteps.length - undone.length
      }
    };
  }
  prepareUndo(state, story = OP_STORIES.MAIN) {
    const group = this.applied.at(-1);
    if (group === undefined)
      return refuse("There is no canonical edit to undo.", INVALID_REQUEST);
    const ops = undoOpsOf(group);
    const rebased = this.rebasedStepApplies(group, ops, "undo");
    if (rebased.isErr())
      return rebased;
    const propertySourceDocument = group.rebased === true ? undefined : group.entries.at(0)?.preDocument;
    return this.stage({
      state,
      story,
      ops,
      selection: group.preSelection,
      origin: "undo",
      history: "undo",
      admission: CANONICAL_ADMISSION.restage,
      ...propertySourceDocument === undefined ? {} : { propertySourceDocument },
      ...rebased.value === undefined ? {} : { stagedApplied: rebased.value },
      onPublish: (redoOps) => {
        this.applied.pop();
        this.undone.push({ type: "undone", group, redoOps });
        this.breakUndoGroup();
      }
    });
  }
  prepareRedo(state, story = OP_STORIES.MAIN) {
    const undone = this.undone.at(-1);
    if (undone === undefined)
      return refuse("There is no canonical edit to redo.", INVALID_REQUEST);
    const rebased = this.rebasedStepApplies(undone.group, undone.redoOps, "redo");
    if (rebased.isErr())
      return rebased;
    const propertySourceDocument = undone.group.rebased === true ? undefined : undone.group.entries.at(-1)?.postDocument;
    return this.stage({
      state,
      story,
      ops: undone.redoOps,
      selection: undone.group.postSelection,
      origin: "redo",
      history: "redo",
      admission: CANONICAL_ADMISSION.restage,
      ...propertySourceDocument === undefined ? {} : { propertySourceDocument },
      ...rebased.value === undefined ? {} : { stagedApplied: rebased.value },
      onPublish: (inverse) => {
        this.undone.pop();
        this.applied.push({
          entries: undone.group.entries,
          undo: { type: "replayed", inverse },
          preSelection: undone.group.preSelection,
          postSelection: undone.group.postSelection,
          ...undone.group.rebased === true ? { rebased: true } : {}
        });
        this.breakUndoGroup();
      }
    });
  }
  stage({
    state,
    ops,
    selection,
    origin,
    history,
    onPublish,
    propertySourceDocument,
    stagedApplied,
    story = OP_STORIES.MAIN,
    previousProjection,
    opId,
    typing,
    admission = this.lockAdmission
  }) {
    const previous = previousProjection === undefined ? this.projectStory(story) : Result.ok(previousProjection);
    if (previous.isErr())
      return previous;
    const checked = this.checkState(state, previous.value);
    if (checked.isErr())
      return checked;
    const applied = stagedApplied === undefined ? this.requireMutationOps().applyDocumentOps(this.currentDocument, ops) : Result.ok(stagedApplied);
    if (applied.isErr())
      return refuseOp(applied.error);
    if (applied.value.inverse.length === 0)
      return noChange("The intent makes no document change.");
    const locked = this.requireMutationOps().lockViolationBetween({
      before: this.currentDocument,
      after: applied.value.document,
      admission
    });
    if (locked !== null)
      return lockRefusal(locked);
    if (propertySourceDocument !== undefined)
      applied.value.document = preservePropertySources({
        target: applied.value.document,
        source: propertySourceDocument,
        indentation: "restore"
      });
    const normalized = normalizeCanonicalListRendering(applied.value.document, this.caches.lists);
    applied.value.document = normalized.document;
    let normalization = [];
    if (normalized.inverse.length > 0) {
      const unnormalized = this.requireMutationOps().applyDocumentOps(normalized.document, normalized.inverse);
      if (unnormalized.isErr())
        return refuseOp(unnormalized.error);
      normalization = unnormalized.value.inverse;
    }
    applied.value.inverse = this.requireMutationOps().inverseMeetingDocument(normalized.document, normalized.inverse.concat(applied.value.inverse));
    const leaseJudgement = origin === "remote" ? this.leased?.admit(applied.value.document) : this.leased?.judge(applied.value.document);
    if (leaseJudgement?.type === "outside")
      return refuse(`The ${leaseJudgement.id.kind} id ${leaseJudgement.id.id} is outside this author's id lease.`, INVALID_REQUEST);
    const changed = changedStories({
      document: applied.value.document,
      previous: this.currentDocument
    });
    const unsupported = unsupportedEditReason({
      previous: this.currentDocument,
      document: applied.value.document,
      stories: changed
    });
    if (unsupported !== null)
      return refuse("The operations produce unsupported canonical story content.", editIssueGround(unsupported));
    applied.value.document = preservePropertySources({
      target: applied.value.document,
      source: this.currentDocument,
      stories: changed
    });
    if (propertySourceDocument !== undefined)
      applied.value.document = preservePropertySources({
        target: applied.value.document,
        source: propertySourceDocument
      });
    const { document: ownedDocument, remembered } = preserveOwnedSources({
      owners: this.sourceOwners,
      previous: this.currentDocument,
      target: applied.value.document
    });
    applied.value.document = ownedDocument;
    const projectedStory = findStoryBody(applied.value.document, story) ? story : OP_STORIES.MAIN;
    const projected = project({
      document: applied.value.document,
      styles: this.styles,
      caches: this.caches,
      story: projectedStory,
      previous: sameStory(projectedStory, OP_STORIES.MAIN) ? this.currentProjection : previous.value
    });
    if (projected.isErr())
      return projected;
    const bodyProjection = (() => {
      if (sameStory(projectedStory, OP_STORIES.MAIN))
        return projected;
      if (ops.some(operationChangesBodyProjection))
        return project({
          document: applied.value.document,
          styles: this.styles,
          caches: this.caches,
          previous: this.currentProjection
        });
      return Result.ok(this.currentProjection);
    })();
    if (bodyProjection.isErr())
      return bodyProjection;
    const transaction = state.tr;
    const before = state.doc;
    const after = projected.value.doc;
    const retainedTokens = new Set;
    const retainPropertyOwner = (node) => {
      if (node.type.name !== "paragraph")
        return true;
      const id = node.attrs["paraId"];
      const token = getProseParagraphPropertySourceToken(node);
      const owner = typeof id === "string" ? previous.value.paragraph(id) : undefined;
      if (typeof token === "string" && owner !== undefined && getProseParagraphPropertySourceToken(owner.node) === token)
        retainedTokens.add(token);
      return false;
    };
    const retainPropertyOwnersIn = (node) => {
      if (retainPropertyOwner(node))
        node.descendants(retainPropertyOwner);
    };
    let prefix = 0;
    let from = 0;
    while (prefix < before.childCount && prefix < after.childCount && before.child(prefix).eq(after.child(prefix))) {
      from += before.child(prefix).nodeSize;
      prefix += 1;
    }
    let oldEnd = before.childCount;
    let newEnd = after.childCount;
    let to = before.content.size;
    while (oldEnd > prefix && newEnd > prefix && before.child(oldEnd - 1).eq(after.child(newEnd - 1))) {
      oldEnd -= 1;
      newEnd -= 1;
      to -= before.child(oldEnd).nodeSize;
    }
    if (oldEnd !== prefix || newEnd !== prefix) {
      const replacement = [];
      for (let index = prefix;index < newEnd; index += 1)
        replacement.push(after.child(index));
      transaction.replaceWith(from, to, Fragment.fromArray(replacement));
      replacement.forEach(retainPropertyOwnersIn);
    }
    if (!transaction.doc.eq(projected.value.doc)) {
      transaction.replaceWith(0, transaction.doc.content.size, projected.value.doc.content);
      after.forEach(retainPropertyOwnersIn);
    }
    markParagraphPropertySourceTransfers(transaction, [...retainedTokens].map((selectedToken) => ({
      displacedToken: null,
      selectedToken
    })));
    for (const [name, value] of Object.entries(projected.value.doc.attrs)) {
      if (transaction.doc.attrs[name] !== value) {
        transaction.setDocAttribute(name, value);
      }
    }
    if (sameStory(selection.anchor.story, projectedStory) && sameStory(selection.head.story, projectedStory)) {
      if (!restoreCanonicalSelection({
        transaction,
        projection: projected.value,
        selection,
        unavailable: { type: "near", anchor: state.selection.anchor }
      }))
        return refuse("Canonical history cannot restore the selected inline atom.", INTERNAL);
    }
    const shown = (sameStory(selection.anchor.story, projectedStory) && sameStory(selection.head.story, projectedStory) ? placeShownSelection(transaction, projected.value) : undefined) ?? selection;
    const held = projected.value.heldAs(transaction.doc);
    const heldBody = bodyProjection.value === projected.value ? held : bodyProjection.value;
    transaction.setMeta(CANONICAL_PROJECTION_META, {
      type: "canonical",
      origin,
      version: this.version + 1
    });
    transaction.setMeta("addToHistory", false);
    const baseVersion = this.version;
    const baseBoundary = this.groupingBoundary;
    authorizedProjections.set(transaction, {
      session: this,
      version: baseVersion,
      doc: projected.value.doc
    });
    return Result.ok({
      transaction,
      ops,
      document: applied.value.document,
      projection: held,
      bodyProjection: heldBody,
      selection,
      touched: applied.value.touched,
      version: baseVersion + 1,
      origin,
      history,
      publish: () => {
        if (this.isComposing || this.groupingBoundary !== baseBoundary)
          return refuse("The staged canonical commit crossed a composition or selection boundary.", STALE);
        if (this.version !== baseVersion)
          return refuse("The staged canonical commit is stale.", STALE);
        if (!isCanonicalProjectionTransaction(transaction, this)) {
          return refuse("The staged canonical projection was changed after preparation.", HOST_TRANSACTION);
        }
        for (const blockId of applied.value.touched.inserted)
          this.allocatedBlockIds.add(blockId.toUpperCase());
        for (const op of ops) {
          if (op.type === DOCUMENT_OP_TYPES.SPLIT_BLOCK)
            this.allocatedBlockIds.add(op.newBlockId.toUpperCase());
          if (op.type === DOCUMENT_OP_TYPES.ADD_NOTE) {
            for (const blockId of paragraphIdsIn(op.note.content))
              this.allocatedBlockIds.add(blockId.toUpperCase());
          }
        }
        this.advanceBlockId();
        this.rememberSources(remembered);
        if (projectedStory !== OP_STORIES.MAIN) {
          const body = findStoryBody(applied.value.document, projectedStory);
          if (body === undefined)
            panic("A staged story projection lost its source.");
          this.storyProjections.set(storyProjectionKey(projectedStory), {
            content: body.content,
            styles: applied.value.document.package.styles,
            theme: applied.value.document.package.theme,
            projection: held
          });
        }
        this.currentSelection = selection;
        const selectedStory = selection.head.story;
        if (selectedStory !== OP_STORIES.MAIN)
          this.storySelections.set(storyProjectionKey(selectedStory), selection);
        for (const [key, kept] of this.storySelections)
          if (findStoryBody(applied.value.document, kept.head.story) === undefined)
            this.storySelections.delete(key);
        this.currentDocument = applied.value.document;
        this.currentProjection = heldBody;
        if (leaseJudgement?.type === "allowed")
          this.leased?.commit(leaseJudgement.census, leaseJudgement.ids);
        const pending = this.pendingSaveBaseline;
        for (const ids of [
          applied.value.touched.modified,
          applied.value.touched.inserted,
          applied.value.touched.removed
        ]) {
          for (const id of ids) {
            this.saveTouched.add(id);
            this.touchedSinceOpen.add(id);
            pending?.touched.add(id);
          }
        }
        const bodyOps = ops.filter((op) => !COMMENT_OPERATION_TYPES.has(op.type) && !editsHeaderFooter(op));
        if (bodyOps.some(operationChangesStructure) || bodyOps.some(operationChangesPackage) || bodyOps.length > 0 && (applied.value.touched.inserted.length > 0 || applied.value.touched.removed.length > 0)) {
          this.saveStructure = "changed";
          if (pending)
            pending.structure = "changed";
        }
        this.currentVersion = baseVersion + 1;
        onPublish(applied.value.inverse, this.currentVersion, shown);
        const committed = {
          opId: opId ?? this.newOpId(),
          ops,
          normalization,
          inverse: applied.value.inverse,
          version: this.currentVersion,
          origin
        };
        if (typing !== undefined) {
          recordCanonicalTyping(committed, transaction, {
            typing,
            baseVersion
          });
        }
        for (const listener of this.committedListeners)
          listener(committed);
        return Result.ok(undefined);
      }
    });
  }
}
var createDeferredCanonicalSession = (document, styles, options = {}) => seedCanonicalSession(cloneDocumentWithParagraphPropertySources(document), styles, options);
var createDeferredCanonicalSessionTaking = (document, styles, options = {}) => seedCanonicalSession(withOwnPackageBytes(readModel(document)), styles, options);
var withOwnPackageBytes = (document) => {
  if (document.originalBuffer === undefined)
    return document;
  const owned = {
    ...document,
    originalBuffer: document.originalBuffer.slice(0)
  };
  copyDocumentParagraphPropertySourceContract(owned, document);
  copyHeaderFooterPackageBaselines(owned, document);
  copyNormalizedSourceParts(owned, document);
  return owned;
};
var seedCanonicalSession = (owned, styles, { idLease, newOpId, mutationOps, lockAdmission }, saveSource) => {
  const source = normalizeCanonicalSource(owned);
  const unsupported = unsupportedSeedReason(source.document);
  if (unsupported !== null)
    return refuse(unsupported.message, INVALID_REQUEST);
  const identified = preservePropertySourcesWholeStories({
    target: normalizeForOps(source.document),
    source: owned
  });
  const validated = validateOpsDocument(identified);
  if (validated.isErr())
    return refuseOp(validated.error);
  const caches = newStoryProjectionCaches();
  const normalized = preservePropertySourcesWholeStories({
    target: normalizeCanonicalListRendering(identified, caches.lists).document,
    source: owned
  });
  const projected = project({
    document: normalized,
    styles,
    caches,
    deferInline: true
  });
  if (projected.isErr())
    return projected;
  return Result.ok(new CanonicalSession({
    document: normalized,
    projection: projected.value,
    styles,
    sourceRestores: canonicalSourceRestores(normalized, source.normalized),
    saveSource,
    caches,
    idLease,
    newOpId,
    mutationOps,
    lockAdmission
  }));
};
var hasDeletedParagraphMark = (node) => {
  const mark = node.attrs["pPrMark"];
  return typeof mark === "object" && mark !== null && "kind" in mark && (mark.kind === "del" || mark.kind === "moveFrom");
};
var visibleDeletionContext = (state) => {
  const { selection } = state;
  const paragraphDepth = selection.$from.depth;
  const containerDepth = paragraphDepth - 1;
  if (containerDepth < 0 || selection.$from.node(paragraphDepth).type.name !== "paragraph")
    return refuse("Canonical deletion requires a caret inside a paragraph.", INVALID_REQUEST);
  const container = selection.$from.node(containerDepth);
  const containerStart = selection.$from.start(containerDepth);
  const index = selection.$from.index(containerDepth);
  let first = index;
  while (first > 0 && hasDeletedParagraphMark(container.child(first - 1)))
    first -= 1;
  let last = index;
  while (last + 1 < container.childCount && hasDeletedParagraphMark(container.child(last)))
    last += 1;
  let text = "";
  const physicalStarts = [];
  const physicalEnds = [];
  let visibleOffset = 0;
  let issue;
  container.forEach((paragraph, paragraphOffset, paragraphIndex) => {
    if (paragraphIndex < first || paragraphIndex > last)
      return;
    const native = canonicalNativeCells(paragraph);
    if (native.isErr()) {
      issue = new CanonicalSessionError({
        ground: INTERNAL,
        reason: "refused",
        message: native.error.message
      });
      return;
    }
    for (const cell of native.value) {
      if (cell.type === "zeroWidth" || cell.type === "unit" && cell.node.type.name === "commentReference" || cell.node.marks.some((mark) => mark.type.name === "deletion"))
        continue;
      const value = cell.type === "text" ? cell.text : "￼";
      const from = containerStart + paragraphOffset + 1 + cell.from;
      const to = containerStart + paragraphOffset + 1 + cell.to;
      if (cell.type !== "text" && outsideGroupDrawing(state.doc, from) !== from)
        continue;
      const end = cell.type === "text" ? to : outsideGroupDrawing(state.doc, to);
      if (cell.type !== "text" && selection.from > from && selection.from < to) {
        issue = new CanonicalSessionError({
          ground: INVALID_REQUEST,
          reason: "refused",
          message: "Character deletion cannot start inside an inline atom."
        });
        return;
      }
      for (let unit = 0;unit < value.length; unit += 1) {
        const position = from + (cell.type === "text" ? unit : 0);
        physicalStarts.push(position);
        text += value.charAt(unit);
        physicalEnds.push(cell.type === "text" ? position + 1 : end);
        if (position < selection.from)
          visibleOffset += 1;
      }
    }
  });
  return issue === undefined ? Result.ok({ text, physicalStarts, physicalEnds, visibleOffset }) : Result.err(issue);
};
var isCanonicalJoinBoundary = (state, direction) => {
  if (!(state.selection instanceof TextSelection) || !state.selection.empty)
    return false;
  const context = visibleDeletionContext(state);
  if (context.isErr())
    return false;
  const { text, visibleOffset } = context.value;
  return visibleOffset === (direction === "backward" ? 0 : text.length);
};
var deletionRange = (state, direction) => {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.isInline && selection.node.isAtom && selection.node.type.name !== "noteMarker")
    return Result.ok({ from: selection.from, to: selection.to });
  if (selection instanceof CellSelection)
    return Result.ok({ from: selection.from, to: selection.to });
  if (selection instanceof AllSelection)
    return Result.ok(canonicalSelectionRange(state));
  if (!(selection instanceof TextSelection))
    return refuse("Canonical deletion requires text, an inline atom, or the whole document selection.", INVALID_REQUEST);
  if (!selection.empty)
    return Result.ok({ from: selection.from, to: selection.to });
  const parent = selection.$from.parent;
  const offset = selection.$from.parentOffset;
  const adjacent = direction === "backward" ? parent.childBefore(offset).node : parent.childAfter(offset).node;
  if (adjacent?.type.name === "noteMarker")
    return refuse("Automatic note marks cannot be deleted as characters.", INVALID_REQUEST);
  const context = visibleDeletionContext(state);
  if (context.isErr())
    return context;
  const { text, physicalStarts, physicalEnds, visibleOffset } = context.value;
  if (splitsSurrogatePair(text, visibleOffset))
    return refuse("The deletion would split a surrogate pair.", INVALID_REQUEST);
  if (splitsGraphemeCluster(text, visibleOffset))
    return refuse("Character deletion requires a caret at a grapheme boundary.", INVALID_REQUEST);
  if (direction === "backward" && visibleOffset === 0 || direction === "forward" && visibleOffset === text.length)
    return refuse("There is no visible character to delete in this paragraph.", INVALID_REQUEST);
  let boundary = visibleOffset + (direction === "backward" ? -1 : 1);
  while (splitsGraphemeCluster(text, boundary))
    boundary += direction === "backward" ? -1 : 1;
  const from = physicalStarts.at(direction === "backward" ? boundary : visibleOffset);
  const to = itemBefore(physicalEnds, direction === "backward" ? visibleOffset : boundary);
  if (from === undefined || to === undefined)
    panic("Canonical deletion lost a grapheme boundary.");
  return Result.ok({ from, to });
};
var measuredDeletionRange = ({
  state,
  measured,
  direction
}) => {
  const context = visibleDeletionContext(state);
  if (context.isErr())
    return context;
  const { physicalStarts, physicalEnds } = context.value;
  const { selection } = state;
  const covered = direction === "backward" && (selection.empty || measured.from < selection.from) ? backwardRangeAcrossGroupDrawings(state.doc, measured) : rangeAcrossGroupDrawings(state.doc, measured);
  let from;
  let to;
  for (const [unit, start] of physicalStarts.entries()) {
    const end = physicalEnds.at(unit);
    if (end === undefined)
      panic("Canonical deletion lost a visible character's end.");
    if (start < covered.from || end > covered.to)
      continue;
    from ??= start;
    to = end;
  }
  if (from === undefined || to === undefined)
    return Result.ok(null);
  let noteMarkers = 0;
  state.doc.nodesBetween(from, to, (node) => {
    if (node.type.name === "noteMarker")
      noteMarkers += 1;
  });
  if (noteMarkers > 0)
    return refuse("Automatic note marks cannot be deleted as characters.", INVALID_REQUEST);
  return Result.ok({ from, to });
};
var createCanonicalSession = (document, styles, options = {}) => createDeferredCanonicalSession(document, styles, {
  ...options,
  mutationOps: options.mutationOps ?? DEFAULT_CANONICAL_MUTATION_OPS
});
var createCanonicalSessionTaking = (document, styles, options = {}) => createDeferredCanonicalSessionTaking(document, styles, {
  ...options,
  mutationOps: options.mutationOps ?? DEFAULT_CANONICAL_MUTATION_OPS
});
export {
  CANONICAL_PROJECTION_META,
  CanonicalSessionError,
  createCanonicalSession,
  createCanonicalSessionTaking,
  createDeferredCanonicalSession,
  createDeferredCanonicalSessionTaking,
  deletionRange,
  isCanonicalJoinBoundary,
  isCanonicalProjectionTransaction,
  measuredDeletionRange,
  newStoryProjectionCaches,
  project as projectCanonicalStory,
  publishCanonicalProjection
};
