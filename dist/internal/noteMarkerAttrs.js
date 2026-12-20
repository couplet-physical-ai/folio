// src/internal/noteMarkerAttrs.ts
import {
  attrsRecord,
  attrsResult,
  expectCachedNodeAttrs,
  expectNodeType
} from "./prosemirrorAttrBoundary.js";
var noteMarkerAttrsCache = new WeakMap;
var readNoteMarkerAttrs = (node) => {
  const attrs = attrsRecord(node.attrs);
  const issues = [];
  expectNodeType(node, "noteMarker", issues);
  if (attrs["kind"] !== "footnote" && attrs["kind"] !== "endnote") {
    issues.push({
      path: "noteMarker.attrs.kind",
      message: "Expected footnote or endnote."
    });
  }
  return attrsResult(attrs, issues);
};
var expectNoteMarkerAttrs = (node) => expectCachedNodeAttrs(node, noteMarkerAttrsCache, readNoteMarkerAttrs, "noteMarker attrs");
export {
  expectNoteMarkerAttrs,
  readNoteMarkerAttrs
};
