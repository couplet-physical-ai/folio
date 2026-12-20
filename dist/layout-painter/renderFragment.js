// src/layout-painter/renderFragment.ts
import { writePaintedRange } from "../utils/paintedPositions.js";
import { applySdtDataAttrs } from "./sdtBoundary.js";
var FRAGMENT_CLASS_NAMES = {
  fragment: "layout-fragment",
  paragraph: "layout-fragment-paragraph",
  table: "layout-fragment-table",
  image: "layout-fragment-image",
  line: "layout-line",
  run: "layout-run"
};
function isParagraphFragment(fragment) {
  return fragment.kind === "paragraph";
}
function isTableFragment(fragment) {
  return fragment.kind === "table";
}
function isImageFragment(fragment) {
  return fragment.kind === "image";
}
function applyBaseFragmentStyles(element) {
  element.style.position = "absolute";
  element.style.overflow = "hidden";
}
function renderParagraphFragmentPlaceholder(fragment, _context, doc) {
  const el = doc.createElement("div");
  el.className = `${FRAGMENT_CLASS_NAMES.fragment} ${FRAGMENT_CLASS_NAMES.paragraph}`;
  applyBaseFragmentStyles(el);
  el.dataset["blockId"] = String(fragment.blockId);
  el.dataset["fromLine"] = String(fragment.fromLine);
  el.dataset["toLine"] = String(fragment.toLine);
  writePaintedRange(el, fragment.pmStart, fragment.pmEnd);
  if (fragment.continuesFromPrev) {
    el.dataset["continuesFromPrev"] = "true";
  }
  if (fragment.continuesOnNext) {
    el.dataset["continuesOnNext"] = "true";
  }
  applySdtDataAttrs(el, fragment.sdtGroups);
  return el;
}
function renderTableFragmentPlaceholder(fragment, _context, doc) {
  const el = doc.createElement("div");
  el.className = `${FRAGMENT_CLASS_NAMES.fragment} ${FRAGMENT_CLASS_NAMES.table}`;
  applyBaseFragmentStyles(el);
  el.dataset["blockId"] = String(fragment.blockId);
  el.dataset["fromRow"] = String(fragment.fromRow);
  el.dataset["toRow"] = String(fragment.toRow);
  writePaintedRange(el, fragment.pmStart, fragment.pmEnd);
  applySdtDataAttrs(el, fragment.sdtGroups);
  return el;
}
function renderImageFragmentPlaceholder(fragment, _context, doc) {
  const el = doc.createElement("div");
  el.className = `${FRAGMENT_CLASS_NAMES.fragment} ${FRAGMENT_CLASS_NAMES.image}`;
  applyBaseFragmentStyles(el);
  el.dataset["blockId"] = String(fragment.blockId);
  writePaintedRange(el, fragment.pmStart, fragment.pmEnd);
  if (fragment.isAnchored) {
    el.dataset["anchored"] = "true";
  }
  if (fragment.zIndex !== undefined) {
    el.style.zIndex = String(fragment.zIndex);
  }
  return el;
}
function renderFragment(fragment, context, options = {}) {
  const doc = options.document ?? document;
  if (isParagraphFragment(fragment)) {
    return renderParagraphFragmentPlaceholder(fragment, context, doc);
  }
  if (isTableFragment(fragment)) {
    return renderTableFragmentPlaceholder(fragment, context, doc);
  }
  if (isImageFragment(fragment)) {
    return renderImageFragmentPlaceholder(fragment, context, doc);
  }
  const el = doc.createElement("div");
  el.className = FRAGMENT_CLASS_NAMES.fragment;
  applyBaseFragmentStyles(el);
  const unknownFragment = fragment;
  if (unknownFragment.blockId !== undefined) {
    el.dataset["blockId"] = unknownFragment.blockId;
  }
  if (unknownFragment.kind) {
    el.dataset["kind"] = unknownFragment.kind;
  }
  return el;
}
export {
  FRAGMENT_CLASS_NAMES,
  renderFragment
};
