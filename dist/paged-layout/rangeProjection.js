// src/paged-layout/rangeProjection.ts
import { OP_STORIES } from "@stll/docx-core/ops";
import { findBodyPmSpans } from "../layout-bridge/dom/findBodyPmSpans.js";
import { findHfPmSpans } from "../layout-bridge/dom/findHfPmSpans.js";
import {
  createTextStreamRange,
  descendantTextNodes,
  totalTextLength
} from "../layout-bridge/dom/textStreamDom.js";
import {
  PAINTED_RANGE_SELECTOR,
  readPaintedEnd,
  readPaintedStart
} from "../utils/paintedPositions.js";
var storyPmSpans = (container, story) => {
  if (story === OP_STORIES.MAIN)
    return findBodyPmSpans(container);
  if ("rId" in story)
    return findHfPmSpans(container, story.kind, story.rId);
  return Array.from(container.querySelectorAll(`[data-note-kind="${story.kind}"][data-note-id="${String(story.id)}"] span${PAINTED_RANGE_SELECTOR}`));
};
var pageIndexOf = (el) => {
  const page = el.closest(".layout-page");
  const raw = page instanceof HTMLElement ? page.dataset["pageNumber"] : undefined;
  return raw ? Number(raw) - 1 : 0;
};
var domRectsForRange = (pmSpans, overlayRect, zoom, from, to) => {
  const rects = [];
  for (const spanEl of pmSpans) {
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (!(pmEnd > from && pmStart < to)) {
      continue;
    }
    if (spanEl.classList.contains("layout-run-tab")) {
      const spanRect = spanEl.getBoundingClientRect();
      rects.push({
        x: (spanRect.left - overlayRect.left) / zoom,
        y: (spanRect.top - overlayRect.top) / zoom,
        width: spanRect.width / zoom,
        height: spanRect.height / zoom,
        pageIndex: pageIndexOf(spanEl)
      });
      continue;
    }
    const textNodes = descendantTextNodes(spanEl);
    if (textNodes.length === 0) {
      continue;
    }
    const startChar = Math.max(0, from - pmStart);
    const endChar = Math.min(totalTextLength(textNodes), to - pmStart);
    if (startChar >= endChar) {
      continue;
    }
    const range = createTextStreamRange(spanEl, startChar, endChar);
    if (!range)
      continue;
    const pageIndex = pageIndexOf(spanEl);
    for (const rect of Array.from(range.getClientRects())) {
      rects.push({
        x: (rect.left - overlayRect.left) / zoom,
        y: (rect.top - overlayRect.top) / zoom,
        width: rect.width / zoom,
        height: rect.height / zoom,
        pageIndex
      });
    }
  }
  return rects;
};
var measureContentLeft = (pagesContainer, zoom) => {
  const overlay = pagesContainer.parentElement?.querySelector('[data-testid="selection-overlay"]');
  const firstPage = pagesContainer.querySelector(".layout-page");
  if (!overlay || !firstPage) {
    return null;
  }
  const spans = findBodyPmSpans(firstPage);
  if (spans.length === 0) {
    return null;
  }
  const overlayLeft = overlay.getBoundingClientRect().left;
  let min = Number.POSITIVE_INFINITY;
  for (const span of spans) {
    const left = span.getBoundingClientRect().left;
    if (left < min) {
      min = left;
    }
  }
  return Number.isFinite(min) ? (min - overlayLeft) / zoom : null;
};
var measureDirectiveGutter = (pagesContainer, zoom) => {
  if (zoom <= 0) {
    return null;
  }
  const overlay = pagesContainer.parentElement?.querySelector('[data-testid="selection-overlay"]');
  const pages = pagesContainer.querySelectorAll(".layout-page");
  if (!overlay || pages.length === 0) {
    return null;
  }
  const overlayRect = overlay.getBoundingClientRect();
  const pageBands = [];
  let contentLeft = null;
  let marginWidth = null;
  for (const [domIndex, page] of pages.entries()) {
    const contentEl = page.querySelector(".layout-page-content");
    if (!contentEl) {
      continue;
    }
    const pageNumberRaw = page.dataset["pageNumber"];
    const pageIndex = pageNumberRaw ? Number(pageNumberRaw) - 1 : domIndex;
    const contentRect = contentEl.getBoundingClientRect();
    pageBands.push({
      pageIndex,
      top: (contentRect.top - overlayRect.top) / zoom,
      bottom: (contentRect.bottom - overlayRect.top) / zoom
    });
    if (contentLeft === null) {
      const pageRect = page.getBoundingClientRect();
      contentLeft = (contentRect.left - overlayRect.left) / zoom;
      marginWidth = Math.max(0, (contentRect.left - pageRect.left) / zoom);
    }
  }
  if (contentLeft === null || marginWidth === null) {
    return null;
  }
  return { contentLeft, marginWidth, pageBands };
};
var collectRunFontsAtPmPositions = (pagesContainer, positions) => {
  const fonts = new Map;
  if (positions.length === 0) {
    return fonts;
  }
  const remaining = new Set(positions);
  for (const spanEl of findBodyPmSpans(pagesContainer)) {
    if (remaining.size === 0) {
      break;
    }
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (Number.isNaN(pmStart) || Number.isNaN(pmEnd)) {
      continue;
    }
    for (const pos of remaining) {
      if (!(pmStart <= pos && pos < pmEnd)) {
        continue;
      }
      const win = spanEl.ownerDocument.defaultView;
      if (!win) {
        continue;
      }
      const style = win.getComputedStyle(spanEl);
      fonts.set(pos, {
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle,
        letterSpacing: style.letterSpacing,
        color: style.color
      });
      remaining.delete(pos);
    }
  }
  return fonts;
};
var projectRangesToRects = async (ranges, ctx) => {
  const { pagesContainer, zoom, layout, blocks, measures } = ctx;
  if (ranges.length === 0) {
    return [];
  }
  const overlay = pagesContainer.parentElement?.querySelector('[data-testid="selection-overlay"]');
  const firstPage = pagesContainer.querySelector(".layout-page");
  if (!overlay || !firstPage) {
    return [];
  }
  const overlayRect = overlay.getBoundingClientRect();
  const pageRect = firstPage.getBoundingClientRect();
  const pageOffsetX = (pageRect.left - overlayRect.left) / zoom;
  const pageOffsetY = (pageRect.top - overlayRect.top) / zoom;
  const spansByStory = new Map;
  const spansOf = (story) => {
    const key = JSON.stringify(story);
    let spans = spansByStory.get(key);
    if (spans === undefined) {
      spans = storyPmSpans(pagesContainer, story);
      spansByStory.set(key, spans);
    }
    return spans;
  };
  const result = [];
  const fallback = [];
  for (const range of ranges) {
    const story = range.story ?? OP_STORIES.MAIN;
    const rects = domRectsForRange(spansOf(story), overlayRect, zoom, range.from, range.to);
    if (rects.length > 0) {
      result.push({ range, rects });
    } else if (story === OP_STORIES.MAIN) {
      fallback.push(range);
    }
  }
  if (fallback.length > 0 && layout && blocks.length > 0) {
    const { selectionToRects } = await import("../layout-bridge/engine/selectionRects.js");
    for (const range of fallback) {
      const rects = selectionToRects(layout, blocks, measures, range.from, range.to).map((rect) => ({
        height: rect.height,
        pageIndex: rect.pageIndex,
        width: rect.width,
        x: rect.x + pageOffsetX,
        y: rect.y + pageOffsetY
      }));
      if (rects.length > 0) {
        result.push({ range, rects });
      }
    }
  }
  return result;
};
export {
  collectRunFontsAtPmPositions,
  measureContentLeft,
  measureDirectiveGutter,
  projectRangesToRects
};
