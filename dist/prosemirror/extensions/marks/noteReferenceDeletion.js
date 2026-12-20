// src/prosemirror/extensions/marks/noteReferenceDeletion.ts
import { expectFootnoteRefMarkAttrs } from "../../attrs/index.js";
var expandNoteReferenceDeletionRange = (doc, from, to) => {
  let expandedFrom = from;
  let expandedTo = to;
  let intersectsReference = false;
  doc.nodesBetween(from, to, (node, pos) => {
    const reference = node.marks.find((mark) => mark.type.name === "footnoteRef");
    if (!node.isText || !reference) {
      return;
    }
    const { occurrenceId } = expectFootnoteRefMarkAttrs(reference);
    const sameOccurrence = (sibling) => sibling.isText && sibling.marks.some((mark) => mark.type.name === "footnoteRef" && expectFootnoteRefMarkAttrs(mark).occurrenceId === occurrenceId);
    intersectsReference = true;
    const $pos = doc.resolve(pos);
    const parent = $pos.parent;
    const index = $pos.index();
    let referenceFrom = pos;
    let referenceTo = pos + node.nodeSize;
    for (let left = index - 1;left >= 0; left--) {
      const sibling = parent.child(left);
      if (!sameOccurrence(sibling))
        break;
      referenceFrom -= sibling.nodeSize;
    }
    for (let right = index + 1;right < parent.childCount; right++) {
      const sibling = parent.child(right);
      if (!sameOccurrence(sibling))
        break;
      referenceTo += sibling.nodeSize;
    }
    expandedFrom = Math.min(expandedFrom, referenceFrom);
    expandedTo = Math.max(expandedTo, referenceTo);
  });
  return intersectsReference ? { from: expandedFrom, to: expandedTo } : null;
};
var noteReferenceRanges = (doc, from, to) => {
  const ranges = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.marks.some((mark) => mark.type.name === "footnoteRef")) {
      return;
    }
    const whole = expandNoteReferenceDeletionRange(doc, pos, pos + node.nodeSize);
    const last = ranges.at(-1);
    if (whole && (!last || whole.from >= last.to)) {
      ranges.push(whole);
    }
  });
  return ranges;
};
export {
  expandNoteReferenceDeletionRange,
  noteReferenceRanges
};
