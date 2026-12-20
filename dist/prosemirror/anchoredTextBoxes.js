// src/prosemirror/anchoredTextBoxes.ts
import {
  Fragment
} from "prosemirror-model";
import { expectImageAttrs, expectTextBoxAttrs } from "./attrs/index.js";
import { TEXT_BOX_ANCHOR_NODE_NAME } from "./extensions/nodes/TextBoxAnchorExtension.js";
import { isBlockBoundaryNode } from "./keptRangeBoundaries.js";
import { readTextBoxAnchorAttrs } from "./textBoxAnchorAttrs.js";
var collectAnchorId = (node, ids) => {
  const anchorId = textBoxAnchorIdOf(node);
  if (anchorId !== undefined) {
    ids.add(anchorId);
  }
};
var textBoxAnchorIdOf = (node) => {
  if (node.type.name !== TEXT_BOX_ANCHOR_NODE_NAME) {
    return;
  }
  const attrs = readTextBoxAnchorAttrs(node);
  return attrs.ok ? attrs.value.anchorId : undefined;
};
var textBoxAnchorIdsIn = (node) => {
  const ids = new Set;
  node.descendants((child) => {
    collectAnchorId(child, ids);
    return true;
  });
  return ids;
};
var anchoredTextBoxId = (node) => {
  if (node.type.name !== "textBox") {
    return;
  }
  const attrs = expectTextBoxAttrs(node);
  return attrs._docxPlacement === "inlineWithPrevious" ? attrs._docxAnchorId : undefined;
};
var groupTextBoxAnchorIds = ($in) => {
  const ids = new Set;
  let paragraph = $in.depth;
  while (paragraph > 0 && !$in.node(paragraph).isTextblock)
    paragraph -= 1;
  if (paragraph === 0)
    return ids;
  const container = $in.node(paragraph - 1);
  for (let index = $in.index(paragraph - 1) + 1;index < container.childCount; index += 1) {
    const sibling = container.child(index);
    const anchorId = anchoredTextBoxId(sibling);
    if (anchorId === undefined)
      break;
    if (expectTextBoxAttrs(sibling)._docxGroupChild)
      ids.add(anchorId);
  }
  return ids;
};
var liftsTextBoxes = (node) => node.type.name === "image" && expectImageAttrs(node)._docxLiftedTextBoxes !== undefined;
var groupDrawingAround = (doc, position) => {
  const $at = doc.resolve(position);
  const anchorId = $at.nodeAfter ? textBoxAnchorIdOf($at.nodeAfter) : undefined;
  if (anchorId === undefined)
    return;
  const lifted = groupTextBoxAnchorIds($at);
  const isLifted = (node) => {
    const id = node ? textBoxAnchorIdOf(node) : undefined;
    return id !== undefined && lifted.has(id);
  };
  const { parent } = $at;
  let from = position;
  let first = $at.index();
  for (;; ) {
    const before = parent.maybeChild(first - 1);
    if (!isLifted(before))
      break;
    from -= before.nodeSize;
    first -= 1;
  }
  const picture = parent.maybeChild(first - 1);
  if (picture === null || !lifted.has(anchorId) || !liftsTextBoxes(picture))
    return;
  let to = position;
  for (let index = $at.index();; index += 1) {
    const node = parent.maybeChild(index);
    if (!isLifted(node))
      return { from: from - picture.nodeSize, to };
    to += node.nodeSize;
  }
};
var outsideGroupDrawing = (doc, position) => groupDrawingAround(doc, position)?.to ?? position;
var rangeAcrossGroupDrawings = (doc, { from, to }) => ({
  from: outsideGroupDrawing(doc, from),
  to: outsideGroupDrawing(doc, to)
});
var backwardRangeAcrossGroupDrawings = (doc, { from, to }) => ({
  from: groupDrawingAround(doc, from)?.from ?? from,
  to: outsideGroupDrawing(doc, to)
});
var groupDrawingAnchorIdsIn = (content) => {
  const ids = new Set;
  const collect = (fragment) => {
    let inGroup = false;
    fragment.forEach((node) => {
      if (!node.isLeaf) {
        inGroup = false;
        collect(node.content);
        return;
      }
      const anchorId = textBoxAnchorIdOf(node);
      if (anchorId !== undefined) {
        if (inGroup)
          ids.add(anchorId);
        return;
      }
      inGroup = liftsTextBoxes(node);
    });
  };
  collect(content);
  return ids;
};
var standsBesideBlocks = (node) => isBlockBoundaryNode(node) || anchoredTextBoxId(node) !== undefined;
var endOfParagraphWithItsTextBoxes = (doc, position) => {
  const paragraph = doc.nodeAt(position);
  if (!paragraph) {
    return position;
  }
  let end = position + paragraph.nodeSize;
  const anchors = textBoxAnchorIdsIn(paragraph);
  if (anchors.size === 0) {
    return end;
  }
  const after = doc.resolve(end);
  for (let index = after.index();index < after.parent.childCount; index += 1) {
    const sibling = after.parent.child(index);
    const anchorId = anchoredTextBoxId(sibling);
    if (anchorId === undefined || !anchors.has(anchorId)) {
      break;
    }
    end += sibling.nodeSize;
  }
  return end;
};
var blockWithItsTextBoxesBefore = ($at) => {
  let position = $at.pos;
  for (let index = $at.index() - 1;index >= 0; index -= 1) {
    const node = $at.parent.child(index);
    position -= node.nodeSize;
    if (anchoredTextBoxId(node) === undefined) {
      return { node, position };
    }
  }
  return null;
};
var droppedTextBoxAnchorIds = (before, after) => {
  const dropped = textBoxAnchorIdsIn(before);
  if (dropped.size === 0) {
    return dropped;
  }
  for (const anchorId of textBoxAnchorIdsIn(after)) {
    dropped.delete(anchorId);
  }
  return dropped;
};
var deleteTextBoxesAnchoredAt = (tr, anchorIds) => {
  if (anchorIds.size === 0) {
    return false;
  }
  const ranges = [];
  tr.doc.descendants((node, position) => {
    const anchorId = anchoredTextBoxId(node);
    if (anchorId !== undefined && anchorIds.has(anchorId)) {
      ranges.push({ from: position, to: position + node.nodeSize });
      return false;
    }
    return !node.isTextblock;
  });
  for (const { from, to } of ranges.toReversed()) {
    tr.delete(from, to);
  }
  return ranges.length > 0;
};
var gatherTextBoxesAfterParagraph = (tr, position) => {
  const paragraph = tr.doc.nodeAt(position);
  if (!paragraph) {
    return;
  }
  const anchors = textBoxAnchorIdsIn(paragraph);
  if (anchors.size === 0) {
    return;
  }
  const boxesEnd = endOfParagraphWithItsTextBoxes(tr.doc, position);
  const at = tr.doc.resolve(boxesEnd);
  const moved = [];
  let offset = boxesEnd;
  for (let index = at.index();index < at.parent.childCount; index += 1) {
    const sibling = at.parent.child(index);
    const anchorId = anchoredTextBoxId(sibling);
    if (anchorId !== undefined && anchors.has(anchorId)) {
      moved.push({ node: sibling, from: offset });
    }
    offset += sibling.nodeSize;
  }
  if (moved.length === 0) {
    return;
  }
  for (const { node, from } of moved.toReversed()) {
    tr.delete(from, from + node.nodeSize);
  }
  tr.insert(boxesEnd, Fragment.fromArray(moved.map(({ node }) => node)));
};
var textBoxAnchorIdsBetween = (doc, from, to) => {
  const ids = new Set;
  doc.nodesBetween(from, to, (node) => {
    collectAnchorId(node, ids);
    return true;
  });
  return ids;
};
var moveTextBoxesPastNextParagraph = (tr, position) => {
  const paragraph = tr.doc.nodeAt(position);
  if (!paragraph) {
    return false;
  }
  const paragraphEnd = position + paragraph.nodeSize;
  const boxesEnd = endOfParagraphWithItsTextBoxes(tr.doc, position);
  const next = boxesEnd > paragraphEnd ? tr.doc.nodeAt(boxesEnd) : null;
  if (!next || next.type !== paragraph.type) {
    return false;
  }
  const boxes = tr.doc.slice(paragraphEnd, boxesEnd).content;
  tr.delete(paragraphEnd, boxesEnd);
  tr.insert(paragraphEnd + next.nodeSize, boxes);
  return true;
};
export {
  anchoredTextBoxId,
  backwardRangeAcrossGroupDrawings,
  blockWithItsTextBoxesBefore,
  deleteTextBoxesAnchoredAt,
  droppedTextBoxAnchorIds,
  endOfParagraphWithItsTextBoxes,
  gatherTextBoxesAfterParagraph,
  groupDrawingAnchorIdsIn,
  moveTextBoxesPastNextParagraph,
  outsideGroupDrawing,
  rangeAcrossGroupDrawings,
  standsBesideBlocks,
  textBoxAnchorIdOf,
  textBoxAnchorIdsBetween,
  textBoxAnchorIdsIn
};
