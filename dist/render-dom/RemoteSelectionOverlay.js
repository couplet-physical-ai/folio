// src/render-dom/RemoteSelectionOverlay.ts
import { createRenderedDomContext } from "./RenderedDomContext.js";
var CARET_CLASS = "folio-remote-selection-caret";
var LABEL_CLASS = "folio-remote-selection-label";
var RANGE_CLASS = "folio-remote-selection-rect";
var OWNED_OVERLAY_SELECTOR = `.${CARET_CLASS}, .${LABEL_CLASS}, .${RANGE_CLASS}`;
var resolveRemoteSelectionOverlayGeometry = (renderedDomContext, selections) => selections.map((selection) => ({
  caret: renderedDomContext.getCoordinatesForPosition(selection.head),
  rects: renderedDomContext.getRectsForRange(Math.min(selection.anchor, selection.head), Math.max(selection.anchor, selection.head)),
  selection
}));
var setBox = (element, rect) => {
  element.style.left = `${rect.x}px`;
  element.style.top = `${rect.y}px`;
  element.style.width = `${rect.width}px`;
  element.style.height = `${rect.height}px`;
};
var createOverlayElement = (pagesContainer, className, zIndex) => {
  const element = pagesContainer.ownerDocument.createElement("div");
  element.className = className;
  element.style.position = "absolute";
  element.style.pointerEvents = "none";
  element.style.zIndex = String(zIndex);
  return element;
};

class RemoteSelectionOverlay {
  clear(pagesContainer) {
    for (const element of pagesContainer.querySelectorAll(OWNED_OVERLAY_SELECTOR)) {
      element.remove();
    }
  }
  sync({
    pagesContainer,
    selections,
    zoom,
    zIndex = 20,
    renderedDomContext = createRenderedDomContext(pagesContainer, zoom)
  }) {
    this.clear(pagesContainer);
    for (const {
      caret,
      rects,
      selection
    } of resolveRemoteSelectionOverlayGeometry(renderedDomContext, selections)) {
      for (const rect of rects) {
        const element = createOverlayElement(pagesContainer, RANGE_CLASS, zIndex);
        element.dataset["peer"] = selection.peer;
        element.style.background = `color-mix(in srgb, ${selection.color} 24%, transparent)`;
        setBox(element, rect);
        pagesContainer.appendChild(element);
      }
      if (!caret) {
        continue;
      }
      const caretElement = createOverlayElement(pagesContainer, CARET_CLASS, zIndex + 1);
      caretElement.dataset["peer"] = selection.peer;
      caretElement.style.backgroundColor = selection.color;
      setBox(caretElement, { ...caret, width: 2 });
      pagesContainer.appendChild(caretElement);
      const label = createOverlayElement(pagesContainer, LABEL_CLASS, zIndex + 2);
      label.dataset["peer"] = selection.peer;
      label.textContent = selection.name;
      label.style.backgroundColor = selection.color;
      label.style.color = "var(--background, #fff)";
      label.style.fontSize = "10px";
      label.style.lineHeight = "1";
      label.style.padding = "2px 4px";
      label.style.borderRadius = "2px";
      label.style.left = `${caret.x}px`;
      label.style.top = `${Math.max(0, caret.y - 18)}px`;
      label.style.whiteSpace = "nowrap";
      pagesContainer.appendChild(label);
    }
  }
}
export {
  RemoteSelectionOverlay,
  resolveRemoteSelectionOverlayGeometry
};
