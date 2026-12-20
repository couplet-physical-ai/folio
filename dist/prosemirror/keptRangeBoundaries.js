// src/prosemirror/keptRangeBoundaries.ts
import { Mark } from "prosemirror-model";
import {
  planWellFormedRanges,
  recordsCopyOrigin
} from "@stll/docx-core/ops";
import { expectBookmarkBoundaryAttrs } from "./bookmarkBoundaryAttrs.js";
import { expectCommentRangeBoundaryAttrs } from "./commentRangeBoundaryAttrs.js";
import {
  copyOriginBoundaryAfterRemovingAddedAncestors,
  copyOriginBoundaryAfterResolution
} from "./copyOriginResolution.js";
import { planEmptyRanges } from "./emptyRangeAnchor.js";
import { BLOCK_BOOKMARK_BOUNDARY_NODE_NAME } from "./extensions/nodes/BlockBookmarkBoundaryExtension.js";
import { BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/BlockMoveRangeBoundaryExtension.js";
import { BOOKMARK_BOUNDARY_NODE_NAME } from "./extensions/nodes/BookmarkBoundaryExtension.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/CommentRangeBoundaryExtension.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./extensions/nodes/CommentReferenceExtension.js";
import { MOVE_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/MoveRangeBoundaryExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import {
  expectMoveRangeBoundaryAttrs
} from "./moveRangeBoundaryAttrs.js";
import { expectRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
import {
  retainedTrackedRevisionMark,
  trackedRevisionPathOf
} from "./trackedRevisionPath.js";
var REVISION_MARK_NAMES = new Set([
  "insertion",
  "deletion"
]);
var bookmarkItems = (node) => {
  const attrs = expectBookmarkBoundaryAttrs(node);
  return attrs.type === "start" ? [
    {
      type: "bookmarkStart",
      id: attrs.id,
      name: attrs.name,
      ...attrs.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: attrs.copyOriginAncestors }
    }
  ] : [
    {
      type: "bookmarkEnd",
      id: attrs.id,
      ...attrs.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: attrs.copyOriginAncestors }
    }
  ];
};
var BOUNDARY_ITEMS = {
  [BOOKMARK_BOUNDARY_NODE_NAME]: bookmarkItems,
  [BLOCK_BOOKMARK_BOUNDARY_NODE_NAME]: bookmarkItems,
  [MOVE_RANGE_BOUNDARY_NODE_NAME]: (node) => [
    expectMoveRangeBoundaryAttrs(node)
  ],
  [BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME]: (node) => [
    expectMoveRangeBoundaryAttrs(node)
  ],
  [RANGE_ANCHOR_NODE_NAME]: (node) => {
    return [...expectRangeAnchorAttrs(node).markers];
  },
  [COMMENT_RANGE_BOUNDARY_NODE_NAME]: (node) => [
    expectCommentRangeBoundaryAttrs(node).marker
  ]
};
var isBoundaryNodeName = (name) => Object.hasOwn(BOUNDARY_ITEMS, name);
var rangeBoundaryItemsOf = (node) => isBoundaryNodeName(node.type.name) ? BOUNDARY_ITEMS[node.type.name](node) : [];
var isComment = (item) => item.type === "commentRangeStart" || item.type === "commentRangeEnd";
var keepsRangeBoundary = (node) => {
  const items = rangeBoundaryItemsOf(node);
  return items.length > 0 && !items.some(isComment);
};
var BOUNDARY_SIDES = {
  bookmarkStart: { family: "bookmark", side: "start" },
  bookmarkEnd: { family: "bookmark", side: "end" },
  commentRangeStart: { family: "comment", side: "start" },
  commentRangeEnd: { family: "comment", side: "end" },
  moveFromRangeStart: { family: "moveFrom", side: "start" },
  moveFromRangeEnd: { family: "moveFrom", side: "end" },
  moveToRangeStart: { family: "moveTo", side: "start" },
  moveToRangeEnd: { family: "moveTo", side: "end" }
};
var occurrenceOf = (item, kept, keptFrom) => {
  const { family, side } = BOUNDARY_SIDES[item.type];
  return {
    boundary: `${item.type}:${item.id}`,
    range: `${family}:${item.id}`,
    side,
    kept,
    copied: "copyOriginAncestors" in item && item.copyOriginAncestors !== undefined,
    copiesMarked: recordsCopyOrigin(item),
    ...kept && keptFrom !== undefined ? { keptFrom } : {}
  };
};
var keptRevisionDates = new WeakMap;
var removingRevisionDate = (node, selection) => {
  for (const mark of node.marks) {
    if (!REVISION_MARK_NAMES.has(mark.type.name))
      continue;
    const layer = trackedRevisionPathOf(mark).find((candidate) => selection.resolves(candidate.revisionId) && revisionLayerRemovesContent(candidate, selection.mode));
    if (layer !== undefined)
      return layer.date ?? "";
  }
  return "";
};
var boundariesIn = (doc, kept) => {
  const found = [];
  doc.descendants((node, position) => {
    for (const item of rangeBoundaryItemsOf(node))
      found.push({
        position,
        node,
        item,
        occurrence: occurrenceOf(item, kept.has(node), keptRevisionDates.get(node))
      });
    return true;
  });
  return found;
};
var isBookmark = (item) => item.type === "bookmarkStart" || item.type === "bookmarkEnd";
var pointRangeHalf = (node, half, marks) => {
  if (isComment(half) || isBookmark(half))
    return;
  return node.type.schema.nodes[MOVE_RANGE_BOUNDARY_NODE_NAME]?.create({ marker: half }, null, marks);
};
var boundaryNode = (item, schema, inline) => {
  if (item.type === "bookmarkStart" || item.type === "bookmarkEnd") {
    const attrs = item.type === "bookmarkStart" ? {
      type: "start",
      id: item.id,
      name: item.name,
      ...item.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: item.copyOriginAncestors }
    } : {
      type: "end",
      id: item.id,
      ...item.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: item.copyOriginAncestors }
    };
    return schema.nodes[inline ? BOOKMARK_BOUNDARY_NODE_NAME : BLOCK_BOOKMARK_BOUNDARY_NODE_NAME]?.create(attrs);
  }
  if (isComment(item))
    return;
  return schema.nodes[inline ? MOVE_RANGE_BOUNDARY_NODE_NAME : BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME]?.create({ marker: item });
};
var blockBoundariesOf = (nodes) => nodes.flatMap((node) => rangeBoundaryItemsOf(node).flatMap((item) => {
  const block = boundaryNode(item, node.type.schema, false);
  return block === undefined ? [] : [block];
}));
var carriesCommentAnchor = (node) => node.type.name === COMMENT_REFERENCE_NODE_NAME || rangeBoundaryItemsOf(node).some(isComment);
var isBlockBoundaryNode = (node) => node != null && !node.isInline && rangeBoundaryItemsOf(node).length > 0;
var inlineBoundariesOf = (blocks) => {
  const inline = [];
  for (const block of blocks) {
    if (!isBlockBoundaryNode(block))
      return null;
    for (const item of rangeBoundaryItemsOf(block)) {
      const node = boundaryNode(item, block.type.schema, true);
      if (node === undefined)
        return null;
      inline.push(node);
    }
  }
  return inline;
};
var paragraphRemainsOf = (paragraph) => {
  const inline = [];
  paragraph.descendants((node) => {
    const carried = rangeBoundaryItemsOf(node);
    const remains = carried.length > 0 ? copyOriginBoundaryAfterRemovingAddedAncestors(node) : node;
    if ((carried.length > 0 || node.type.name === COMMENT_REFERENCE_NODE_NAME) && remains !== null)
      inline.push(remains);
    return true;
  });
  return inline;
};
var marksBeside = (node, anchor) => [
  ...node.marks.filter((mark) => !REVISION_MARK_NAMES.has(mark.type.name)),
  ...anchor.marks.filter((mark) => REVISION_MARK_NAMES.has(mark.type.name))
];
var movedBeside = (moving, anchor) => rangeBoundaryItemsOf(moving.node).length === 1 ? moving.node.mark(marksBeside(moving.node, anchor)) : pointRangeHalf(moving.node, moving.item, marksBeside(moving.node, anchor));
var normalizeKeptRangeBoundaries = (tr, kept) => {
  if (kept.size > 0)
    wellFormKeptRangeBoundaries(tr, kept);
  collapseEmptyMoveRanges(tr);
};
var collapseEmptyMoveRanges = (tr) => {
  const anchorType = tr.doc.type.schema.nodes[RANGE_ANCHOR_NODE_NAME];
  if (anchorType === undefined)
    return;
  const pairs = [];
  tr.doc.descendants((node, position) => {
    if (!node.isTextblock)
      return true;
    let previous;
    node.forEach((child, offset) => {
      const childPosition = position + 1 + offset;
      if (previous !== undefined && child.type.name === MOVE_RANGE_BOUNDARY_NODE_NAME && previous.node.type.name === MOVE_RANGE_BOUNDARY_NODE_NAME) {
        const start = expectMoveRangeBoundaryAttrs(previous.node);
        const end = expectMoveRangeBoundaryAttrs(child);
        if (start.id === end.id && (start.type === "moveFromRangeStart" && end.type === "moveFromRangeEnd" || start.type === "moveToRangeStart" && end.type === "moveToRangeEnd") && Mark.sameSet(previous.node.marks, child.marks)) {
          pairs.push({
            position: previous.position,
            start: previous.node,
            end: child
          });
          previous = undefined;
          return;
        }
      }
      previous = { node: child, position: childPosition };
    });
    return false;
  });
  for (const { position, start, end } of pairs.toReversed()) {
    const anchored = planEmptyRanges([
      expectMoveRangeBoundaryAttrs(start),
      expectMoveRangeBoundaryAttrs(end)
    ]).anchorAt.get(0);
    if (anchored === undefined)
      continue;
    tr.replaceWith(position, position + start.nodeSize + end.nodeSize, anchorType.create(anchored, null, start.marks));
  }
};
var wellFormKeptRangeBoundaries = (tr, kept) => {
  const found = boundariesIn(tr.doc, kept);
  const plan = planWellFormedRanges(found.map(({ occurrence }) => occurrence));
  const leaving = new Set(plan.dropped);
  for (const { moving } of plan.moved)
    leaving.add(moving);
  const edits = [];
  const byNode = new Map;
  for (const [index, { position }] of found.entries())
    byNode.set(position, [...byNode.get(position) ?? [], index]);
  for (const [position, indices] of byNode) {
    const staying = indices.filter((index) => !leaving.has(index));
    const node = found[indices[0] ?? -1]?.node;
    if (node === undefined || staying.length === indices.length)
      continue;
    const half = staying.length === 1 ? found[staying[0] ?? -1] : undefined;
    edits.push(half === undefined ? { kind: "delete", position, node } : { kind: "narrow", position, node, half: half.item });
  }
  for (const { moving: movingIndex, anchor: anchorIndex, side } of plan.moved) {
    const moving = found[movingIndex];
    const anchor = found[anchorIndex];
    const moved = moving === undefined || anchor === undefined ? undefined : movedBeside(moving, anchor.node);
    if (anchor !== undefined && moved !== undefined)
      edits.push({
        kind: "move",
        position: side === "after" ? anchor.position + anchor.node.nodeSize : anchor.position,
        node: moved
      });
  }
  const order = (edit) => edit.kind === "move" ? 1 : 0;
  for (const edit of edits.toSorted((left, right) => right.position - left.position || order(left) - order(right))) {
    if (edit.kind === "move")
      tr.insert(edit.position, edit.node);
    else if (edit.kind === "delete")
      tr.delete(edit.position, edit.position + edit.node.nodeSize);
    else {
      const half = pointRangeHalf(edit.node, edit.half, edit.node.marks);
      if (half === undefined)
        tr.delete(edit.position, edit.position + edit.node.nodeSize);
      else
        tr.replaceWith(edit.position, edit.position + edit.node.nodeSize, half);
    }
  }
};
var revisionLayerRemovesContent = (layer, mode) => mode === "accept" ? layer.type === "deletion" || layer.type === "moveFrom" : layer.type === "insertion" || layer.type === "moveTo";
var layerKey = (layer) => `${layer.type}:${layer.revisionId}`;
var landingMarks = (removed, selection) => removed.marks.flatMap((mark) => {
  if (!REVISION_MARK_NAMES.has(mark.type.name))
    return [];
  const path = trackedRevisionPathOf(mark);
  const cut = path.findIndex((layer) => selection.resolves(layer.revisionId) && revisionLayerRemovesContent(layer, selection.mode));
  const pendingDeletions = cut === -1 || selection.mode !== "reject" ? [] : path.slice(cut + 1).filter((layer) => layer.type === "deletion" && !selection.resolves(layer.revisionId));
  const standing = new Set([...cut === -1 ? path : path.slice(0, cut), ...pendingDeletions].filter((layer) => !selection.resolves(layer.revisionId)).map(layerKey));
  if (standing.size === path.length)
    return [mark];
  const landing = retainedTrackedRevisionMark(mark, (layer) => standing.has(layerKey(layer)));
  return landing === null ? [] : [landing];
});
var COVERAGE_MARK_NAMES = new Set(["comment"]);
var removeResolvedSubtree = (node, selection) => {
  const kept = [];
  const landing = landingMarks(node, selection);
  const visit = (candidate) => {
    if (keepsRangeBoundary(candidate)) {
      const withResolvedCopyOrigin = copyOriginBoundaryAfterResolution(candidate, selection);
      if (withResolvedCopyOrigin === null)
        return;
      const keptNode = withResolvedCopyOrigin.type.create(withResolvedCopyOrigin.attrs, null, [
        ...candidate.marks.filter((mark) => !REVISION_MARK_NAMES.has(mark.type.name) && !COVERAGE_MARK_NAMES.has(mark.type.name)),
        ...landing
      ]);
      keptRevisionDates.set(keptNode, removingRevisionDate(candidate.marks.some((mark) => REVISION_MARK_NAMES.has(mark.type.name)) ? candidate : node, selection));
      kept.push(keptNode);
      return;
    }
    candidate.forEach(visit);
  };
  if (selection.mode === "reject")
    visit(node);
  return { kept };
};
export {
  REVISION_MARK_NAMES,
  blockBoundariesOf,
  carriesCommentAnchor,
  inlineBoundariesOf,
  isBlockBoundaryNode,
  normalizeKeptRangeBoundaries,
  paragraphRemainsOf,
  rangeBoundaryItemsOf,
  removeResolvedSubtree,
  revisionLayerRemovesContent
};
