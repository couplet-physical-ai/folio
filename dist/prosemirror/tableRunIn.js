// src/prosemirror/tableRunIn.ts
import { Fragment, Slice } from "prosemirror-model";
import {
  ReplaceAroundStep,
  ReplaceStep,
  StepMap
} from "prosemirror-transform";
import { paragraphMarkOutcome } from "@stll/docx-core/ops";
import {
  getProseParagraphPropertySourceToken,
  recreateProseNodeWithParagraphPropertySource as rebuild
} from "../docx/paragraphPropertySource.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import { expectCommentReferenceAttrs } from "./commentReferenceAttrs.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./extensions/nodes/CommentReferenceExtension.js";
import {
  paragraphRemainsOf,
  REVISION_MARK_NAMES,
  revisionLayerRemovesContent
} from "./keptRangeBoundaries.js";
import { rebaseParagraphRuns } from "./rebaseParagraphRunFormatting.js";
import {
  paragraphRunStyleContext
} from "./runStyleFormatting.js";
import { trackedRevisionPathOf } from "./trackedRevisionPath.js";
import { paragraphContentOf } from "./zeroWidthAnchors.js";
var runInCellPending = (table, everyChange) => {
  const deletionStays = everyChange === "reject";
  let node = table;
  while (node?.type.spec["tableRole"] === "table") {
    const row = node.firstChild;
    if (!row)
      return false;
    if (row.attrs["trIns"] != null)
      return true;
    if (row.attrs["trDel"] != null && !deletionStays)
      return true;
    const cell = row.firstChild;
    if (!cell)
      return false;
    const marker = cell.attrs["cellMarker"];
    if (marker != null && !(deletionStays && marker.kind === "del"))
      return true;
    node = cell.firstChild;
  }
  return false;
};
var rowGoes = (row, mode) => row.attrs[mode === "accept" ? "trDel" : "trIns"] != null;
var tableGoes = (table, { mode, deletedRows }) => {
  if (table.type.spec["tableRole"] !== "table" || table.childCount === 0)
    return false;
  for (let index = 0;index < table.childCount; index++) {
    if (deletedRows?.has(index) !== true && !rowGoes(table.child(index), mode))
      return false;
  }
  return true;
};
var runInTarget = (doc, tablePos, everyChange) => {
  let node = doc.nodeAt(tablePos);
  let pos = tablePos;
  const table = node;
  const firstRow = table?.firstChild;
  if (!table || table.type.spec["tableRole"] !== "table" || !firstRow)
    return null;
  if (runInCellPending(table, everyChange))
    return null;
  while (node && node.type.name !== "paragraph") {
    const child = node.firstChild;
    if (!child || child.isInline)
      return null;
    pos += 1;
    node = child;
  }
  return node ? { pos, node } : null;
};
var paragraphAfterContentRemoval = (paragraph, everyChange) => everyChange ? paragraph.copy(Fragment.fromArray(paragraph.children.filter((child) => !child.marks.some((mark) => REVISION_MARK_NAMES.has(mark.type.name) && trackedRevisionPathOf(mark).some((layer) => revisionLayerRemovesContent(layer, everyChange)))))) : paragraph;
var runParagraphIntoTable = ({
  tr,
  paragraphPos,
  styleResolver,
  everyChange
}) => {
  const paragraph = tr.doc.nodeAt(paragraphPos);
  if (paragraph?.type.name !== "paragraph")
    return null;
  if (expectParagraphAttrs(paragraph)._sectionProperties !== undefined)
    return null;
  const left = paragraphAfterContentRemoval(paragraph, everyChange);
  const remains = paragraphRemainsOf(left);
  if (!paragraphContentOf(left) && remains.length === 0)
    return null;
  const tablePos = paragraphPos + paragraph.nodeSize;
  const target = runInTarget(tr.doc, tablePos, everyChange);
  if (!target)
    return null;
  const $target = tr.doc.resolve(target.pos + 1);
  const containerDepth = tr.doc.resolve(paragraphPos).depth;
  let opening = Fragment.empty;
  for (let depth = $target.depth;depth > containerDepth; depth--) {
    opening = Fragment.from(rebuild($target.node(depth), { content: opening }));
  }
  const levels = $target.depth - containerDepth;
  tr.step(new ReplaceAroundStep(paragraphPos, target.pos + 1, paragraphPos + 1, paragraphPos + paragraph.nodeSize - 1, new Slice(opening, 0, levels), levels, true));
  const position = paragraphPos + levels - 1;
  if (styleResolver && paragraph.content.size > 0) {
    rebaseParagraphRuns({
      previousContext: paragraphRunStyleContext(paragraph, styleResolver),
      paragraphPosition: position,
      range: { from: 0, to: paragraph.content.size },
      styleResolver,
      tr
    });
  }
  const displaced = getProseParagraphPropertySourceToken(paragraph);
  const selected = getProseParagraphPropertySourceToken(target.node);
  const closing = paragraphPos + paragraph.nodeSize - 1;
  const map = new StepMap([
    paragraphPos,
    0,
    levels - 1,
    closing,
    target.pos + 1 - closing,
    0
  ]);
  return {
    position,
    map,
    transfer: {
      displacedToken: typeof displaced === "string" ? displaced : null,
      selectedToken: typeof selected === "string" ? selected : null
    }
  };
};
var isDeletedPPrMark = (value) => typeof value === "object" && value !== null && "kind" in value && (value.kind === "del" || value.kind === "moveFrom");
var markGoesWhenAccepted = (value) => isDeletedPPrMark(value) || typeof value === "object" && value !== null && "deletion" in value && value.deletion !== undefined && value.deletion !== null;
var markGoes = (paragraph, mode) => {
  const mark = expectParagraphAttrs(paragraph).pPrMark;
  if (!mark)
    return false;
  return mode === "accept" ? markGoesWhenAccepted(mark) : mark.kind === "ins" || mark.kind === "moveTo";
};
var markedCommentIds = (paragraph) => {
  const ids = new Set;
  paragraph.descendants((node) => {
    if (!node.isInline || node.type.name === COMMENT_REFERENCE_NODE_NAME)
      return true;
    for (const mark of node.marks) {
      const commentId = mark.attrs["commentId"];
      if (mark.type.name === "comment" && mark.attrs["point"] !== true && typeof commentId === "number")
        ids.add(commentId);
    }
    return true;
  });
  return ids;
};
var withoutOrphanedCommentReferences = (paragraph, left) => {
  const kept = markedCommentIds(left);
  const orphaned = new Set([...markedCommentIds(paragraph)].filter((id) => !kept.has(id)));
  if (orphaned.size === 0)
    return left;
  return left.copy(Fragment.fromArray(left.children.filter((child) => child.type.name !== COMMENT_REFERENCE_NODE_NAME || !orphaned.has(expectCommentReferenceAttrs(child).commentId))));
};
var paragraphGoes = (paragraph, mode) => {
  if (paragraph.type.name !== "paragraph" || !markGoes(paragraph, mode) || expectParagraphAttrs(paragraph)._sectionProperties != null)
    return false;
  const left = withoutOrphanedCommentReferences(paragraph, paragraphAfterContentRemoval(paragraph, mode));
  if (paragraphContentOf(left))
    return false;
  const remains = paragraphRemainsOf(left);
  return remains.length === 0;
};
var paragraphBeforeRemovedBlock = ({
  parent,
  index,
  mode
}) => {
  const paragraph = parent.child(index);
  const next = parent.maybeChild(index + 1);
  if (paragraph.type.name !== "paragraph" || !next || !markGoes(paragraph, mode)) {
    return false;
  }
  if (tableGoes(next, { mode }))
    return true;
  if (paragraphGoes(paragraph, mode))
    return false;
  let following = index + 1;
  while (following < parent.childCount) {
    const block = parent.child(following);
    if (!paragraphGoes(block, mode))
      break;
    following += 1;
  }
  return following > index + 1 && parent.maybeChild(following)?.type.spec["tableRole"] === "table";
};
var runsIntoFollowingTable = ({
  parent,
  index,
  mode
}) => {
  const paragraph = parent.child(index);
  const next = parent.maybeChild(index + 1);
  if (paragraph.type.name !== "paragraph" || next?.type.spec["tableRole"] !== "table" || !markGoes(paragraph, mode)) {
    return false;
  }
  const remains = paragraphRemainsOf(paragraph);
  const holdsContent = paragraphContentOf(paragraph);
  const needsCommentHost = !holdsContent && remains.length > 0;
  let hasPrecedingCommentHost = false;
  for (let previousIndex = needsCommentHost ? index - 1 : -1;previousIndex >= 0; previousIndex -= 1) {
    const previous = parent.child(previousIndex);
    if (previous.type.name !== "paragraph")
      break;
    if (!markGoes(previous, mode) || expectParagraphAttrs(previous)._sectionProperties !== undefined) {
      hasPrecedingCommentHost = true;
      break;
    }
    const retained = paragraphAfterContentRemoval(previous, mode);
    if (paragraphContentOf(retained))
      break;
  }
  return paragraphMarkOutcome({
    follows: "table",
    holdsContent,
    markWasAdded: expectParagraphAttrs(paragraph).pPrMark?.kind === "ins" || expectParagraphAttrs(paragraph).pPrMark?.kind === "moveTo",
    containerStillEndsWithParagraph: false,
    followingTableCanReceiveRunIn: expectParagraphAttrs(paragraph)._sectionProperties === undefined && !runInCellPending(next, mode),
    needsFollowingCommentHost: needsCommentHost && !hasPrecedingCommentHost
  }).kind === "run-in";
};
var moveRemovedBlocksBeforeParagraphs = (tr, mode) => {
  const maps = [];
  for (;; ) {
    let move = null;
    tr.doc.descendants((node, position, parent, index) => {
      if (move !== null)
        return false;
      if (node.type.name !== "paragraph")
        return !node.isTextblock;
      const block = parent?.maybeChild(index + 1);
      if (parent && block && paragraphBeforeRemovedBlock({ parent, index, mode })) {
        move = { position, paragraph: node, block };
      }
      return false;
    });
    if (move === null)
      return maps;
    const { position, paragraph, block } = move;
    const blockPosition = position + paragraph.nodeSize;
    tr.step(new ReplaceStep(position, blockPosition + block.nodeSize, new Slice(Fragment.fromArray([block, paragraph]), 0, 0)));
    maps.push(new StepMap([
      position,
      0,
      block.nodeSize,
      blockPosition,
      block.nodeSize,
      0
    ]));
  }
};
var runParagraphsIntoTables = (tr, mode, styleResolver) => {
  const tried = new Set;
  const targets = [];
  const transfers = [];
  const maps = moveRemovedBlocksBeforeParagraphs(tr, mode);
  for (;; ) {
    let candidate = null;
    tr.doc.descendants((node, pos, parent, index) => {
      if (node.type.name !== "paragraph")
        return !node.isTextblock;
      if (parent && runsIntoFollowingTable({
        parent,
        index,
        mode
      }) && !tried.has(pos)) {
        candidate = pos;
      }
      return false;
    });
    if (candidate === null)
      return { targets, maps, transfers };
    tried.add(candidate);
    const ranIn = runParagraphIntoTable({
      tr,
      paragraphPos: candidate,
      styleResolver,
      everyChange: mode
    });
    if (ranIn !== null) {
      targets.push({ position: ranIn.position, step: tr.steps.length });
      transfers.push(ranIn.transfer);
      maps.push(ranIn.map);
      for (const map of moveRemovedBlocksBeforeParagraphs(tr, mode))
        maps.push(map);
      tried.clear();
    }
  }
};
export {
  isDeletedPPrMark,
  markGoesWhenAccepted,
  paragraphBeforeRemovedBlock,
  paragraphGoes,
  runInCellPending,
  runParagraphIntoTable,
  runParagraphsIntoTables,
  runsIntoFollowingTable,
  tableGoes
};
