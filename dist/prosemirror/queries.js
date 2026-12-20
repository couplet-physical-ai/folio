// src/prosemirror/queries.ts
import { extractTrackedChanges } from "./utils/extractTrackedChanges.js";
function clampRangeToDoc(doc, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from)
    return null;
  const max = doc.content.size;
  if (from > max)
    return null;
  return { from, to: Math.min(to, max) };
}
function findCommentRange(view, commentId) {
  if (!view)
    return null;
  const commentType = view.state.schema.marks["comment"];
  if (!commentType)
    return null;
  let from = Infinity;
  let to = -Infinity;
  view.state.doc.descendants((node, pos) => {
    if (!node.isInline)
      return;
    for (const mark of node.marks) {
      if (mark.type === commentType && mark.attrs["commentId"] === commentId) {
        from = Math.min(from, pos);
        to = Math.max(to, pos + node.nodeSize);
      }
    }
  });
  if (to < 0)
    return null;
  return { from, to };
}
function findChangeRange(view, revisionId) {
  if (!view)
    return null;
  const { entries } = extractTrackedChanges(view.state);
  const entry = entries.find((e) => e.revisionId === revisionId || e.insertionRevisionId === revisionId || e.coalescedRevisionIds?.includes(revisionId));
  if (!entry)
    return null;
  return { from: entry.from, to: entry.to };
}
export {
  clampRangeToDoc,
  findChangeRange,
  findCommentRange
};
