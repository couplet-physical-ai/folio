// src/prosemirror/commentReferenceIntegrity.ts
import { panic } from "better-result";
import { Mark } from "prosemirror-model";
import { Transform } from "prosemirror-transform";
import {
  isCommentRangeBoundaryNode,
  readCommentRangeBoundaryAttrs
} from "./commentRangeBoundaryAttrs.js";
import { isCommentRangeInertAtom } from "./commentRangeInlineAtoms.js";
import { readCommentReferenceAttrs } from "./commentReferenceAttrs.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
var COMMENT_REFERENCE_NODE_NAME = "commentReference";
var surveyCommentReferences = (doc) => {
  const references = [];
  const markEnds = new Map;
  const unanchoredMarks = [];
  const referenceMarks = [];
  const markSpans = new Map;
  doc.descendants((node, position) => {
    if (node.type.name === COMMENT_REFERENCE_NODE_NAME) {
      const attrs = readCommentReferenceAttrs(node);
      references.push(attrs.ok ? {
        status: "valid",
        commentId: attrs.value.commentId,
        position,
        size: node.nodeSize
      } : { status: "malformed", position, size: node.nodeSize });
      if (attrs.ok) {
        for (const mark of node.marks) {
          const commentId = mark.attrs["commentId"];
          if (mark.type.name === "comment" && typeof commentId === "number") {
            referenceMarks.push({
              position,
              size: node.nodeSize,
              mark,
              commentId,
              referenceId: attrs.value.commentId
            });
          }
        }
      }
      return false;
    }
    const inert = isCommentRangeInertAtom(node);
    if (inert) {
      for (const mark of node.marks) {
        if (mark.type.name === "comment")
          unanchoredMarks.push({ position, size: node.nodeSize, mark });
      }
    }
    if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
      const attrs = readRangeAnchorAttrs(node);
      if (attrs.ok)
        for (const marker of attrs.value.markers) {
          if (marker.type !== "commentRangeStart")
            continue;
          markEnds.set(marker.id, Math.max(markEnds.get(marker.id) ?? 0, position + node.nodeSize));
        }
      return false;
    }
    if (isCommentRangeBoundaryNode(node)) {
      const attrs = readCommentRangeBoundaryAttrs(node);
      if (attrs.ok) {
        const { id } = attrs.value.marker;
        markEnds.set(id, Math.max(markEnds.get(id) ?? 0, position + node.nodeSize));
      }
      return false;
    }
    if (inert)
      return false;
    if (!node.isInline) {
      return true;
    }
    for (const mark of node.marks) {
      if (mark.type.name !== "comment" || mark.attrs["point"] === true) {
        continue;
      }
      const commentId = mark.attrs["commentId"];
      if (typeof commentId !== "number") {
        continue;
      }
      markEnds.set(commentId, Math.max(markEnds.get(commentId) ?? 0, position + node.nodeSize));
      const span = markSpans.get(commentId);
      if (span === undefined)
        markSpans.set(commentId, {
          mark,
          from: position,
          to: position + node.nodeSize
        });
      else
        span.to = Math.max(span.to, position + node.nodeSize);
    }
    return true;
  });
  return {
    references,
    unanchoredMarks,
    referenceMarks,
    markSpans,
    markExtents: [...markEnds].map(([commentId, end]) => ({ commentId, end }))
  };
};
var planCommentReferenceRepairs = ({
  references,
  markExtents,
  pointIds
}) => {
  const markedIds = new Set(markExtents.map(({ commentId }) => commentId));
  const deletions = [];
  const keptIds = new Set;
  for (const reference of references) {
    if (reference.status === "malformed") {
      deletions.push({
        type: "delete",
        position: reference.position,
        size: reference.size
      });
      continue;
    }
    if (!markedIds.has(reference.commentId) && !(pointIds?.has(reference.commentId) && !keptIds.has(reference.commentId))) {
      deletions.push({
        type: "delete",
        position: reference.position,
        size: reference.size
      });
      continue;
    }
    if (keptIds.has(reference.commentId)) {
      deletions.push({
        type: "delete",
        position: reference.position,
        size: reference.size
      });
      continue;
    }
    keptIds.add(reference.commentId);
  }
  const insertions = [];
  for (const { commentId, end } of markExtents) {
    if (keptIds.has(commentId)) {
      continue;
    }
    insertions.push({ type: "insert", position: end, commentId });
  }
  return [
    ...deletions.toSorted((first, second) => second.position - first.position),
    ...insertions.toSorted((first, second) => second.position - first.position)
  ];
};
var pointCommentIds = ({
  references,
  markExtents
}) => {
  const marked = new Set(markExtents.map(({ commentId }) => commentId));
  const ids = new Set;
  for (const reference of references) {
    if (reference.status === "valid" && !marked.has(reference.commentId)) {
      ids.add(reference.commentId);
    }
  }
  return ids;
};
var spansAcross = (span, from, to) => span !== undefined && span.from < from && span.to > to;
var missingEnclosingMarks = ({
  references,
  referenceMarks,
  markSpans
}) => {
  if (markSpans.size === 0 || references.length === 0)
    return [];
  const carried = new Set(referenceMarks.map(({ position, commentId }) => `${String(position)}:${String(commentId)}`));
  const spans = [...markSpans].toSorted(([, first], [, second]) => first.from - second.from);
  const missing = [];
  let next = 0;
  let open = [];
  for (const reference of references) {
    if (reference.status !== "valid")
      continue;
    const from = reference.position;
    const to = from + reference.size;
    for (;next < spans.length; next += 1) {
      const span = spans[next];
      if (span === undefined || span[1].from >= from)
        break;
      open.push(span);
    }
    open = open.filter(([, span]) => span.to > from);
    for (const [commentId, span] of open) {
      if (commentId === reference.commentId || !spansAcross(span, from, to))
        continue;
      if (carried.has(`${String(from)}:${String(commentId)}`))
        continue;
      missing.push({ position: from, size: reference.size, mark: span.mark });
    }
  }
  return missing;
};
var enclosingMarksAt = (markSpans, position, commentId) => {
  const marks = [];
  for (const [id, span] of markSpans) {
    if (id !== commentId && spansAcross(span, position, position))
      marks.push(span.mark);
  }
  return marks;
};
var resolveCommentReferences = (doc, previous) => {
  const survey = surveyCommentReferences(doc);
  const orphans = pointCommentIds(survey);
  const prior = previous && (orphans.size > 0 || survey.referenceMarks.length > 0) ? surveyCommentReferences(previous) : undefined;
  if (survey.referenceMarks.length > 0) {
    const oldReferenceMarks = new Map;
    for (const { referenceId, mark } of prior?.referenceMarks ?? []) {
      const marks = oldReferenceMarks.get(referenceId);
      if (marks === undefined)
        oldReferenceMarks.set(referenceId, [mark]);
      else
        marks.push(mark);
    }
    const covered = new Set(survey.markExtents.map(({ commentId }) => commentId));
    for (const occurrence of survey.referenceMarks) {
      if (!covered.has(occurrence.commentId) || !occurrence.mark.isInSet(oldReferenceMarks.get(occurrence.referenceId) ?? []) && !spansAcross(survey.markSpans.get(occurrence.commentId), occurrence.position, occurrence.position + occurrence.size)) {
        survey.unanchoredMarks.push(occurrence);
      }
    }
  }
  const repairs = planCommentReferenceRepairs({
    ...survey,
    ...prior !== undefined && orphans.size > 0 ? { pointIds: pointCommentIds(prior) } : {}
  });
  const enclosing = missingEnclosingMarks(survey);
  if (repairs.length === 0 && survey.unanchoredMarks.length === 0 && enclosing.length === 0)
    return null;
  const transform = new Transform(doc);
  for (const { position, size, mark } of survey.unanchoredMarks)
    transform.removeMark(position, position + size, mark);
  for (const { position, size, mark } of enclosing)
    transform.addMark(position, position + size, mark);
  const referenceType = doc.type.schema.nodes[COMMENT_REFERENCE_NODE_NAME];
  for (const repair of repairs) {
    if (repair.type === "delete") {
      transform.delete(repair.position, repair.position + repair.size);
      continue;
    }
    if (!referenceType)
      return panic("Comment reference repairs require a commentReference node.");
    transform.insert(transform.mapping.map(repair.position), referenceType.create({ commentId: repair.commentId }, null, Mark.setFrom(enclosingMarksAt(survey.markSpans, repair.position, repair.commentId))));
  }
  return {
    doc: transform.doc,
    steps: transform.steps,
    positionMaps: transform.mapping.maps
  };
};
export {
  COMMENT_REFERENCE_NODE_NAME,
  planCommentReferenceRepairs,
  resolveCommentReferences
};
