// src/layout-bridge/headerFooterLayout.ts
import {
  PAINTED_RANGE_SELECTOR,
  paintedStartSelector,
  readPaintedEnd,
  readPaintedStart
} from "../utils/paintedPositions.js";
import { getCollapsedLineEdgeCaretGeometry } from "./dom/clickToPositionDom.js";
import {
  createTextStreamRange,
  descendantTextNodes,
  totalTextLength
} from "./dom/textStreamDom.js";
var hfDomCache = {
  header: null,
  footer: null
};
function invalidateHfDomCache() {
  hfDomCache.header = null;
  hfDomCache.footer = null;
}
function getHfDomSnapshot(section, doc) {
  const hosts = doc.querySelectorAll(`.layout-page-${section}`);
  if (hosts.length === 0)
    return null;
  const win = doc.defaultView;
  const vpCenter = win ? win.innerHeight / 2 : 0;
  let host = hosts[0];
  if (!host)
    return null;
  let bestDist = Infinity;
  for (const h of Array.from(hosts)) {
    const r = h.getBoundingClientRect();
    const dist = Math.abs((r.top + r.bottom) / 2 - vpCenter);
    if (dist < bestDist) {
      bestDist = dist;
      host = h;
    }
  }
  const cached = hfDomCache[section];
  if (cached && cached.host === host && cached.host.isConnected)
    return cached;
  const spans = Array.from(host.querySelectorAll(`span${PAINTED_RANGE_SELECTOR}`));
  const ranged = Array.from(host.querySelectorAll(PAINTED_RANGE_SELECTOR));
  const snapshot = { host, spans, ranged };
  hfDomCache[section] = snapshot;
  return snapshot;
}
function computeHfCaretRectFromView(view, section, doc = globalThis.document) {
  const sel = view.state.selection;
  if (!sel.empty)
    return null;
  const pmPos = sel.head;
  const snapshot = getHfDomSnapshot(section, doc);
  if (!snapshot)
    return null;
  const { host, spans } = snapshot;
  for (const span of spans) {
    const start = readPaintedStart(span) ?? Number.NaN;
    const end = readPaintedEnd(span) ?? Number.NaN;
    if (!Number.isFinite(start) || !Number.isFinite(end))
      continue;
    if (pmPos >= start && pmPos <= end) {
      const collapsedGeometry = getCollapsedLineEdgeCaretGeometry(span, pmPos);
      if (collapsedGeometry) {
        return {
          top: collapsedGeometry.top,
          left: collapsedGeometry.left,
          height: collapsedGeometry.height
        };
      }
      const offset = Math.min(pmPos - start, totalTextLength(descendantTextNodes(span)));
      const range = createTextStreamRange(span, offset, offset);
      if (range) {
        const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
        if (rect && rect.height > 0) {
          return { top: rect.top, left: rect.left, height: rect.height };
        }
      }
      const spanRect = span.getBoundingClientRect();
      const ratio = (pmPos - start) / Math.max(1, end - start);
      return {
        top: spanRect.top,
        left: spanRect.left + spanRect.width * ratio,
        height: spanRect.height
      };
    }
  }
  const anchor = host.querySelector(paintedStartSelector(pmPos));
  if (anchor) {
    const rect = anchor.getBoundingClientRect();
    return { top: rect.top, left: rect.left + 1, height: rect.height || 16 };
  }
  const ranged = snapshot.ranged;
  let bestEl = null;
  let bestSpan = Infinity;
  for (const el of ranged) {
    const start = readPaintedStart(el) ?? Number.NaN;
    const end = readPaintedEnd(el) ?? Number.NaN;
    if (!Number.isFinite(start) || !Number.isFinite(end))
      continue;
    if (pmPos < start || pmPos > end)
      continue;
    const span = end - start;
    if (span < bestSpan) {
      bestSpan = span;
      bestEl = el;
    }
  }
  if (bestEl) {
    const rect = bestEl.getBoundingClientRect();
    const end = readPaintedEnd(bestEl) ?? Number.NaN;
    const atEnd = pmPos >= end;
    return {
      top: rect.top,
      left: atEnd ? rect.right : rect.left + 1,
      height: rect.height || 16
    };
  }
  let trailingEl = null;
  let trailingStart = -Infinity;
  for (const el of ranged) {
    const start = readPaintedStart(el) ?? Number.NaN;
    if (!Number.isFinite(start))
      continue;
    if (start > pmPos)
      continue;
    if (start > trailingStart) {
      trailingStart = start;
      trailingEl = el;
    }
  }
  if (trailingEl) {
    const rect = trailingEl.getBoundingClientRect();
    return { top: rect.top, left: rect.right, height: rect.height || 16 };
  }
  const hostRect = host.getBoundingClientRect();
  return {
    top: hostRect.top + 2,
    left: hostRect.left + 2,
    height: 16
  };
}
function computeHfSelectionRectsFromView(view, section, doc = globalThis.document) {
  const sel = view.state.selection;
  if (sel.empty)
    return [];
  const from = sel.from;
  const to = sel.to;
  const out = [];
  const snapshot = getHfDomSnapshot(section, doc);
  if (!snapshot)
    return out;
  const { spans } = snapshot;
  for (const spanEl of spans) {
    const pmStart = readPaintedStart(spanEl) ?? Number.NaN;
    const pmEnd = readPaintedEnd(spanEl) ?? Number.NaN;
    if (!Number.isFinite(pmStart) || !Number.isFinite(pmEnd))
      continue;
    if (pmEnd <= from || pmStart >= to)
      continue;
    if (spanEl.classList.contains("layout-run-tab")) {
      const rect = spanEl.getBoundingClientRect();
      out.push({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
      continue;
    }
    const textNodes = descendantTextNodes(spanEl);
    if (textNodes.length === 0)
      continue;
    const startChar = Math.max(0, from - pmStart);
    const endChar = Math.min(totalTextLength(textNodes), to - pmStart);
    if (startChar >= endChar)
      continue;
    const range = createTextStreamRange(spanEl, startChar, endChar);
    if (!range)
      continue;
    for (const rect of Array.from(range.getClientRects())) {
      out.push({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
    }
  }
  return out;
}
export {
  computeHfCaretRectFromView,
  computeHfSelectionRectsFromView,
  invalidateHfDomCache
};
