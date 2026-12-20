// src/layout-bridge/dom/imeCaretAnchor.ts
import { scrollClipBoxToOrigin } from "../../paged-layout/editorScrollRoot.js";
var HIDDEN_EDITOR_WRAPPER_CLASS = "paged-editor__hidden-pm-wrapper";
var isScrollingWrapper = (value) => typeof value === "object" && value !== null && "scrollLeft" in value && "scrollTop" in value && "addEventListener" in value;
var toOrigin = (wrapper) => scrollClipBoxToOrigin(wrapper);
var heldWrappers = new WeakSet;
var holdWrapperAtOrigin = (hiddenHost) => {
  const wrapper = hiddenHost.parentElement?.closest(`.${HIDDEN_EDITOR_WRAPPER_CLASS}`);
  if (!isScrollingWrapper(wrapper))
    return;
  toOrigin(wrapper);
  if (heldWrappers.has(wrapper))
    return;
  heldWrappers.add(wrapper);
  wrapper.addEventListener("scroll", () => toOrigin(wrapper), {
    passive: true
  });
};
var ANCHOR_TRANSLATION = /^translate3d\((-?\d+(?:\.\d+)?)px, (-?\d+(?:\.\d+)?)px, 0(?:px)?\)$/u;
var hostOffset = (hiddenHost) => {
  const transform = hiddenHost.style.transform;
  if (transform === "")
    return { dx: 0, dy: 0 };
  const match = ANCHOR_TRANSLATION.exec(transform);
  if (!match)
    return null;
  return { dx: Number(match[1]), dy: Number(match[2]) };
};
var placeHost = (hiddenHost, dx, dy) => {
  const current = hostOffset(hiddenHost);
  if (current && current.dx === dx && current.dy === dy)
    return;
  hiddenHost.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
};
var resetHostTransform = (hiddenHost) => {
  if (hiddenHost) {
    placeHost(hiddenHost, 0, 0);
  }
};
var getNativeSelectionCaret = (editorView) => {
  const editorDom = editorView.dom;
  const selection = editorDom?.ownerDocument.getSelection();
  if (!editorDom || !selection || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!editorDom.contains(range.startContainer)) {
    return null;
  }
  const rect = range.getBoundingClientRect();
  if (range.getClientRects().length === 0 || rect.left === 0 && rect.top === 0 && rect.width === 0 && rect.height === 0) {
    return null;
  }
  return { left: rect.left, top: rect.top };
};
var syncImeCaretAnchor = ({
  hiddenHost,
  editorView,
  visibleCaret
}) => {
  if (!hiddenHost) {
    return false;
  }
  holdWrapperAtOrigin(hiddenHost);
  if (!editorView) {
    resetHostTransform(hiddenHost);
    return false;
  }
  if (editorView.composing) {
    return false;
  }
  if (!visibleCaret || !editorView.hasFocus() || !editorView.state.selection.empty) {
    resetHostTransform(hiddenHost);
    return false;
  }
  const previousTransform = hiddenHost.style.transform;
  let offset = hostOffset(hiddenHost);
  if (!offset) {
    hiddenHost.style.transform = "";
    offset = { dx: 0, dy: 0 };
  }
  let hiddenCaret;
  try {
    hiddenCaret = getNativeSelectionCaret(editorView) ?? editorView.coordsAtPos(editorView.state.selection.head);
  } catch {
    if (hiddenHost.style.transform !== previousTransform)
      hiddenHost.style.transform = previousTransform;
    return false;
  }
  if (!Number.isFinite(hiddenCaret.left) || !Number.isFinite(hiddenCaret.top) || !Number.isFinite(visibleCaret.left) || !Number.isFinite(visibleCaret.top)) {
    resetHostTransform(hiddenHost);
    return false;
  }
  const dx = Math.round(visibleCaret.left - (hiddenCaret.left - offset.dx));
  const dy = Math.round(visibleCaret.top - (hiddenCaret.top - offset.dy));
  placeHost(hiddenHost, dx, dy);
  return true;
};
var resetImeCaretAnchor = (hiddenHost) => {
  resetHostTransform(hiddenHost);
};
export {
  HIDDEN_EDITOR_WRAPPER_CLASS,
  resetImeCaretAnchor,
  syncImeCaretAnchor
};
