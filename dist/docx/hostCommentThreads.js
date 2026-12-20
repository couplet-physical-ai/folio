// src/docx/hostCommentThreads.ts
import { setDocumentBodyComments } from "./canonicalModel.js";
import { visitCommentMarkers } from "./commentAnchorIndex.js";
function getCommentParentId(comment) {
  const runtimeComment = comment;
  return runtimeComment.parentId;
}
function pruneOrphanedComments(comments, _referencedIds) {
  const keptIds = new Set;
  for (const comment of comments) {
    const parentId = getCommentParentId(comment);
    if (parentId === null || parentId === undefined) {
      keptIds.add(comment.id);
    }
  }
  let addedThisPass = true;
  while (addedThisPass) {
    addedThisPass = false;
    for (const comment of comments) {
      if (keptIds.has(comment.id)) {
        continue;
      }
      const parentId = getCommentParentId(comment);
      if (parentId !== null && parentId !== undefined && keptIds.has(parentId)) {
        keptIds.add(comment.id);
        addedThisPass = true;
      }
    }
  }
  return comments.filter((comment) => keptIds.has(comment.id));
}
var commentIdsAnchoredIn = (document) => {
  const ids = new Set;
  const visit = (blocks) => visitCommentMarkers(blocks, ({ item }) => {
    ids.add(item.id);
  });
  const { package: pkg } = document;
  visit(pkg.document.content);
  for (const story of [
    ...pkg.headers?.values() ?? [],
    ...pkg.footers?.values() ?? [],
    ...pkg.footnotes ?? [],
    ...pkg.endnotes ?? []
  ])
    visit(story.content);
  return ids;
};
function withHostCommentThreads(document, comments, { anchoredInEditor }) {
  const body = { ...document.package.document };
  const kept = (() => {
    if (anchoredInEditor === null || anchoredInEditor.size === 0)
      return comments;
    const saved = commentIdsAnchoredIn(document);
    const heldBack = new Set(comments.filter(({ id }) => anchoredInEditor.has(id) && !saved.has(id)).map(({ id }) => id));
    return heldBack.size === 0 ? comments : comments.filter(({ id }) => !heldBack.has(id));
  })();
  setDocumentBodyComments(body, pruneOrphanedComments(kept));
  return { ...document, package: { ...document.package, document: body } };
}
export {
  getCommentParentId,
  pruneOrphanedComments,
  withHostCommentThreads
};
