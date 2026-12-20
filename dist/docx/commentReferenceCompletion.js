// src/docx/commentReferenceCompletion.ts
import { visitCommentMarkers } from "./commentAnchorIndex.js";
var completeCommentReferences = (...stories) => {
  const lastRangeEnds = new Map;
  const referencedIds = new Set;
  for (const blocks of stories) {
    visitCommentMarkers(blocks, (slot) => {
      const { item } = slot;
      if (item.type === "commentReference") {
        referencedIds.add(item.id);
        return;
      }
      if (item.type === "commentRangeEnd" && slot.level === "inline") {
        lastRangeEnds.set(item.id, {
          content: slot.content,
          index: slot.index
        });
      }
    });
  }
  const insertionsByContent = new Map;
  for (const [id, { content, index }] of lastRangeEnds) {
    if (referencedIds.has(id)) {
      continue;
    }
    const pending = insertionsByContent.get(content);
    if (pending) {
      pending.push({ index, id });
      continue;
    }
    insertionsByContent.set(content, [{ index, id }]);
  }
  let added = 0;
  for (const [content, pending] of insertionsByContent) {
    for (const { index, id } of pending.toSorted((first, second) => second.index - first.index || second.id - first.id)) {
      content.splice(index + 1, 0, { type: "commentReference", id });
      added += 1;
    }
  }
  return added;
};
export {
  completeCommentReferences
};
