// src/prosemirror/replacedAnnotations.ts
import {
  Fragment,
  Mark
} from "prosemirror-model";
import { isCommentExhausted } from "@stll/docx-core/ops";
import { isCommentAnchorCarrier } from "../ai-edits/comment-lifecycle.js";
import { minOf } from "../utils/extremes.js";
import { isAnnotationMarkerNode } from "./annotationMarkers.js";
import {
  expectParagraphAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs
} from "./attrs/index.js";
import { expectCommentRangeBoundaryAttrs } from "./commentRangeBoundaryAttrs.js";
import { BOOKMARK_BOUNDARY_NODE_NAME } from "./extensions/nodes/BookmarkBoundaryExtension.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/CommentRangeBoundaryExtension.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./extensions/nodes/CommentReferenceExtension.js";
import { MOVE_RANGE_BOUNDARY_NODE_NAME } from "./extensions/nodes/MoveRangeBoundaryExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import { TEXT_BOX_ANCHOR_NODE_NAME } from "./extensions/nodes/TextBoxAnchorExtension.js";
import { readMoveRangeBoundaryAttrs } from "./moveRangeBoundaryAttrs.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
import { isZeroWidthAnchor } from "./zeroWidthAnchors.js";
var NON_INCLUSIVE_MARK_DISPOSITION = {
  comment: "carry",
  hyperlink: "carry",
  footnoteRef: "followsTheText",
  runIdentity: "followsTheText",
  hyphenElement: "followsTheText",
  insertion: "followsTheText",
  deletion: "followsTheText",
  runPropertyChange: "followsTheText",
  inlineWrapper: "followsTheText"
};
var nonInclusiveMarkNames = (schema) => Object.entries(schema.marks).filter(([, type]) => type.spec.inclusive === false).map(([name]) => name);
var isCarried = (mark) => NON_INCLUSIVE_MARK_DISPOSITION[mark.type.name] === "carry";
var commentPoint = (schema, id) => schema.node(RANGE_ANCHOR_NODE_NAME, {
  markers: [
    { type: "commentRangeStart", id },
    { type: "commentRangeEnd", id }
  ]
});
var createResolvedCommentPointCollector = ({
  removes,
  retiresStructure
}) => {
  const points = new Map;
  const retained = new Set;
  const removedStructures = [];
  const visit = (node, position, previous) => {
    if (node.type.name === "paragraph") {
      const mark = expectParagraphAttrs(node).pPrMark;
      const precedingMark = previous?.type.name === "paragraph" ? expectParagraphAttrs(previous).pPrMark : null;
      const retiredBoundary = (mark?.kind === "del" || mark?.kind === "moveFrom") && retiresStructure(node, position) || (precedingMark?.kind === "del" || precedingMark?.kind === "moveFrom") && previous !== undefined && retiresStructure(previous, position - previous.nodeSize);
      if (retiredBoundary) {
        let survivingContent = false;
        node.descendants((inline, offset) => {
          if (inline.isInline && !isCommentAnchorCarrier(inline) && !removes(inline, position + 1 + offset))
            survivingContent = true;
          return !survivingContent;
        });
        if (!survivingContent)
          removedStructures.push({
            from: position,
            to: position + node.nodeSize
          });
      }
    }
    if (node.type.name === "tableRow" && expectTableRowAttrs(node).trDel && retiresStructure(node, position)) {
      removedStructures.push({ from: position, to: position + node.nodeSize });
      return true;
    }
    if ((node.type.name === "tableCell" || node.type.name === "tableHeader") && expectTableCellAttrs(node).cellMarker?.kind === "del" && retiresStructure(node, position)) {
      removedStructures.push({ from: position, to: position + node.nodeSize });
      return true;
    }
    if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
      const attrs = readRangeAnchorAttrs(node);
      if (attrs.ok) {
        for (const marker of attrs.value.markers)
          if (marker.type === "commentRangeStart")
            retained.add(marker.id);
      }
    }
    if (!node.isInline || isCommentAnchorCarrier(node) || isAnnotationMarkerNode(node))
      return true;
    const removedWithStructure = removedStructures.some(({ from, to }) => position > from && position < to);
    for (const mark of node.marks) {
      if (mark.type.name !== "comment")
        continue;
      if (mark.attrs["point"] === true)
        continue;
      const id = mark.attrs["commentId"];
      if (!removedWithStructure && !removes(node, position))
        retained.add(id);
      else if (!points.has(id))
        points.set(id, position);
    }
    return true;
  };
  const finish = () => {
    for (const id of points.keys()) {
      if (!isCommentExhausted({
        type: "coverage",
        anchorKind: "range",
        survivingNonCarrierContent: retained.has(id)
      }))
        points.delete(id);
    }
    return points;
  };
  return { visit, finish };
};
var ANCHOR_PLACEMENT = {
  [COMMENT_REFERENCE_NODE_NAME]: "after",
  [COMMENT_RANGE_BOUNDARY_NODE_NAME]: "byCommentRangeBoundaryType",
  [RANGE_ANCHOR_NODE_NAME]: "after",
  [TEXT_BOX_ANCHOR_NODE_NAME]: "after",
  [BOOKMARK_BOUNDARY_NODE_NAME]: "byBoundaryType",
  [MOVE_RANGE_BOUNDARY_NODE_NAME]: "byMoveBoundaryType"
};
var anchorPlacement = (node) => ANCHOR_PLACEMENT[node.type.name];
var opensRange = (node, placement) => {
  if (placement === "byBoundaryType") {
    return node.attrs["type"] === "start";
  }
  if (placement === "byCommentRangeBoundaryType") {
    return expectCommentRangeBoundaryAttrs(node).marker.type === "commentRangeStart";
  }
  if (placement !== "byMoveBoundaryType") {
    return false;
  }
  const marker = readMoveRangeBoundaryAttrs(node);
  return marker.ok && marker.value.type.endsWith("Start");
};
var NOTHING_REPLACED = {
  carried: [],
  leading: [],
  trailing: []
};
var hasReplacedAnnotations = ({
  carried,
  leading,
  trailing
}) => carried.length > 0 || leading.length > 0 || trailing.length > 0;
var lendsMarks = (node, content) => {
  switch (content) {
    case "asWritten":
      return true;
    case "asAccepted":
      return !node.marks.some(({ type }) => type.name === "deletion");
    default: {
      const unhandled = content;
      throw new Error(`Unhandled replaced content ${String(unhandled)}`);
    }
  }
};
var surveyAnnotations = (doc, { from, to, content }) => {
  if (to <= from) {
    return NOTHING_REPLACED;
  }
  const carried = [];
  const leading = [];
  const trailing = [];
  doc.nodesBetween(from, to, (node, position) => {
    if (!node.isInline) {
      return true;
    }
    for (const mark of lendsMarks(node, content) ? node.marks : []) {
      if (isCarried(mark) && !alreadyCarried(mark, carried)) {
        carried.push(mark);
      }
    }
    const placement = anchorPlacement(node);
    if (placement === undefined || position < from || position + node.nodeSize > to) {
      return false;
    }
    (opensRange(node, placement) ? leading : trailing).push(node);
    return false;
  });
  return { carried, leading, trailing };
};
var surveyReplacedAnnotations = (doc, from, to) => surveyAnnotations(doc, {
  from,
  to,
  content: "asWritten"
});
var surveyAcceptedReplacedAnnotations = (doc, from, to) => surveyAnnotations(doc, {
  from,
  to,
  content: "asAccepted"
});
var alreadyCarried = (mark, carried) => carried.some((other) => other.eq(mark) || mark.type.excludes(other.type));
var anchorsSize = (anchors) => {
  let size = 0;
  for (const node of anchors) {
    size += node.nodeSize;
  }
  return size;
};
var addCarriedMarks = (marks, carried) => {
  let next = marks;
  for (const mark of carried) {
    next = mark.addToSet(next);
  }
  return next;
};
var innermostEdge = (node, direction) => {
  if (node.isInline) {
    return isZeroWidthAnchor(node) ? null : node;
  }
  for (let index = direction === 1 ? 0 : node.childCount - 1;index >= 0 && index < node.childCount; index += direction) {
    const found = innermostEdge(node.child(index), direction);
    if (found) {
      return found;
    }
  }
  return null;
};
var contentBesideBoundary = (doc, at, direction) => {
  const $at = doc.resolve(at);
  for (let depth = $at.depth;depth >= 0; depth--) {
    const parent = $at.node(depth);
    const index = $at.index(depth);
    let child = index + direction;
    if (depth === $at.depth) {
      child = direction === 1 ? index : index - 1;
    }
    for (;child >= 0 && child < parent.childCount; child += direction) {
      const found = innermostEdge(parent.child(child), direction);
      if (found) {
        return found;
      }
    }
  }
  return null;
};
var neighboursAt = (doc, at) => {
  const $at = doc.resolve(at);
  const parent = $at.parent;
  const neighbour = (direction) => {
    const adjacent = direction === -1 ? $at.nodeBefore : $at.nodeAfter;
    if (!adjacent || !isZeroWidthAnchor(adjacent)) {
      return adjacent;
    }
    for (let index = direction === -1 ? $at.index() - 2 : $at.index() + 1;index >= 0 && index < parent.childCount; index += direction) {
      const child = parent.child(index);
      if (!isZeroWidthAnchor(child)) {
        return child;
      }
    }
    return null;
  };
  return { before: neighbour(-1), after: neighbour(1) };
};
var contentAround = (doc, from, to = from) => {
  const { before } = neighboursAt(doc, from);
  const { after } = neighboursAt(doc, to);
  const $from = doc.resolve(from);
  const $to = doc.resolve(to);
  return {
    before: before ?? ($from.parent.inlineContent && $from.depth > 0 ? contentBesideBoundary(doc, $from.before(), -1) : null),
    after: after ?? ($to.parent.inlineContent && $to.depth > 0 ? contentBesideBoundary(doc, $to.after(), 1) : null)
  };
};
var commentsAround = (before, after) => before && after ? before.marks.filter((mark) => mark.type.name === "comment" && mark.isInSet(after.marks)) : [];
var commentsSpanningInsertion = (doc, from, to = from) => {
  const { before, after } = contentAround(doc, from, to);
  return commentsAround(before, after);
};
var commentsForTrackedInsertion = (doc, at, pieces) => {
  const { before, after } = contentAround(doc, at);
  const sets = [
    before?.marks ?? [],
    ...pieces,
    after?.marks ?? []
  ];
  const comments = [];
  for (const set of sets) {
    for (const mark of set) {
      if (mark.type.name === "comment" && !mark.isInSet(comments)) {
        comments.push(mark);
      }
    }
  }
  const result = pieces.map((set) => set.filter((mark) => mark.type.name !== "comment"));
  for (const comment of comments) {
    const covered = sets.flatMap((set, index) => comment.isInSet(set) ? [index] : []);
    const first = covered[0];
    const last = covered.at(-1);
    if (first !== 0 && last !== sets.length - 1) {
      continue;
    }
    for (let index = Math.max(first, 1);index <= Math.min(last, pieces.length); index++) {
      result[index - 1] = comment.addToSet([...result[index - 1]]);
    }
  }
  return result;
};
var placeTrackedInsertion = (doc, from, to, pieces) => {
  const stretches = new Map;
  doc.nodesBetween(from, to, (node, position) => {
    if (!node.isText) {
      return true;
    }
    for (const mark of node.marks) {
      if (mark.type.name !== "comment") {
        continue;
      }
      const known = [...stretches.keys()].find((other) => other.eq(mark)) ?? mark;
      const start = Math.max(position, from);
      const end = Math.min(position + node.nodeSize, to);
      const stretch = stretches.get(known);
      stretches.set(known, stretch ? { start: stretch.start, end } : { start, end });
    }
    return false;
  });
  const stretchOf = (set) => {
    const own = [...stretches].filter(([mark]) => mark.isInSet(set));
    if (own.length === 0) {
      return;
    }
    const start = minOf(own.map(([, stretch]) => stretch.start));
    const ascending = (left, right) => left - right;
    const candidates = [
      ...own.map(([, stretch]) => stretch.end).toSorted(ascending),
      ...own.map(([, stretch]) => stretch.start).toSorted(ascending)
    ];
    for (const position of candidates) {
      const { before, after } = neighboursAt(doc, position);
      const nextToAll = own.every(([mark]) => Boolean(before && mark.isInSet(before.marks)) || Boolean(after && mark.isInSet(after.marks)));
      if (nextToAll) {
        return { start, end: position };
      }
    }
    return { start, end: minOf(own.map(([, stretch]) => stretch.end)) };
  };
  const anchored = pieces.map(stretchOf);
  const positions = [];
  let previous = from;
  for (const [index, stretch] of anchored.entries()) {
    let position;
    if (stretch) {
      position = stretch.end;
    } else {
      const next = anchored.slice(index + 1).find((candidate) => candidate !== undefined);
      const placedBefore = anchored.slice(0, index).some((candidate) => candidate !== undefined);
      position = next && !placedBefore ? next.start : to;
      if (placedBefore && next) {
        position = previous;
      }
    }
    position = Math.max(position, previous);
    positions.push(position);
    previous = position;
  }
  return positions;
};
var joinCommentStretches = (tr, at) => {
  const $at = tr.doc.resolve(at);
  if (!$at.parent.inlineContent) {
    return tr;
  }
  const from = $at.start();
  const to = $at.end();
  const leaves = [];
  tr.doc.nodesBetween(from, to, (node, position) => {
    if (!node.isLeaf) {
      return true;
    }
    if (!isZeroWidthAnchor(node)) {
      leaves.push({ node, position });
    }
    return false;
  });
  const comments = [];
  for (const { node } of leaves) {
    for (const mark of node.marks) {
      if (mark.type.name === "comment" && !mark.isInSet(comments)) {
        comments.push(mark);
      }
    }
  }
  let next = tr;
  for (const comment of comments) {
    const covered = leaves.flatMap(({ node }, index) => comment.isInSet(node.marks) ? [index] : []);
    const first = covered[0];
    const last = covered.at(-1);
    if (first === undefined || last === undefined) {
      continue;
    }
    for (let index = first + 1;index < last; index++) {
      const leaf = leaves[index];
      if (leaf === undefined || comment.isInSet(leaf.node.marks)) {
        continue;
      }
      next = next.addMark(leaf.position, leaf.position + leaf.node.nodeSize, comment);
    }
  }
  return next;
};
var commentsAcrossBlockBoundary = (doc, at) => commentsAround(contentBesideBoundary(doc, at, -1), contentBesideBoundary(doc, at, 1));
var withCarriedMarks = (node, carried) => node.mark(addCarriedMarks(node.marks, carried));
var annotatedReplacement = ({
  annotations: { carried, leading, trailing },
  content
}) => {
  const inline = [];
  content.forEach((child) => {
    inline.push(carried.length === 0 ? child : withCarriedMarks(child, carried));
  });
  const fragment = Fragment.fromArray([...leading, ...inline, ...trailing]);
  const leadingSize = anchorsSize(leading);
  return {
    fragment,
    leadingSize,
    contentSize: fragment.size - leadingSize - anchorsSize(trailing)
  };
};
var inheritedReplacementMarks = (doc, from, to) => {
  const $from = doc.resolve(from);
  return (to === from ? $from.marks() : $from.marksAcross(doc.resolve(to))) ?? Mark.none;
};
export {
  NON_INCLUSIVE_MARK_DISPOSITION,
  addCarriedMarks,
  annotatedReplacement,
  commentPoint,
  commentsAcrossBlockBoundary,
  commentsForTrackedInsertion,
  commentsSpanningInsertion,
  createResolvedCommentPointCollector,
  hasReplacedAnnotations,
  inheritedReplacementMarks,
  joinCommentStretches,
  nonInclusiveMarkNames,
  placeTrackedInsertion,
  surveyAcceptedReplacedAnnotations,
  surveyReplacedAnnotations
};
