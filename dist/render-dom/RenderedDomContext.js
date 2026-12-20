// src/render-dom/RenderedDomContext.ts
import {
  findCollapsedLineEdgeCaretTarget,
  findParagraphGapCaretTarget
} from "../layout-bridge/dom/clickToPositionDom.js";
import {
  findBodyEmptyRuns,
  findBodyPmSpans
} from "../layout-bridge/dom/findBodyPmSpans.js";
import {
  createTextStreamRange,
  descendantTextNodes,
  measurePaintedSpanRange,
  totalTextLength
} from "../layout-bridge/dom/textStreamDom.js";
import { closestHtmlElement } from "../utils/domGuards.js";
import { readPaintedEnd, readPaintedStart } from "../utils/paintedPositions.js";
var lineHeightFor = (element, zoom) => {
  const line = closestHtmlElement(element, ".layout-line");
  return line ? line.getBoundingClientRect().height / zoom : 16;
};

class RenderedDomContextImpl {
  #pagesContainer;
  #zoom;
  constructor(pagesContainer, zoom = 1) {
    this.#pagesContainer = pagesContainer;
    this.#zoom = zoom > 0 ? zoom : 1;
  }
  getCoordinatesForPosition(pmPos) {
    const containerRect = this.#pagesContainer.getBoundingClientRect();
    const spans = findBodyPmSpans(this.#pagesContainer);
    const collapsedTarget = findCollapsedLineEdgeCaretTarget(spans, pmPos);
    if (collapsedTarget) {
      return {
        x: (collapsedTarget.geometry.left - containerRect.left) / this.#zoom,
        y: (collapsedTarget.geometry.top - containerRect.top) / this.#zoom,
        height: lineHeightFor(collapsedTarget.span, this.#zoom)
      };
    }
    for (const span of spans) {
      const pmStart = readPaintedStart(span) ?? Number.NaN;
      const pmEnd = readPaintedEnd(span) ?? Number.NaN;
      const containsPosition = span.classList.contains("layout-run-tab") ? pmPos >= pmStart && pmPos < pmEnd : pmPos >= pmStart && pmPos <= pmEnd;
      if (!containsPosition) {
        continue;
      }
      const spanRect = span.getBoundingClientRect();
      if (span.classList.contains("layout-run-tab")) {
        return {
          x: (spanRect.left - containerRect.left) / this.#zoom,
          y: (spanRect.top - containerRect.top) / this.#zoom,
          height: lineHeightFor(span, this.#zoom)
        };
      }
      const textNodes = descendantTextNodes(span);
      if (textNodes.length === 0) {
        return {
          x: (spanRect.left - containerRect.left) / this.#zoom,
          y: (spanRect.top - containerRect.top) / this.#zoom,
          height: lineHeightFor(span, this.#zoom)
        };
      }
      const charIndex = Math.min(Math.max(0, pmPos - pmStart), totalTextLength(textNodes));
      const range = createTextStreamRange(span, charIndex, charIndex);
      if (!range)
        continue;
      const rangeRect = range.getBoundingClientRect();
      return {
        x: (rangeRect.left - containerRect.left) / this.#zoom,
        y: (rangeRect.top - containerRect.top) / this.#zoom,
        height: lineHeightFor(span, this.#zoom)
      };
    }
    const gapTarget = findParagraphGapCaretTarget(this.#pagesContainer, pmPos);
    if (gapTarget) {
      return {
        x: (gapTarget.geometry.left - containerRect.left) / this.#zoom,
        y: (gapTarget.geometry.top - containerRect.top) / this.#zoom,
        height: gapTarget.geometry.height / this.#zoom
      };
    }
    for (const emptyRun of findBodyEmptyRuns(this.#pagesContainer)) {
      const paragraph = closestHtmlElement(emptyRun, ".layout-paragraph");
      if (!paragraph) {
        continue;
      }
      const pmStart = readPaintedStart(paragraph) ?? Number.NaN;
      const pmEnd = readPaintedEnd(paragraph) ?? Number.NaN;
      if (pmPos < pmStart || pmPos > pmEnd) {
        continue;
      }
      const rect = emptyRun.getBoundingClientRect();
      return {
        x: (rect.left - containerRect.left) / this.#zoom,
        y: (rect.top - containerRect.top) / this.#zoom,
        height: lineHeightFor(emptyRun, this.#zoom)
      };
    }
    return null;
  }
  findElementsForRange(from, to) {
    return findBodyPmSpans(this.#pagesContainer).filter((span) => {
      const pmStart = readPaintedStart(span) ?? Number.NaN;
      const pmEnd = readPaintedEnd(span) ?? Number.NaN;
      return pmEnd > from && pmStart < to;
    });
  }
  getRectsForRange(from, to) {
    const containerRect = this.#pagesContainer.getBoundingClientRect();
    const rects = [];
    for (const element of this.findElementsForRange(from, to)) {
      if (!(element instanceof HTMLElement)) {
        continue;
      }
      const measurement = measurePaintedSpanRange(element, from, to);
      if (measurement.type === "outside")
        continue;
      const measuredRects = measurement.type === "element" ? [measurement.rect] : measurement.rects;
      for (const rect of measuredRects) {
        rects.push({
          x: (rect.left - containerRect.left) / this.#zoom,
          y: (rect.top - containerRect.top) / this.#zoom,
          width: rect.width / this.#zoom,
          height: rect.height / this.#zoom
        });
      }
    }
    return rects;
  }
  getContainerOffset() {
    const parent = this.#pagesContainer.parentElement;
    if (!parent) {
      return { x: 0, y: 0 };
    }
    const containerRect = this.#pagesContainer.getBoundingClientRect();
    const parentRect = parent.getBoundingClientRect();
    return {
      x: (containerRect.left - parentRect.left) / this.#zoom,
      y: (containerRect.top - parentRect.top) / this.#zoom
    };
  }
}
var createRenderedDomContext = (pagesContainer, zoom = 1) => new RenderedDomContextImpl(pagesContainer, zoom);
export {
  RenderedDomContextImpl,
  createRenderedDomContext
};
