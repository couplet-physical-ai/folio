// src/docx/commentRangeJoin.ts
import { visitCommentMarkers } from "./commentAnchorIndex.js";
import { InlineContentRemovals } from "./inlineContentRemovals.js";
var joinCommentRangesAcrossParagraphs = (blocks) => {
  const startsById = new Map;
  const endsById = new Map;
  visitCommentMarkers(blocks, (slot) => {
    const { item } = slot;
    if (item.type === "commentReference") {
      return;
    }
    const slotsById = item.type === "commentRangeStart" ? startsById : endsById;
    const slots = slotsById.get(item.id);
    if (slots) {
      slots.push(slot);
      return;
    }
    slotsById.set(item.id, [slot]);
  });
  const removals = new InlineContentRemovals;
  const blockRemovals = new Map;
  const remove = (slot) => {
    if (slot.level === "positioned")
      return;
    if (slot.level === "inline") {
      removals.mark(slot);
      return;
    }
    const indexes = blockRemovals.get(slot.content) ?? [];
    indexes.push(slot.index);
    blockRemovals.set(slot.content, indexes);
  };
  for (const slots of startsById.values()) {
    for (const slot of slots.slice(1)) {
      remove(slot);
    }
  }
  for (const slots of endsById.values()) {
    for (const slot of slots.slice(0, -1)) {
      remove(slot);
    }
  }
  let dropped = removals.apply();
  for (const [content, indexes] of blockRemovals) {
    for (const index of indexes.toSorted((first, second) => second - first)) {
      content.splice(index, 1);
      dropped += 1;
    }
  }
  return dropped;
};
export {
  joinCommentRangesAcrossParagraphs
};
