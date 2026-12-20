// src/canonical/canonicalProjectionBlocks.ts
import {
  visitCommentMarkerItems
} from "../docx/commentAnchorIndex.js";
import { visitBookmarkBoundaries } from "../prosemirror/conversion/toProseDoc.js";
var MAX_INDEX_DEPTH = 8;

class ParagraphIdIndex {
  own;
  base;
  depth;
  constructor(own, base, depth) {
    this.own = own;
    this.base = base;
    this.depth = depth;
  }
  static of(blocks) {
    return new ParagraphIdIndex(slotsOf(blocks, 0), undefined, 0);
  }
  get(id) {
    const own = this.own.get(id);
    if (own !== undefined)
      return own;
    const base = this.base;
    if (base === undefined || base.removed.has(id))
      return;
    const slot = base.index.get(id);
    if (slot === undefined || slot.block < base.start)
      return slot;
    if (slot.block < base.end)
      return;
    return { block: slot.block + base.shift, paragraph: slot.paragraph };
  }
  replaced({
    start,
    end,
    removed,
    window,
    blocks
  }) {
    if (this.depth + 1 >= MAX_INDEX_DEPTH)
      return ParagraphIdIndex.of(blocks);
    return new ParagraphIdIndex(slotsOf(window, start), { index: this, removed, start, end, shift: start + window.length - end }, this.depth + 1);
  }
}
var slotsOf = (blocks, first) => {
  const slots = new Map;
  for (const [index, block] of blocks.entries())
    for (const id of block.sourceIds)
      slots.set(id, { block: first + index, paragraph: -1 });
  for (const [index, block] of blocks.entries())
    for (const [paragraph, { blockId }] of block.paragraphs.entries())
      slots.set(blockId, { block: first + index, paragraph });
  return slots;
};
var sameIdOrder = (left, right) => left.length === right.length && left.every((id, at) => right[at] === id);
var storyFactContributions = (blocks, markersOf) => {
  const contributions = [];
  visitBookmarkBoundaries(blocks, ({ id, type, placement }) => contributions.push(type === "start" ? 0 : 1, placement === "inline" ? 0 : 1, id));
  visitCommentMarkerItems(blocks, {
    markersOf,
    visit(item, position) {
      if (item.type === "commentRangeStart")
        contributions.push(2, item.id);
      if (item.type === "commentReference")
        contributions.push(3, item.id);
      if (item.type === "commentRangeEnd" && position === "positioned")
        contributions.push(4, item.id);
    }
  });
  return contributions;
};
export {
  ParagraphIdIndex,
  sameIdOrder,
  storyFactContributions
};
