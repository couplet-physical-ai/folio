// src/prosemirror/insertionGaps.ts
import {
  blockWithItsTextBoxesBefore,
  endOfParagraphWithItsTextBoxes
} from "./anchoredTextBoxes.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import { paragraphGoes, tableGoes } from "./tableRunIn.js";
var isTable = (node) => node.type.spec["tableRole"] === "table";
var goesWhole = (block) => isTable(block) ? tableGoes(block, { mode: "accept" }) : paragraphGoes(block, "accept");
var carriesCommentRange = (paragraph) => {
  let carries = false;
  paragraph.descendants((node) => {
    if (carries)
      return false;
    if (node.type.name === "commentRangeBoundary" || node.type.name === "rangeAnchor" || node.marks.some((mark) => mark.type.name === "comment")) {
      carries = true;
      return false;
    }
    return true;
  });
  return carries;
};
var insertionGap = (doc, boundary, side) => {
  if (side === "after")
    return boundary;
  const $boundary = doc.resolve(boundary);
  const removed = [];
  let reached = blockWithItsTextBoxesBefore($boundary);
  while (reached !== null && goesWhole(reached.node)) {
    removed.push(reached);
    reached = blockWithItsTextBoxesBefore(doc.resolve(reached.position));
  }
  const reachedMark = reached?.node.type.name === "paragraph" ? expectParagraphAttrs(reached.node).pPrMark?.kind : undefined;
  const joinReaches = reachedMark === "del" || reachedMark === "moveFrom";
  const following = $boundary.nodeAfter;
  const beforeNonParagraph = following !== null && following.type.name !== "paragraph";
  let at = boundary;
  for (const { node, position } of removed) {
    if (!isTable(node) && (joinReaches || beforeNonParagraph && carriesCommentRange(node)))
      return at;
    at = position;
  }
  return at;
};
var insertionGapEnd = (doc, boundary) => {
  let at = boundary;
  for (let block = doc.resolve(at).nodeAfter;block !== null && !block.isInline && goesWhole(block); block = doc.resolve(at).nodeAfter) {
    at = block.type.name === "paragraph" ? endOfParagraphWithItsTextBoxes(doc, at) : at + block.nodeSize;
  }
  return at;
};

class InsertionGapOrder {
  #gaps = new Map;
  landing(tr, gap, orders, container) {
    const first = orders[0];
    const last = orders.at(-1);
    if (first === undefined || last === undefined)
      return;
    const $container = tr.doc.resolve(container);
    let before;
    let after;
    for (const landed of this.#gaps.get(gap) ?? []) {
      const mapping = tr.mapping.slice(landed.steps);
      const from = mapping.map(landed.from, 1);
      const to = mapping.map(landed.to, -1);
      if (to <= from || !tr.doc.resolve(from).sameParent($container))
        continue;
      if (landed.order < first && (!before || landed.order > before.order))
        before = { order: landed.order, at: to };
      if (landed.order > last && (!after || landed.order < after.order))
        after = { order: landed.order, at: from };
    }
    return before?.at ?? after?.at;
  }
  holdsBlockIn(tr, from, to) {
    for (const entries of this.#gaps.values()) {
      for (const landed of entries) {
        const mapping = tr.mapping.slice(landed.steps);
        const start = mapping.map(landed.from, 1);
        if (mapping.map(landed.to, -1) <= start)
          continue;
        if (start >= from && start < to)
          return true;
      }
    }
    return false;
  }
  record(tr, gap, landed, at) {
    const entries = this.#gaps.get(gap) ?? [];
    let from = at;
    for (const { order, size } of landed) {
      entries.push({
        order,
        from,
        to: from + size,
        steps: tr.mapping.maps.length
      });
      from += size;
    }
    this.#gaps.set(gap, entries);
  }
}
export {
  InsertionGapOrder,
  insertionGap,
  insertionGapEnd
};
