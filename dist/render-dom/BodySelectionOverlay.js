// src/render-dom/BodySelectionOverlay.ts
import { NodeSelection } from "prosemirror-state";
import { applyCellSelectionHighlight } from "../layout-bridge/cellSelectionHighlight.js";
import {
  getCaretPositionFromDom,
  getSelectionRectsFromDom
} from "../layout-bridge/dom/clickToPositionDom.js";
import { findBodyPmAnchor } from "../layout-bridge/dom/findBodyPmSpans.js";
import { findImageElement } from "../layout-painter/imageLayout.js";
import {
  projectMarkupView,
  visibleCaretPosition
} from "../prosemirror/markupViewProjection.js";
var CARET_CLASS = "folio-body-selection-caret";
var RANGE_CLASS = "folio-body-selection-rect";
var OWNED_OVERLAY_SELECTOR = `.${CARET_CLASS}, .${RANGE_CLASS}`;
var setOverlayBox = (element, rect, pagesContainer, zoom) => {
  const divisor = zoom > 0 ? zoom : 1;
  element.style.left = `${rect.x / divisor + pagesContainer.scrollLeft}px`;
  element.style.top = `${rect.y / divisor + pagesContainer.scrollTop}px`;
  element.style.width = `${rect.width / divisor}px`;
  element.style.height = `${rect.height / divisor}px`;
};

class BodySelectionOverlay {
  clear(pagesContainer) {
    for (const element of pagesContainer.querySelectorAll(OWNED_OVERLAY_SELECTOR)) {
      element.remove();
    }
  }
  sync({
    pagesContainer,
    state,
    markupView,
    zoom,
    zIndex = 10,
    caretColor = "var(--doc-caret, #000)",
    selectionColor = "var(--doc-selection, rgba(66, 133, 244, 0.3))"
  }) {
    this.clear(pagesContainer);
    applyCellSelectionHighlight(pagesContainer, state);
    const { selection } = state;
    if (selection instanceof NodeSelection && selection.node.type.name === "image") {
      const anchor = findBodyPmAnchor(pagesContainer, selection.from);
      const element = anchor ? findImageElement(anchor) : null;
      if (element) {
        return { type: "image", element, pmPos: selection.from };
      }
    }
    if (selection.empty) {
      const caret = getCaretPositionFromDom(pagesContainer, visibleCaretPosition(projectMarkupView(state, markupView), selection.from), pagesContainer.getBoundingClientRect());
      if (!caret) {
        return { type: "text" };
      }
      const element = pagesContainer.ownerDocument.createElement("div");
      element.className = CARET_CLASS;
      element.dataset["folioCaretRect"] = "";
      element.style.position = "absolute";
      element.style.background = caretColor;
      element.style.pointerEvents = "none";
      element.style.zIndex = String(zIndex);
      element.style.animation = "folio-caret-blink 1060ms steps(1, end) infinite";
      setOverlayBox(element, {
        x: caret.x,
        y: caret.y,
        width: 2 * (zoom > 0 ? zoom : 1),
        height: caret.height
      }, pagesContainer, zoom);
      pagesContainer.appendChild(element);
      return { type: "text" };
    }
    const rects = getSelectionRectsFromDom(pagesContainer, selection.from, selection.to, pagesContainer.getBoundingClientRect());
    for (const rect of rects) {
      const element = pagesContainer.ownerDocument.createElement("div");
      element.className = RANGE_CLASS;
      element.dataset["folioSelectionRect"] = "";
      element.dataset["pageIndex"] = String(rect.pageIndex);
      element.style.position = "absolute";
      element.style.background = selectionColor;
      element.style.pointerEvents = "none";
      element.style.zIndex = String(zIndex);
      setOverlayBox(element, rect, pagesContainer, zoom);
      pagesContainer.appendChild(element);
    }
    return { type: "text" };
  }
}
export {
  BodySelectionOverlay
};
