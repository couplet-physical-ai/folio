// src/ai-edits/retired-comment-receipts.ts
import { isAnnotationMarkerNode } from "../prosemirror/annotationMarkers.js";
import { isZeroWidthAnchor } from "../prosemirror/zeroWidthAnchors.js";
import {
  commentAnchorIdsForNode,
  isCommentAnchorCarrier
} from "./comment-lifecycle.js";
import { comparisonApplying } from "./note-references.js";
var deletionOperations = new Set([
  "deleteBlock",
  "deleteNote",
  "deleteTable",
  "deleteTableRow",
  "deleteTableColumn",
  "replaceBlock",
  "replaceInBlock",
  "replaceRange",
  "splitBlock"
]);
var objectAttr = (value, key) => typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;
var deletedCell = (node) => {
  const marker = node.attrs["cellMarker"];
  return objectAttr(marker, "kind") === "del" ? objectAttr(marker, "info") : undefined;
};
var deletedParagraphMark = (node) => {
  const marker = node.attrs["pPrMark"];
  return objectAttr(marker, "kind") === "del" ? objectAttr(marker, "info") : undefined;
};
var coversText = (node) => node.isInline && !isZeroWidthAnchor(node) && !isAnnotationMarkerNode(node);
var candidatesOf = (coverage) => [...coverage].flatMap(([commentId, owner]) => owner === null ? [] : [{ commentId, owner }]);
var addRetiredCommentReceipts = ({
  before,
  after,
  applied,
  operations,
  sourceRanges,
  acceptedCommentIds
}) => {
  if (comparisonApplying() || before.doc === after)
    return;
  const deletions = new Set(operations.filter(({ type }) => deletionOperations.has(type)).map(({ id }) => id));
  const byRevision = new Map;
  const sourceRangeOwners = [];
  for (const { id, revisionIds = [] } of applied) {
    if (!deletions.has(id))
      continue;
    if (sourceRanges?.has(id) === true)
      sourceRangeOwners.push(id);
    for (const revisionId of revisionIds)
      byRevision.set(revisionId, id);
  }
  if (byRevision.size === 0 && sourceRangeOwners.length === 0)
    return;
  const from = before.doc.content.findDiffStart(after.content);
  if (from === null)
    return;
  const changedEnd = before.doc.content.findDiffEnd(after.content);
  if (changedEnd === null)
    return;
  let touchedAnchor = false;
  after.nodesBetween(from, Math.max(from, changedEnd.b), (node) => {
    touchedAnchor ||= node.type.name === "commentReference" || node.marks.some(({ type }) => type.name === "comment");
    return !touchedAnchor;
  });
  if (!touchedAnchor)
    return;
  const coverage = new Map;
  const points = new Map;
  const ranged = new Set;
  const recordCoverage = (anchors, commentId, deletion) => {
    const previous = anchors.get(commentId);
    if (previous === null)
      return;
    if (deletion === undefined) {
      anchors.set(commentId, null);
      return;
    }
    const { owner } = deletion;
    if (owner === undefined)
      return;
    anchors.set(commentId, previous === undefined || previous === owner ? owner : null);
  };
  const deletionOf = (revisionId) => ({
    owner: typeof revisionId === "number" ? byRevision.get(revisionId) : undefined
  });
  const visit = (node, ancestorDeletion, pointDeletion) => {
    const revision = node.type.name === "tableRow" ? node.attrs["trDel"] : deletedCell(node);
    const structure = ancestorDeletion ?? (revision == null ? undefined : deletionOf(objectAttr(revision, "revisionId")));
    const paragraphMark = deletedParagraphMark(node);
    const point = structure ?? pointDeletion ?? (paragraphMark === undefined ? undefined : deletionOf(objectAttr(paragraphMark, "id")));
    if (node.type.name === "commentReference") {
      for (const commentId of commentAnchorIdsForNode(node))
        recordCoverage(points, commentId, point);
    } else if (coversText(node)) {
      const mark = node.marks.find(({ type }) => type.name === "deletion");
      const deletion = structure ?? (mark === undefined ? undefined : deletionOf(mark.attrs["revisionId"]));
      for (const comment of node.marks) {
        if (comment.type.name !== "comment")
          continue;
        const id = comment.attrs["commentId"];
        if (typeof id !== "number")
          continue;
        ranged.add(id);
        recordCoverage(coverage, id, deletion);
      }
    }
    node.forEach((child) => visit(child, structure, point));
  };
  visit(after, undefined, undefined);
  const candidates = candidatesOf(coverage);
  const foldedComments = new Set([...ranged].filter((commentId) => !coverage.has(commentId)));
  for (const commentId of foldedComments)
    for (const owner of sourceRangeOwners)
      candidates.push({ commentId, owner });
  const possiblePoints = candidatesOf(points).filter(({ commentId }) => !coverage.has(commentId));
  if (possiblePoints.length > 0) {
    const rangedBefore = new Set;
    before.doc.descendants((node) => {
      if (isCommentAnchorCarrier(node)) {
        if (node.type.name !== "commentReference")
          for (const id of commentAnchorIdsForNode(node))
            rangedBefore.add(id);
      } else if (node.isInline && !isAnnotationMarkerNode(node))
        for (const mark of node.marks) {
          const id = mark.attrs["commentId"];
          if (mark.type.name === "comment" && typeof id === "number")
            rangedBefore.add(id);
        }
      return true;
    });
    for (const candidate of possiblePoints)
      if (!rangedBefore.has(candidate.commentId))
        candidates.push(candidate);
  }
  if (candidates.length === 0)
    return;
  const originalCoverage = new Map;
  if (sourceRanges !== undefined && candidates.some(({ owner }) => sourceRanges.has(owner))) {
    const inspected = new Set(candidates.map(({ commentId }) => commentId));
    before.doc.descendants((node, position) => {
      if (!coversText(node) || node.marks.some(({ type }) => type.name === "deletion"))
        return true;
      for (const id of commentAnchorIdsForNode(node)) {
        if (!inspected.has(id))
          continue;
        const span = { from: position, to: position + node.nodeSize };
        const earlier = originalCoverage.get(id);
        if (earlier === undefined)
          originalCoverage.set(id, [span]);
        else
          earlier.push(span);
      }
      return true;
    });
  }
  const ownsOriginalCoverage = (commentId, owner) => {
    const ranges = sourceRanges?.get(owner);
    if (ranges === undefined)
      return true;
    const originalSpans = originalCoverage.get(commentId);
    if (originalSpans === undefined)
      return false;
    let rangeIndex = 0;
    for (const { from: start, to: end } of originalSpans) {
      let range = ranges.at(rangeIndex);
      while (range !== undefined && range.to <= start)
        range = ranges.at(++rangeIndex);
      if (range === undefined || range.from > start || range.to < end)
        return false;
    }
    return true;
  };
  const covering = candidates.filter(({ commentId, owner }) => ownsOriginalCoverage(commentId, owner));
  const owned = covering.filter(({ commentId }) => !foldedComments.has(commentId) || covering.filter((candidate) => candidate.commentId === commentId).length === 1);
  if (owned.length === 0)
    return;
  const originallyAccepted = acceptedCommentIds("before");
  const finallyAccepted = acceptedCommentIds("after");
  if (originallyAccepted === null || finallyAccepted === null)
    return;
  const byOperation = new Map;
  for (const { commentId, owner } of owned) {
    if (!originallyAccepted.has(commentId) || finallyAccepted.has(commentId))
      continue;
    const ids = byOperation.get(owner);
    if (ids === undefined)
      byOperation.set(owner, [commentId]);
    else
      ids.push(commentId);
  }
  for (const entry of applied) {
    const ids = byOperation.get(entry.id);
    if (ids !== undefined)
      entry.retiredCommentIds = [
        ...new Set([...entry.retiredCommentIds ?? [], ...ids])
      ].sort((a, b) => a - b);
  }
};
export {
  addRetiredCommentReceipts
};
