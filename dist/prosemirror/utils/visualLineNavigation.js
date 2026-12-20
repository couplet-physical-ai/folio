// src/prosemirror/utils/visualLineNavigation.ts
import { Selection, TextSelection } from "prosemirror-state";
import { findCollapsedLineEdgeCaretTarget } from "../../layout-bridge/dom/clickToPositionDom.js";
import {
  findBodyEmptyRuns,
  findBodyPmSpans
} from "../../layout-bridge/dom/findBodyPmSpans.js";
import {
  createTextStreamRange,
  descendantTextNodes,
  totalTextLength
} from "../../layout-bridge/dom/textStreamDom.js";
import { scrollEditorElementIntoView } from "../../paged-layout/editorScrollRoot.js";
import {
  hasPaintedStart,
  PAINTED_RANGE_SELECTOR,
  readPaintedEnd,
  readPaintedStart
} from "../../utils/paintedPositions.js";
var CONTENT_LINE_SELECTOR = ".layout-page-content .layout-line";
var PM_SPAN_SELECTOR = `span${PAINTED_RANGE_SELECTOR}`;
function createVisualLineState() {
  return { step: null };
}
function scrollIntoViewIfNeeded(el) {
  scrollEditorElementIntoView(el, {
    block: "nearest",
    margin: 40,
    behavior: "instant"
  });
}
function getCaretClientX(container, pmPos) {
  const spans = findBodyPmSpans(container);
  const collapsedTarget = findCollapsedLineEdgeCaretTarget(spans, pmPos);
  if (collapsedTarget)
    return collapsedTarget.geometry.left;
  for (const spanEl of spans) {
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (spanEl.classList.contains("layout-run-tab")) {
      if (pmPos >= pmStart && pmPos < pmEnd)
        return spanEl.getBoundingClientRect().left;
      continue;
    }
    if (pmPos >= pmStart && pmPos <= pmEnd) {
      const textNodes = descendantTextNodes(spanEl);
      const charIndex = Math.min(pmPos - pmStart, totalTextLength(textNodes));
      const range = createTextStreamRange(spanEl, charIndex, charIndex);
      if (range)
        return range.getBoundingClientRect().left;
    }
  }
  for (const emptyRun of findBodyEmptyRuns(container)) {
    const paragraph = emptyRun.closest(".layout-paragraph");
    if (!paragraph)
      continue;
    const pmStart = readPaintedStart(paragraph) ?? Number.NaN;
    const pmEnd = readPaintedEnd(paragraph) ?? Number.NaN;
    if (pmPos >= pmStart && pmPos <= pmEnd)
      return emptyRun.getBoundingClientRect().left;
  }
  return null;
}
var lineCarriesPosition = (lineEl, pmPos) => {
  for (const span of Array.from(lineEl.querySelectorAll(PM_SPAN_SELECTOR))) {
    const start = readPaintedStart(span) ?? Number.NaN;
    const end = readPaintedEnd(span) ?? Number.NaN;
    if (pmPos >= start && pmPos <= end)
      return true;
  }
  return false;
};
function findLineElementAtPosition(container, pmPos) {
  const allLines = container.querySelectorAll(CONTENT_LINE_SELECTOR);
  for (const lineEl of Array.from(allLines)) {
    if (lineCarriesPosition(lineEl, pmPos))
      return lineEl;
  }
  for (const lineEl of Array.from(allLines)) {
    const paragraph = lineEl.closest(".layout-paragraph");
    if (!paragraph)
      continue;
    const pStart = readPaintedStart(paragraph) ?? Number.NaN;
    const pEnd = readPaintedEnd(paragraph) ?? Number.NaN;
    if (pmPos >= pStart && pmPos <= pEnd) {
      const firstLineOfParagraph = paragraph.querySelector(".layout-line");
      if (firstLineOfParagraph === lineEl)
        return lineEl;
    }
  }
  return null;
}
function findPositionOnLineAtClientX(lineEl, clientX) {
  const spans = lineEl.querySelectorAll(`span${PAINTED_RANGE_SELECTOR}`);
  const emptyRun = lineEl.querySelector(".layout-empty-run");
  if (emptyRun) {
    const emptyRunStart = readPaintedStart(emptyRun);
    if (emptyRunStart !== undefined)
      return emptyRunStart;
    const paragraph = emptyRun.closest(".layout-paragraph");
    const paragraphStart = paragraph === null ? undefined : readPaintedStart(paragraph);
    return paragraphStart === undefined ? null : paragraphStart + 1;
  }
  if (spans.length === 0) {
    const paragraph = lineEl.closest(".layout-paragraph");
    if (paragraph !== null && hasPaintedStart(paragraph))
      return (readPaintedStart(paragraph) ?? Number.NaN) + 1;
    return null;
  }
  for (const span of Array.from(spans)) {
    const spanEl = span;
    const rect = spanEl.getBoundingClientRect();
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (spanEl.classList.contains("layout-run-tab")) {
      if (clientX >= rect.left && clientX <= rect.right) {
        const mid = (rect.left + rect.right) / 2;
        return clientX < mid ? pmStart : pmEnd;
      }
      continue;
    }
    if (clientX >= rect.left && clientX <= rect.right) {
      const textNodes = descendantTextNodes(spanEl);
      const textLength = totalTextLength(textNodes);
      if (textLength === 0)
        return pmStart;
      let lo = 0;
      let hi = textLength;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        const r = createTextStreamRange(spanEl, mid, mid);
        if (!r)
          return pmStart;
        if (clientX < r.getBoundingClientRect().left)
          hi = mid;
        else
          lo = mid + 1;
      }
      if (lo > 0 && lo <= textLength) {
        const left = createTextStreamRange(spanEl, lo - 1, lo - 1);
        const right = createTextStreamRange(spanEl, Math.min(lo, textLength), Math.min(lo, textLength));
        if (!left || !right)
          return pmStart;
        const leftX = left.getBoundingClientRect().left;
        const rightX = right.getBoundingClientRect().left;
        if (Math.abs(clientX - leftX) < Math.abs(clientX - rightX)) {
          return pmStart + (lo - 1);
        }
      }
      return pmStart + Math.min(lo, pmEnd - pmStart);
    }
  }
  let closestSpan = null;
  let closestDist = Infinity;
  for (const span of Array.from(spans)) {
    const spanEl = span;
    const rect = spanEl.getBoundingClientRect();
    const dist = clientX < rect.left ? rect.left - clientX : clientX - rect.right;
    if (dist < closestDist) {
      closestDist = dist;
      closestSpan = spanEl;
    }
  }
  if (!closestSpan)
    return null;
  const rect = closestSpan.getBoundingClientRect();
  return clientX < rect.left ? readPaintedStart(closestSpan) ?? Number.NaN : readPaintedEnd(closestSpan) ?? Number.NaN;
}
var resolveVisualLineStep = ({
  state,
  container,
  allLines,
  pmPos
}) => {
  const remembered = state.step;
  if (remembered?.pmPos === pmPos) {
    const rememberedLine = allLines[remembered.lineIndex];
    if (rememberedLine && lineCarriesPosition(rememberedLine, pmPos))
      return remembered;
  }
  const currentLine = findLineElementAtPosition(container, pmPos);
  if (!currentLine)
    return null;
  const lineIndex = allLines.indexOf(currentLine);
  if (lineIndex === -1)
    return null;
  const stickyX = getCaretClientX(container, pmPos);
  return stickyX === null ? null : { stickyX, lineIndex, pmPos };
};
var createVerticalSelection = ({
  doc,
  anchor,
  head,
  extend
}) => {
  try {
    return extend ? TextSelection.create(doc, anchor, head) : TextSelection.create(doc, head);
  } catch {
    const $head = doc.resolve(head);
    return extend ? TextSelection.between(doc.resolve(anchor), $head) : Selection.near($head);
  }
};
var paintedLineEdges = (lineEl) => {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const span of Array.from(lineEl.querySelectorAll(PM_SPAN_SELECTOR))) {
    const spanStart = readPaintedStart(span);
    const spanEnd = readPaintedEnd(span);
    if (spanStart === undefined || spanEnd === undefined)
      continue;
    start = Math.min(start, spanStart);
    end = Math.max(end, spanEnd);
  }
  return Number.isFinite(start) && Number.isFinite(end) ? { start, end } : null;
};
var handleLineEdgeKey = ({
  state,
  view,
  event,
  container,
  allLines
}) => {
  const { head, anchor } = view.state.selection;
  const step = resolveVisualLineStep({
    state,
    container,
    allLines,
    pmPos: head
  });
  if (!step)
    return false;
  const line = allLines[step.lineIndex];
  if (!line)
    return false;
  const edges = paintedLineEdges(line);
  let target;
  if (edges === null)
    target = findPositionOnLineAtClientX(line, 0);
  else
    target = event.key === "End" ? edges.end : edges.start;
  if (target === null)
    return false;
  const { state: pmState, dispatch } = view;
  const selection = createVerticalSelection({
    doc: pmState.doc,
    anchor,
    head: Math.max(0, Math.min(target, pmState.doc.content.size)),
    extend: event.shiftKey
  });
  dispatch(pmState.tr.setSelection(selection));
  const stickyX = event.key === "Home" ? line.getBoundingClientRect().left : getCaretClientX(container, selection.head);
  state.step = stickyX === null ? null : { stickyX, lineIndex: step.lineIndex, pmPos: selection.head };
  return true;
};
function handleVisualLineKeyDown(state, view, event, container) {
  const lineEdge = event.key === "Home" || event.key === "End";
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && !lineEdge)
    return false;
  if (event.ctrlKey || event.metaKey || lineEdge && event.altKey)
    return false;
  if (!container)
    return false;
  const allLines = Array.from(container.querySelectorAll(CONTENT_LINE_SELECTOR));
  if (allLines.length === 0)
    return false;
  if (lineEdge)
    return handleLineEdgeKey({ state, view, event, container, allLines });
  const { head, anchor } = view.state.selection;
  const step = resolveVisualLineStep({
    state,
    container,
    allLines,
    pmPos: head
  });
  if (!step)
    return false;
  const targetIndex = event.key === "ArrowUp" ? step.lineIndex - 1 : step.lineIndex + 1;
  const targetLine = allLines[targetIndex];
  if (!targetLine) {
    state.step = null;
    return false;
  }
  const newPos = findPositionOnLineAtClientX(targetLine, step.stickyX);
  if (newPos === null)
    return false;
  const { state: pmState, dispatch } = view;
  const clampedPos = Math.max(0, Math.min(newPos, pmState.doc.content.size));
  const selection = createVerticalSelection({
    doc: pmState.doc,
    anchor,
    head: clampedPos,
    extend: event.shiftKey
  });
  dispatch(pmState.tr.setSelection(selection));
  state.step = {
    stickyX: step.stickyX,
    lineIndex: targetIndex,
    pmPos: selection.head
  };
  scrollIntoViewIfNeeded(targetLine);
  return true;
}
export {
  createVisualLineState,
  findLineElementAtPosition,
  findPositionOnLineAtClientX,
  getCaretClientX,
  handleVisualLineKeyDown
};
