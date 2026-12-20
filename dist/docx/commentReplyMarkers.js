// src/docx/commentReplyMarkers.ts
var surfacesFromDocument = (doc) => ({
  body: doc.package.document.content,
  comments: doc.package.document.comments ?? [],
  ...doc.package.headers !== undefined ? { headers: doc.package.headers } : {},
  ...doc.package.footers !== undefined ? { footers: doc.package.footers } : {},
  ...doc.package.footnotes !== undefined ? { footnotes: doc.package.footnotes } : {},
  ...doc.package.endnotes !== undefined ? { endnotes: doc.package.endnotes } : {}
});
var surfaceBlockGroups = (surfaces) => {
  const groups = [surfaces.body ?? []];
  for (const header of surfaces.headers?.values() ?? []) {
    groups.push(header.content ?? []);
  }
  for (const footer of surfaces.footers?.values() ?? []) {
    groups.push(footer.content ?? []);
  }
  for (const footnote of surfaces.footnotes ?? []) {
    groups.push(footnote.content ?? []);
  }
  for (const endnote of surfaces.endnotes ?? []) {
    groups.push(endnote.content ?? []);
  }
  return groups;
};
var eachParagraph = (blocks, visit) => {
  for (const block of blocks ?? []) {
    if (block.type === "paragraph") {
      visit(block);
      continue;
    }
    if (block.type === "table") {
      for (const row of block.rows ?? []) {
        for (const cell of row.cells ?? []) {
          eachParagraph(cell.content ?? [], visit);
        }
      }
      continue;
    }
    if (block.type !== "blockSdt" && block.type !== "blockCustomXml") {
      continue;
    }
    eachParagraph(block.content ?? [], visit);
  }
};
var scanAnchoredIds = (surfaces) => {
  const anchoredIds = new Set;
  for (const group of surfaceBlockGroups(surfaces)) {
    eachParagraph(group, (paragraph) => {
      for (const item of paragraph.content ?? []) {
        if (item.type === "commentRangeStart" || item.type === "commentReference") {
          anchoredIds.add(item.id);
        }
      }
    });
  }
  return anchoredIds;
};
var commentParentedReplies = (comments) => {
  const commentIds = new Set(comments.map((comment) => comment.id));
  return comments.filter((comment) => comment.parentId !== undefined && commentIds.has(comment.parentId));
};
var orderCoLocatedRanges = (content) => {
  for (let start = 0;start < content.length; ) {
    const type = content[start]?.type;
    if (type !== "commentRangeStart" && type !== "commentRangeEnd") {
      start += 1;
      continue;
    }
    let end = start + 1;
    while (content[end]?.type === type)
      end += 1;
    const ordered = content.slice(start, end).toSorted((left, right) => {
      if ((left.type === "commentRangeStart" || left.type === "commentRangeEnd") && (right.type === "commentRangeStart" || right.type === "commentRangeEnd")) {
        return left.id - right.id;
      }
      return 0;
    });
    content.splice(start, end - start, ...ordered);
    start = end;
  }
};
var injectIntoParagraph = (paragraph, replyIdsByParent) => {
  const content = paragraph.content ?? [];
  const touchesReplyParent = content.some((item) => (item.type === "commentRangeStart" || item.type === "commentRangeEnd" || item.type === "commentReference") && replyIdsByParent.has(item.id));
  if (!touchesReplyParent) {
    return 0;
  }
  const next = [];
  let injected = 0;
  for (const item of content) {
    next.push(item);
    if (item.type === "commentRangeStart") {
      for (const replyId of replyIdsByParent.get(item.id) ?? []) {
        next.push({ type: "commentRangeStart", id: replyId });
        injected += 1;
      }
    } else if (item.type === "commentRangeEnd") {
      for (const replyId of replyIdsByParent.get(item.id) ?? []) {
        next.push({ type: "commentRangeEnd", id: replyId });
      }
    } else if (item.type === "commentReference") {
      for (const replyId of replyIdsByParent.get(item.id) ?? []) {
        next.push({ type: "commentReference", id: replyId });
        injected += 1;
      }
    }
  }
  orderCoLocatedRanges(next);
  paragraph.content = next;
  return injected;
};
var synthesizeReplyRangeMarkers = (surfaces) => {
  const replies = commentParentedReplies(surfaces.comments);
  if (replies.length === 0) {
    return 0;
  }
  const anchoredIds = scanAnchoredIds(surfaces);
  const replyIdsByParent = new Map;
  for (const reply of replies) {
    if (anchoredIds.has(reply.id) || reply.parentId === undefined) {
      continue;
    }
    const siblings = replyIdsByParent.get(reply.parentId) ?? [];
    siblings.push(reply.id);
    replyIdsByParent.set(reply.parentId, siblings);
  }
  if (replyIdsByParent.size === 0) {
    return 0;
  }
  let injected = 0;
  const visit = (paragraph) => {
    injected += injectIntoParagraph(paragraph, replyIdsByParent);
  };
  for (const group of surfaceBlockGroups(surfaces)) {
    eachParagraph(group, visit);
  }
  return injected;
};
var applyReplyThreadMarkers = (doc) => synthesizeReplyRangeMarkers(surfacesFromDocument(doc));
var hasUnsynthesizedReplyRanges = (doc) => {
  const surfaces = surfacesFromDocument(doc);
  const replies = commentParentedReplies(surfaces.comments);
  if (replies.length === 0) {
    return false;
  }
  const anchoredIds = scanAnchoredIds(surfaces);
  return replies.some((reply) => !anchoredIds.has(reply.id));
};
export {
  applyReplyThreadMarkers,
  hasUnsynthesizedReplyRanges
};
