// src/prosemirror/trackedRevisionPath.ts
import { panic } from "better-result";
import {
  expectInlineWrapperMarkAttrs,
  expectTrackedChangeMarkAttrs
} from "./attrs/index.js";
import { INLINE_WRAPPER_MARK_NAME } from "./extensions/marks/InlineWrapperExtension.js";
var inlineWrapperStackOf = (node) => {
  const mark = node.marks.find((candidate) => candidate.type.name === INLINE_WRAPPER_MARK_NAME);
  return mark ? expectInlineWrapperMarkAttrs(mark).stack : [];
};
var trackedRevisionLayerOf = (mark, node) => {
  const attrs = expectTrackedChangeMarkAttrs(mark);
  const type = mark.type.name === "insertion" ? "insertion" : "deletion";
  const moveType = type === "insertion" ? "moveTo" : "moveFrom";
  return {
    type: attrs.moveKind === moveType ? moveType : type,
    revisionId: attrs.revisionId,
    author: attrs.author || "Unknown",
    ...attrs.date ? { date: attrs.date } : {},
    ...attrs.utcDate ? { utcDate: attrs.utcDate } : {},
    ...attrs.initials ? { initials: attrs.initials } : {},
    outerWrapperCount: attrs._docxOuterWrapperCount ?? inlineWrapperStackOf(node).length,
    ...attrs._docxResolutionJoins == null ? {} : { resolutionJoins: attrs._docxResolutionJoins }
  };
};
var enclosingInsertionAncestors = ({
  insertionMark,
  ancestors,
  node
}) => {
  if (!insertionMark) {
    return ancestors;
  }
  const layer = trackedRevisionLayerOf(insertionMark, node);
  if (ancestors.some(({ revisionId, type }) => revisionId === layer.revisionId && type === layer.type)) {
    return ancestors;
  }
  return [layer, ...ancestors];
};
var revisionLayerOf = (mark) => {
  const attrs = expectTrackedChangeMarkAttrs(mark);
  let type;
  if (mark.type.name === "insertion") {
    type = attrs.moveKind === "moveTo" ? "moveTo" : "insertion";
  } else {
    type = attrs.moveKind === "moveFrom" ? "moveFrom" : "deletion";
  }
  return {
    type,
    revisionId: attrs.revisionId,
    author: attrs.author,
    ...attrs.date ? { date: attrs.date } : {},
    ...attrs.utcDate ? { utcDate: attrs.utcDate } : {},
    ...attrs.initials ? { initials: attrs.initials } : {},
    outerWrapperCount: attrs._docxOuterWrapperCount ?? 0
  };
};
var trackedRevisionPathOf = (mark) => [
  ...expectTrackedChangeMarkAttrs(mark)._docxRevisionAncestors ?? [],
  revisionLayerOf(mark)
];
var retainedTrackedRevisionMark = (mark, keepLayer) => {
  const remaining = trackedRevisionPathOf(mark).filter(keepLayer);
  const active = remaining.at(-1);
  if (!active)
    return null;
  const name = active.type === "insertion" || active.type === "moveTo" ? "insertion" : "deletion";
  const type = mark.type.schema.marks[name];
  if (!type)
    panic("A nested tracked revision has no editor mark type");
  const attrs = expectTrackedChangeMarkAttrs(mark);
  const commentRangeBoundaries = attrs._docxCommentRangeBoundaries?.map((boundary) => Object.assign({}, boundary, {
    owner: boundary.owner === "revision" && active.revisionId !== attrs.revisionId ? "parent" : boundary.owner
  }));
  return type.create({
    revisionId: active.revisionId,
    author: active.author,
    date: active.date ?? null,
    utcDate: active.utcDate ?? null,
    initials: active.initials ?? null,
    moveKind: active.type === "moveTo" || active.type === "moveFrom" ? active.type : null,
    _historicalFormatting: active.type === "deletion" || active.type === "moveFrom" ? true : null,
    _docxOuterWrapperCount: active.outerWrapperCount,
    _docxRevisionAncestors: remaining.length > 1 ? remaining.slice(0, -1) : null,
    _docxCommentRangeBoundaries: commentRangeBoundaries && commentRangeBoundaries.length > 0 ? commentRangeBoundaries : undefined
  });
};
export {
  enclosingInsertionAncestors,
  inlineWrapperStackOf,
  retainedTrackedRevisionMark,
  trackedRevisionLayerOf,
  trackedRevisionPathOf
};
