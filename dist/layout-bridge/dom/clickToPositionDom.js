// src/layout-bridge/dom/clickToPositionDom.ts
import { getEditorScrollRoot } from "../../paged-layout/editorScrollRoot.js";
import {
  closestHtmlElement,
  findHtmlElement,
  htmlQueryAll,
  queryHtmlElement
} from "../../utils/domGuards.js";
import {
  hasPaintedRange,
  hasPaintedStart,
  PAINTED_RANGE_SELECTOR,
  PAINTED_START_SELECTOR,
  readPaintedEnd,
  readPaintedStart
} from "../../utils/paintedPositions.js";
import { nearestLine } from "./nearestLine.js";
import {
  descendantTextNodes,
  logicalTextOffset,
  measurePaintedSpanRange,
  paintedTextOffset,
  textBoundaryAt,
  totalTextLength
} from "./textStreamDom.js";
function clickToPositionDom(container, clientX, clientY, zoom = 1) {
  const elements = document.elementsFromPoint(clientX, clientY);
  const pageEl = findHtmlElement(elements, (el) => el.classList.contains("layout-page"));
  if (!pageEl) {
    return null;
  }
  const hitLine = findHtmlElement(elements, (el) => el.classList.contains("layout-line"));
  const spanEl = findHtmlElement(elements, (el) => {
    if (el.tagName !== "SPAN" || !hasPaintedRange(el))
      return false;
    if (!hitLine)
      return true;
    const owner = closestHtmlElement(el, ".layout-line");
    return !owner || owner === hitLine;
  });
  if (spanEl) {
    return findPositionInSpan(spanEl, clientX, clientY);
  }
  const emptyRun = findHtmlElement(elements, (el) => el.classList.contains("layout-empty-run"));
  if (emptyRun) {
    const paragraph = closestHtmlElement(emptyRun, ".layout-paragraph");
    if (paragraph && hasPaintedStart(paragraph)) {
      return readPaintedStart(paragraph) ?? Number.NaN;
    }
  }
  const paragraphEl = findHtmlElement(elements, (el) => el.classList.contains("layout-paragraph") && hasPaintedStart(el));
  if (paragraphEl && hasPaintedStart(paragraphEl)) {
    const nearestPos = findNearestSpanInElement(paragraphEl, clientX, clientY);
    if (nearestPos !== null) {
      return nearestPos;
    }
    return readPaintedStart(paragraphEl) ?? Number.NaN;
  }
  const cellEl = findHtmlElement(elements, (el) => el.classList.contains("layout-table-cell"));
  if (cellEl) {
    return findNearestSpanInElement(cellEl, clientX, clientY);
  }
  return findNearestSpan(container, pageEl, clientX, clientY, zoom);
}
var GLYPH_BOX_INSET_PX = 1;
function findPositionInSpan(spanEl, clientX, clientY) {
  const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
  const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
  if (spanEl.classList.contains("layout-run-tab")) {
    const rect = spanEl.getBoundingClientRect();
    const midpoint = (rect.left + rect.right) / 2;
    return clientX < midpoint ? pmStart : pmEnd;
  }
  const textNodes = descendantTextNodes(spanEl);
  if (textNodes.length === 0) {
    return pmStart;
  }
  const textLength = totalTextLength(textNodes);
  if (textLength === 0) {
    return pmStart;
  }
  if (pmEnd - pmStart === 1 && textLength > 1) {
    const ownerDoc = spanEl.ownerDocument;
    const range = ownerDoc.createRange();
    const distanceToBoundary = (offset) => {
      const boundary = textBoundaryAt(textNodes, offset, "start");
      if (!boundary)
        return Number.POSITIVE_INFINITY;
      range.setStart(boundary.node, boundary.offset);
      range.setEnd(boundary.node, boundary.offset);
      const rect = range.getBoundingClientRect();
      const nearestY = Math.max(rect.top, Math.min(rect.bottom, clientY));
      return Math.hypot(clientX - rect.left, clientY - nearestY);
    };
    return distanceToBoundary(0) < distanceToBoundary(textLength) ? pmStart : pmEnd;
  }
  const ownerDoc = spanEl.ownerDocument;
  const { top, bottom } = spanEl.getBoundingClientRect();
  const inset = Math.min(GLYPH_BOX_INSET_PX, (bottom - top) / 2);
  const glyphY = Math.max(top + inset, Math.min(bottom - inset, clientY));
  const native = caretOffsetFromPoint(ownerDoc, textNodes, clientX, glyphY);
  if (native !== null) {
    return pmStart + Math.min(native, pmEnd - pmStart);
  }
  const range = ownerDoc.createRange();
  let bestOffset = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let charsProcessed = 0;
  for (const text of textNodes) {
    for (let i = 0;i < text.length; i++) {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        continue;
      }
      const midpoint = rect.left + rect.width / 2;
      const distance = Math.abs(clientX - midpoint);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestOffset = charsProcessed + (clientX < midpoint ? i : i + 1);
      }
    }
    charsProcessed += text.length;
  }
  return pmStart + Math.min(bestOffset, pmEnd - pmStart);
}
function caretOffsetFromPoint(ownerDoc, textNodes, clientX, clientY) {
  const doc = ownerDoc;
  if (typeof doc.caretPositionFromPoint === "function") {
    const pos = doc.caretPositionFromPoint(clientX, clientY);
    if (pos) {
      const offset = logicalTextOffset(textNodes, pos.offsetNode, pos.offset);
      if (offset !== null)
        return offset;
    }
  }
  if (typeof doc.caretRangeFromPoint === "function") {
    const range = doc.caretRangeFromPoint(clientX, clientY);
    if (range) {
      const offset = logicalTextOffset(textNodes, range.startContainer, range.startOffset);
      if (offset !== null)
        return offset;
    }
  }
  return null;
}
function findNearestSpanInElement(element, clientX, clientY) {
  const emptyRun = queryHtmlElement(element, ".layout-empty-run");
  if (emptyRun) {
    if (hasPaintedStart(emptyRun)) {
      return readPaintedStart(emptyRun) ?? Number.NaN;
    }
    const paragraph = closestHtmlElement(emptyRun, ".layout-paragraph");
    if (paragraph && hasPaintedStart(paragraph)) {
      return readPaintedStart(paragraph) ?? Number.NaN;
    }
  }
  const lines = htmlQueryAll(element, ".layout-line");
  const closestLine = nearestLine(lines, clientY);
  if (!closestLine) {
    const paragraph = queryHtmlElement(element, `.layout-paragraph${PAINTED_START_SELECTOR}`);
    if (paragraph !== null && hasPaintedStart(paragraph)) {
      return readPaintedStart(paragraph) ?? Number.NaN;
    }
    if (hasPaintedStart(element)) {
      return readPaintedStart(element) ?? Number.NaN;
    }
    return null;
  }
  const lineSpans = htmlQueryAll(closestLine, `span${PAINTED_RANGE_SELECTOR}`);
  if (lineSpans.length === 0) {
    const paragraph = closestHtmlElement(closestLine, ".layout-paragraph");
    if (paragraph !== null && hasPaintedStart(paragraph)) {
      return readPaintedStart(paragraph) ?? Number.NaN;
    }
    return null;
  }
  let closestSpan = null;
  let closestSpanDistance = Infinity;
  for (const spanEl of lineSpans) {
    const rect = spanEl.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right) {
      return findPositionInSpan(spanEl, clientX, clientY);
    }
    const distance = clientX < rect.left ? rect.left - clientX : clientX - rect.right;
    if (distance < closestSpanDistance) {
      closestSpanDistance = distance;
      closestSpan = spanEl;
    }
  }
  if (!closestSpan) {
    return null;
  }
  const rect = closestSpan.getBoundingClientRect();
  if (clientX < rect.left) {
    return readPaintedStart(closestSpan) ?? Number.NaN;
  }
  return readPaintedEnd(closestSpan) ?? Number.NaN;
}
function findNearestSpan(_container, pageEl, clientX, clientY, _zoom) {
  const spans = htmlQueryAll(pageEl, `.layout-page-content span${PAINTED_RANGE_SELECTOR}`);
  if (spans.length === 0) {
    const firstP = htmlQueryAll(pageEl, ".layout-page-content .layout-paragraph").at(0);
    if (firstP) {
      return readPaintedStart(firstP) || 0;
    }
    return null;
  }
  const lines = htmlQueryAll(pageEl, ".layout-page-content .layout-line");
  const closestLine = nearestLine(lines, clientY);
  if (!closestLine) {
    return null;
  }
  const lineSpans = htmlQueryAll(closestLine, `span${PAINTED_RANGE_SELECTOR}`);
  if (lineSpans.length === 0) {
    const paragraph = closestHtmlElement(closestLine, ".layout-paragraph");
    if (paragraph !== null && hasPaintedStart(paragraph)) {
      return readPaintedStart(paragraph) ?? Number.NaN;
    }
    return null;
  }
  let closestSpan = null;
  let closestSpanDistance = Infinity;
  for (const spanEl of lineSpans) {
    const rect = spanEl.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right) {
      return findPositionInSpan(spanEl, clientX, clientY);
    }
    const distance = clientX < rect.left ? rect.left - clientX : clientX - rect.right;
    if (distance < closestSpanDistance) {
      closestSpanDistance = distance;
      closestSpan = spanEl;
    }
  }
  if (!closestSpan) {
    return null;
  }
  const rect = closestSpan.getBoundingClientRect();
  if (clientX < rect.left) {
    return readPaintedStart(closestSpan) ?? Number.NaN;
  }
  return readPaintedEnd(closestSpan) ?? Number.NaN;
}
function visibleSelectionPages(container) {
  const root = getEditorScrollRoot(container);
  if (!root)
    return;
  const viewport = root.getBoundingClientRect();
  const pages = container.getElementsByClassName("layout-page");
  let low = 0;
  let high = pages.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const page = pages.item(mid);
    if (!page)
      break;
    if (page.getBoundingClientRect().bottom <= viewport.top)
      low = mid + 1;
    else
      high = mid;
  }
  const visible = new Map;
  for (let index = low;index < pages.length; index++) {
    const page = pages.item(index);
    if (!(page instanceof HTMLElement))
      continue;
    const rect = page.getBoundingClientRect();
    if (rect.top >= viewport.bottom)
      break;
    if (rect.right > viewport.left && rect.left < viewport.right) {
      visible.set(index, page);
    }
  }
  return visible;
}
function getSelectionRectsFromDom(container, from, to, overlayRect, pages = visibleSelectionPages(container)) {
  const rects = [];
  const selector = `.layout-page-content span${PAINTED_RANGE_SELECTOR}`;
  const spans = pages ? Array.from(pages.values()).flatMap((page) => htmlQueryAll(page, selector)) : htmlQueryAll(container, selector);
  for (const spanEl of spans) {
    const measurement = measurePaintedSpanRange(spanEl, from, to);
    if (measurement.type === "outside")
      continue;
    const pageEl = closestHtmlElement(spanEl, ".layout-page");
    const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
    const clientRects = measurement.type === "element" ? [measurement.rect] : measurement.rects;
    for (const clientRect of clientRects) {
      rects.push({
        x: clientRect.left - overlayRect.left,
        y: clientRect.top - overlayRect.top,
        width: clientRect.width,
        height: clientRect.height,
        pageIndex
      });
    }
  }
  return rects;
}
function getCollapsedLineEdgeCaretGeometry(spanEl, pmPos) {
  const isLeading = spanEl.dataset["collapsedLeadingSpaces"] === "true";
  const isTrailing = spanEl.dataset["collapsedTrailingSpaces"] === "true";
  if (!isLeading && !isTrailing) {
    return null;
  }
  let sibling = isTrailing ? spanEl.previousElementSibling : spanEl.nextElementSibling;
  while (sibling && (sibling.getAttribute("data-collapsed-leading-spaces") === "true" || sibling.getAttribute("data-collapsed-trailing-spaces") === "true")) {
    sibling = isTrailing ? sibling.previousElementSibling : sibling.nextElementSibling;
  }
  const spanRect = spanEl.getBoundingClientRect();
  const line = closestHtmlElement(spanEl, ".layout-line");
  const anchorRect = sibling?.getBoundingClientRect() ?? line?.getBoundingClientRect() ?? spanRect;
  const lineRect = line?.getBoundingClientRect();
  const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
  const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
  const storedSpaceAdvance = Number(spanEl.dataset["collapsedSpaceAdvance"]);
  const lineScale = line && line.offsetWidth > 0 && lineRect ? lineRect.width / line.offsetWidth : 1;
  const trailingSpaceCount = isTrailing && pmPos !== undefined && Number.isFinite(pmStart) && Number.isFinite(pmEnd) ? Math.max(0, Math.min(pmPos, pmEnd) - pmStart) : 0;
  const inlineDirection = spanRect.left <= anchorRect.left ? -1 : 1;
  const trailingAdvance = Number.isFinite(storedSpaceAdvance) && lineScale > 0 ? trailingSpaceCount * storedSpaceAdvance * lineScale * inlineDirection : 0;
  return {
    left: spanRect.left + trailingAdvance,
    top: anchorRect.top,
    height: anchorRect.height || lineRect?.height || 16
  };
}
function findCollapsedLineEdgeCaretTarget(spans, pmPos) {
  for (const span of spans) {
    const pmStart = readPaintedStart(span) ?? Number.NaN;
    const pmEnd = readPaintedEnd(span) ?? Number.NaN;
    if (pmPos < pmStart || pmPos > pmEnd) {
      continue;
    }
    const geometry = getCollapsedLineEdgeCaretGeometry(span, pmPos);
    if (geometry) {
      return { span, geometry };
    }
  }
  return null;
}
var getPaintedSpanCaretGeometry = (span, pmPos) => {
  const collapsed = getCollapsedLineEdgeCaretGeometry(span, pmPos);
  if (collapsed)
    return collapsed;
  const spanRect = span.getBoundingClientRect();
  const line = closestHtmlElement(span, ".layout-line");
  const lineHeight = line?.getBoundingClientRect().height || spanRect.height || 16;
  if (span.classList.contains("layout-run-tab")) {
    const pmEnd = readPaintedEnd(span) ?? Number.NaN;
    return {
      left: pmPos >= pmEnd ? spanRect.right : spanRect.left,
      top: spanRect.top,
      height: lineHeight
    };
  }
  const textNodes = descendantTextNodes(span);
  if (textNodes.length === 0) {
    return { left: spanRect.left, top: spanRect.top, height: lineHeight };
  }
  const pmStart = readPaintedStart(span) ?? Number.NaN;
  const charIndex = paintedTextOffset({
    pmStart,
    pmEnd: readPaintedEnd(span) ?? Number.NaN,
    pmPosition: pmPos,
    textLength: totalTextLength(textNodes)
  });
  const boundary = textBoundaryAt(textNodes, charIndex, "start");
  if (!boundary) {
    return { left: spanRect.left, top: spanRect.top, height: lineHeight };
  }
  const range = span.ownerDocument.createRange();
  range.setStart(boundary.node, boundary.offset);
  range.setEnd(boundary.node, boundary.offset);
  const rangeRect = range.getBoundingClientRect();
  return {
    left: rangeRect.left,
    top: rangeRect.top,
    height: rangeRect.height || lineHeight
  };
};
function findParagraphGapCaretTarget(container, pmPos) {
  let best;
  for (const paragraph of htmlQueryAll(container, ".layout-page-content .layout-paragraph")) {
    const paragraphStart = readPaintedStart(paragraph) ?? Number.NaN;
    const paragraphEnd = readPaintedEnd(paragraph) ?? Number.NaN;
    if (!(pmPos > paragraphStart && pmPos < paragraphEnd))
      continue;
    for (const span of htmlQueryAll(paragraph, `span${PAINTED_RANGE_SELECTOR}`)) {
      const spanStart = readPaintedStart(span) ?? Number.NaN;
      const spanEnd = readPaintedEnd(span) ?? Number.NaN;
      if (!Number.isFinite(spanStart) || !Number.isFinite(spanEnd))
        continue;
      const boundaryPos = pmPos < spanStart ? spanStart : spanEnd;
      const distance = Math.abs(boundaryPos - pmPos);
      if (!best || distance < best.distance) {
        best = { span, boundaryPos, distance };
      }
    }
  }
  if (!best)
    return null;
  return {
    span: best.span,
    geometry: getPaintedSpanCaretGeometry(best.span, best.boundaryPos)
  };
}
function getCaretPositionFromDom(container, pmPos, overlayRect) {
  const spans = htmlQueryAll(container, `.layout-page-content span${PAINTED_RANGE_SELECTOR}`);
  const collapsedTarget = findCollapsedLineEdgeCaretTarget(spans, pmPos);
  if (collapsedTarget) {
    const pageEl = closestHtmlElement(collapsedTarget.span, ".layout-page");
    const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
    return {
      x: collapsedTarget.geometry.left - overlayRect.left,
      y: collapsedTarget.geometry.top - overlayRect.top,
      height: collapsedTarget.geometry.height,
      pageIndex
    };
  }
  for (const spanEl of spans) {
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (spanEl.classList.contains("layout-run-tab")) {
      if (pmPos >= pmStart && pmPos < pmEnd) {
        const spanRect = spanEl.getBoundingClientRect();
        const pageEl = closestHtmlElement(spanEl, ".layout-page");
        const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
        const lineEl = closestHtmlElement(spanEl, ".layout-line");
        const lineHeight = lineEl ? lineEl.offsetHeight : 16;
        return {
          x: spanRect.left - overlayRect.left,
          y: spanRect.top - overlayRect.top,
          height: lineHeight,
          pageIndex
        };
      }
      continue;
    }
    if (pmPos >= pmStart && pmPos <= pmEnd) {
      const textNodes = descendantTextNodes(spanEl);
      if (textNodes.length === 0) {
        const spanRect = spanEl.getBoundingClientRect();
        const pageEl = closestHtmlElement(spanEl, ".layout-page");
        const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
        const lineEl = closestHtmlElement(spanEl, ".layout-line");
        const lineHeight = lineEl ? lineEl.offsetHeight : 16;
        return {
          x: spanRect.left - overlayRect.left,
          y: spanRect.top - overlayRect.top,
          height: lineHeight,
          pageIndex
        };
      }
      const charIndex = paintedTextOffset({
        pmStart,
        pmEnd,
        pmPosition: pmPos,
        textLength: totalTextLength(textNodes)
      });
      const boundary = textBoundaryAt(textNodes, charIndex, "start");
      if (!boundary) {
        continue;
      }
      const ownerDoc = spanEl.ownerDocument;
      const range = ownerDoc.createRange();
      range.setStart(boundary.node, boundary.offset);
      range.setEnd(boundary.node, boundary.offset);
      const rangeRect = range.getBoundingClientRect();
      const pageEl = closestHtmlElement(spanEl, ".layout-page");
      const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
      const lineEl = closestHtmlElement(spanEl, ".layout-line");
      const lineHeight = lineEl ? lineEl.offsetHeight : 16;
      return {
        x: rangeRect.left - overlayRect.left,
        y: rangeRect.top - overlayRect.top,
        height: rangeRect.height || lineHeight,
        pageIndex
      };
    }
  }
  const gapTarget = findParagraphGapCaretTarget(container, pmPos);
  if (gapTarget) {
    const pageEl = closestHtmlElement(gapTarget.span, ".layout-page");
    const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
    return {
      x: gapTarget.geometry.left - overlayRect.left,
      y: gapTarget.geometry.top - overlayRect.top,
      height: gapTarget.geometry.height,
      pageIndex
    };
  }
  const paragraphs = htmlQueryAll(container, ".layout-paragraph");
  for (const pEl of paragraphs) {
    const pStart = readPaintedStart(pEl) ?? Number.NaN;
    const pEnd = readPaintedEnd(pEl) ?? Number.NaN;
    if (pmPos >= pStart && pmPos <= pEnd) {
      const emptyRun = pEl.querySelector(".layout-empty-run");
      const targetEl = emptyRun || pEl;
      const rect = targetEl.getBoundingClientRect();
      const pageEl = closestHtmlElement(pEl, ".layout-page");
      const pageIndex = pageEl ? Number(pageEl.dataset["pageNumber"] || 1) - 1 : 0;
      const lineCandidate = targetEl.closest(".layout-line") ?? targetEl;
      const lineHeight = lineCandidate instanceof HTMLElement ? lineCandidate.offsetHeight : 16;
      return {
        x: rect.left - overlayRect.left,
        y: rect.top - overlayRect.top,
        height: lineHeight,
        pageIndex
      };
    }
  }
  return null;
}
export {
  clickToPositionDom,
  findCollapsedLineEdgeCaretTarget,
  findParagraphGapCaretTarget,
  findPositionInSpan,
  getCaretPositionFromDom,
  getCollapsedLineEdgeCaretGeometry,
  getSelectionRectsFromDom,
  visibleSelectionPages
};
