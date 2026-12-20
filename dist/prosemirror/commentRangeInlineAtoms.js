// src/prosemirror/commentRangeInlineAtoms.ts
import { panic } from "better-result";
var COMMENT_RANGE_INLINE_ATOM_PARTICIPATION = Object.freeze({
  bookmarkBoundary: "extends",
  commentReference: "inert",
  commentRangeBoundary: "inert",
  field: "extends",
  hardBreak: "extends",
  image: "extends",
  math: "extends",
  moveRangeBoundary: "extends",
  noteMarker: "extends",
  pageBreakRun: "extends",
  preservedXml: "extends",
  rangeAnchor: "inert",
  renderedPageBreak: "inert",
  shape: "extends",
  structuredField: "extends",
  symbol: "extends",
  tab: "extends",
  text: "extends",
  textBoxAnchor: "extends"
});
var participationByName = new Map(Object.entries(COMMENT_RANGE_INLINE_ATOM_PARTICIPATION));
var isCommentRangeInertAtom = (node) => {
  if (!node.isInline || !node.isAtom) {
    return false;
  }
  const participation = participationByName.get(node.type.name);
  if (!participation) {
    panic(`Inline atom ${JSON.stringify(node.type.name)} has no comment-range participation`);
  }
  return participation === "inert";
};
export {
  COMMENT_RANGE_INLINE_ATOM_PARTICIPATION,
  isCommentRangeInertAtom
};
