// src/paged-layout/scrollToPmPosition.ts
import {
  findBodyPmAnchor,
  findBodyPmAnchors
} from "../layout-bridge/dom/findBodyPmSpans.js";
import {
  findPageShellForPmPos,
  renderPagesAround
} from "../layout-painter/renderPage.js";
import { readPaintedEnd, readPaintedStart } from "../utils/paintedPositions.js";
import {
  getEditorScrollRoot,
  scrollEditorElementIntoView
} from "./editorScrollRoot.js";
import { isValidPmScrollPosition } from "./scrollNavigation.js";
var PAGES_CONTAINER_CLASS = "paged-editor__pages";
var scrollPagesToPmPosition = (pageContainer, pmPos) => {
  if (!isValidPmScrollPosition(pmPos)) {
    return;
  }
  const rendered = findBodyPmAnchor(pageContainer, pmPos) ?? findAnchorContaining(pageContainer, pmPos);
  if (rendered) {
    scrollEditorElementIntoView(rendered);
    return;
  }
  const shellHit = findPageShellForPmPos(pageContainer, pmPos);
  if (!shellHit) {
    return;
  }
  const { element: shell } = shellHit;
  renderPagesAround(pageContainer, shell);
  scrollEditorElementIntoView(findBodyPmAnchor(shell, pmPos) ?? findAnchorContaining(shell, pmPos) ?? findAnchorBefore(shell, pmPos) ?? shell);
};
var anchorRanges = (root) => {
  const ranges = [];
  for (const element of findBodyPmAnchors(root)) {
    const start = readPaintedStart(element) ?? Number.NaN;
    if (Number.isNaN(start)) {
      continue;
    }
    ranges.push({
      element,
      start,
      end: readPaintedEnd(element) ?? start
    });
  }
  return ranges;
};
var findAnchorContaining = (root, pmPos) => {
  for (const { element, start, end } of anchorRanges(root)) {
    if (start <= pmPos && (pmPos < end || pmPos === start)) {
      return element;
    }
  }
  return null;
};
var findAnchorBefore = (root, pmPos) => {
  let best = null;
  let bestStart = Number.NEGATIVE_INFINITY;
  for (const { element, start } of anchorRanges(root)) {
    if (start <= pmPos && start > bestStart) {
      bestStart = start;
      best = element;
    }
  }
  return best;
};
var scrollFolioPositionIntoView = (view, pmPos) => {
  const scrollContainer = getEditorScrollRoot(view.dom);
  const pageContainer = scrollContainer?.querySelector(`.${PAGES_CONTAINER_CLASS}`) ?? null;
  if (!pageContainer) {
    return false;
  }
  scrollPagesToPmPosition(pageContainer, pmPos);
  return true;
};
export {
  PAGES_CONTAINER_CLASS,
  scrollFolioPositionIntoView,
  scrollPagesToPmPosition
};
