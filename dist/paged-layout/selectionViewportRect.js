// src/paged-layout/selectionViewportRect.ts
var FOLIO_SELECTION_RECT_ATTRIBUTE = "data-folio-selection-rect";
var FOLIO_CARET_RECT_ATTRIBUTE = "data-folio-caret-rect";
var FOLIO_INPUT_HIDDEN_ATTRIBUTE = "data-folio-input-hidden";
var getFolioSelectionViewportRect = (view) => {
  const scrollContainer = view.dom.closest("[data-folio-scroll]");
  if (!scrollContainer) {
    return null;
  }
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let found = false;
  const highlights = scrollContainer.querySelectorAll(`[${FOLIO_SELECTION_RECT_ATTRIBUTE}]`);
  for (const el of highlights) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    found = true;
    left = Math.min(left, rect.left);
    top = Math.min(top, rect.top);
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }
  if (!found) {
    return null;
  }
  return new DOMRect(left, top, right - left, bottom - top);
};
var getFolioCaretViewportRect = (view) => {
  const scrollContainer = view.dom.closest("[data-folio-scroll]");
  if (!scrollContainer) {
    return null;
  }
  const caret = scrollContainer.querySelector(`[${FOLIO_CARET_RECT_ATTRIBUTE}]`);
  if (!caret || caret.closest(`[${FOLIO_INPUT_HIDDEN_ATTRIBUTE}]`)) {
    return null;
  }
  const rect = caret.getBoundingClientRect();
  if (rect.height <= 0) {
    return null;
  }
  return rect;
};
export {
  FOLIO_CARET_RECT_ATTRIBUTE,
  FOLIO_INPUT_HIDDEN_ATTRIBUTE,
  FOLIO_SELECTION_RECT_ATTRIBUTE,
  getFolioCaretViewportRect,
  getFolioSelectionViewportRect
};
