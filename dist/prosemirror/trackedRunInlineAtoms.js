// src/prosemirror/trackedRunInlineAtoms.ts
import { panic } from "better-result";
var TRACKED_RUN_INLINE_ATOM_DISPOSITIONS = Object.freeze({
  bookmarkBoundary: "carry",
  commentReference: "carry",
  commentRangeBoundary: "carry",
  field: "field-carrier",
  hardBreak: "carry",
  image: "carry",
  math: "carry",
  moveRangeBoundary: "carry",
  noteMarker: "carry",
  pageBreakRun: "page-break-carrier",
  preservedXml: "carry",
  rangeAnchor: "carry",
  renderedPageBreak: "carry",
  shape: "carry",
  structuredField: "carry",
  symbol: "carry",
  tab: "carry",
  text: "text-carrier",
  textBoxAnchor: "carry"
});
var dispositionsByName = new Map(Object.entries(TRACKED_RUN_INLINE_ATOM_DISPOSITIONS));
var trackedRunInlineAtomDisposition = (node) => {
  if (!node.isInline || !node.isAtom) {
    return null;
  }
  const disposition = dispositionsByName.get(node.type.name);
  if (!disposition) {
    panic(`Inline atom ${JSON.stringify(node.type.name)} has no tracked-run disposition`);
  }
  return disposition;
};
var canCarryTrackedRunMark = (node) => {
  const disposition = trackedRunInlineAtomDisposition(node);
  return disposition === "carry" || disposition === "field-carrier" || disposition === "text-carrier" || disposition === "page-break-carrier";
};
export {
  TRACKED_RUN_INLINE_ATOM_DISPOSITIONS,
  canCarryTrackedRunMark,
  trackedRunInlineAtomDisposition
};
