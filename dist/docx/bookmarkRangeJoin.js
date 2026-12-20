// src/docx/bookmarkRangeJoin.ts
import { InlineContentRemovals } from "./inlineContentRemovals.js";
import { visitInlineContentSlots } from "./paragraphTraversal.js";
var visitBookmarkMarkers = (blocks, visit) => {
  for (const block of blocks) {
    switch (block.type) {
      case "paragraph":
        visitInlineContentSlots(block, ({ content, index, item }) => {
          if (item.type === "bookmarkStart")
            visit({ content, index }, "start", item.id);
          else if (item.type === "bookmarkEnd")
            visit({ content, index }, "end", item.id);
        });
        break;
      case "table":
        for (const row of block.rows)
          for (const cell of row.cells)
            visitBookmarkMarkers(cell.content, visit);
        break;
      case "blockSdt":
      case "blockCustomXml":
        visitBookmarkMarkers(block.content, visit);
        break;
      default:
        break;
    }
  }
};
var joinBookmarkRangesAcrossParagraphs = (blocks) => {
  const starts = new Map;
  const ends = new Map;
  visitBookmarkMarkers(blocks, (slot, type, id) => {
    const byId = type === "start" ? starts : ends;
    const slots = byId.get(id);
    if (slots)
      slots.push(slot);
    else
      byId.set(id, [slot]);
  });
  const removals = new InlineContentRemovals;
  for (const slots of starts.values())
    for (const slot of slots.slice(1))
      removals.mark(slot);
  for (const slots of ends.values())
    for (const slot of slots.slice(0, -1))
      removals.mark(slot);
  return removals.apply();
};
export {
  joinBookmarkRangesAcrossParagraphs
};
