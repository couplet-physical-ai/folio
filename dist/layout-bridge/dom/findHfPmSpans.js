// src/layout-bridge/dom/findHfPmSpans.ts
import {
  hasPaintedRange,
  PAINTED_RANGE_SELECTOR,
  PAINTED_START_SELECTOR,
  paintedStartSelector,
  readPaintedEnd,
  readPaintedStart
} from "../../utils/paintedPositions.js";
import { findPositionInSpan } from "./clickToPositionDom.js";
function slotSelector(kind, rId) {
  return kind === "header" ? `.layout-page-header[data-rid="${rId}"]` : `.layout-page-footer[data-rid="${rId}"]`;
}
function associatedSlotSelector(kind, rId) {
  return `[data-hf-slot-kind="${kind}"][data-hf-rid="${rId}"]`;
}
function uniqueElements(elements) {
  return Array.from(new Set(elements));
}
function querySlotDescendants(container, kind, rId, selector) {
  return uniqueElements([
    ...Array.from(container.querySelectorAll(`${slotSelector(kind, rId)} ${selector}`)),
    ...Array.from(container.querySelectorAll(`${associatedSlotSelector(kind, rId)} ${selector}`))
  ]);
}
function querySlotAnchors(container, kind, rId, selector) {
  return uniqueElements([
    ...querySlotDescendants(container, kind, rId, selector),
    ...Array.from(container.querySelectorAll(`${associatedSlotSelector(kind, rId)}${selector}`))
  ]);
}
function findHfPmSpans(container, kind, rId) {
  return querySlotDescendants(container, kind, rId, `span${PAINTED_RANGE_SELECTOR}`);
}
function findHfPmAnchors(container, kind, rId) {
  return querySlotAnchors(container, kind, rId, PAINTED_START_SELECTOR);
}
function findHfPmAnchor(container, kind, rId, pmStart) {
  if (!Number.isFinite(pmStart)) {
    return null;
  }
  return container.querySelector(`${slotSelector(kind, rId)} ${paintedStartSelector(pmStart)}`) ?? container.querySelector(`${associatedSlotSelector(kind, rId)} ${paintedStartSelector(pmStart)}`) ?? container.querySelector(`${associatedSlotSelector(kind, rId)}${paintedStartSelector(pmStart)}`);
}
function findHfCaretSpan(container, kind, rId, pos) {
  if (!Number.isFinite(pos)) {
    return null;
  }
  const exact = findHfPmAnchor(container, kind, rId, pos);
  if (exact) {
    return { element: exact, edge: "left" };
  }
  const spans = findHfPmSpans(container, kind, rId);
  let best = null;
  for (const span of spans) {
    const start = readPaintedStart(span);
    const end = readPaintedEnd(span);
    if (start === undefined || end === undefined) {
      continue;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      continue;
    }
    if (pos === end) {
      best = { element: span, edge: "right" };
    } else if (pos > start && pos < end && !best) {
      best = { element: span, edge: "left" };
    }
  }
  return best;
}
function hasCloset(value) {
  return typeof value === "object" && value !== null && typeof value.closest === "function";
}
function clickToPositionInHfSlot(container, kind, rId, clientX, clientY) {
  const ownerDoc = container instanceof Element ? container.ownerDocument : document;
  const elements = ownerDoc.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) {
      continue;
    }
    const slot = findHfSlotForTarget(el);
    if (!slot || slot.kind !== kind || slot.rId !== rId) {
      continue;
    }
    if (el.tagName === "SPAN" && hasPaintedRange(el)) {
      return findPositionInSpan(el, clientX, clientY);
    }
  }
  return findNearestSpanInHfSlots(container, kind, rId, clientX, clientY);
}
function computeColDist(inside, rect, clientX) {
  if (inside) {
    return 0;
  }
  if (clientX < rect.left) {
    return rect.left - clientX;
  }
  return clientX - rect.right;
}
function findNearestSpanInHfSlots(container, kind, rId, clientX, clientY) {
  const spans = findHfPmSpans(container, kind, rId);
  if (spans.length === 0) {
    return null;
  }
  let bestSpan = null;
  let bestRowDist = Number.POSITIVE_INFINITY;
  let bestColDist = Number.POSITIVE_INFINITY;
  let bestInside = false;
  for (const span of spans) {
    const rect = span.getBoundingClientRect();
    const centerY = (rect.top + rect.bottom) / 2;
    const rowDist = Math.abs(clientY - centerY);
    const inside = clientX >= rect.left && clientX <= rect.right;
    const colDist = computeColDist(inside, rect, clientX);
    const better = rowDist < bestRowDist || rowDist === bestRowDist && (inside && !bestInside || inside === bestInside && colDist < bestColDist);
    if (better) {
      bestRowDist = rowDist;
      bestColDist = colDist;
      bestInside = inside;
      bestSpan = span;
    }
  }
  if (!bestSpan) {
    return null;
  }
  if (bestInside) {
    return findPositionInSpan(bestSpan, clientX, clientY);
  }
  const rect = bestSpan.getBoundingClientRect();
  if (clientX < rect.left) {
    return readPaintedStart(bestSpan) ?? null;
  }
  return readPaintedEnd(bestSpan) ?? null;
}
function findHfSlotForTarget(target) {
  if (!target) {
    return null;
  }
  if (!hasCloset(target)) {
    const owner = target.parentElement;
    if (!owner) {
      return null;
    }
    return findHfSlotForTarget(owner);
  }
  const header = target.closest(".layout-page-header[data-rid]");
  if (header) {
    const rId = header.dataset["rid"];
    if (rId) {
      return { kind: "header", rId, element: header };
    }
  }
  const footer = target.closest(".layout-page-footer[data-rid]");
  if (footer) {
    const rId = footer.dataset["rid"];
    if (rId) {
      return { kind: "footer", rId, element: footer };
    }
  }
  const associated = target.closest("[data-hf-slot-kind][data-hf-rid]");
  if (associated) {
    const kind = associated.dataset["hfSlotKind"];
    const rId = associated.dataset["hfRid"];
    if ((kind === "header" || kind === "footer") && rId) {
      return { kind, rId, element: associated };
    }
  }
  return null;
}
function findHfSlotKindForTarget(target) {
  if (!target) {
    return null;
  }
  if (!hasCloset(target)) {
    const owner = target.parentElement;
    return owner ? findHfSlotKindForTarget(owner) : null;
  }
  const header = target.closest(".layout-page-header");
  if (header) {
    return { kind: "header", element: header };
  }
  const footer = target.closest(".layout-page-footer");
  if (footer) {
    return { kind: "footer", element: footer };
  }
  const associated = target.closest("[data-hf-slot-kind]");
  if (associated) {
    const kind = associated.dataset["hfSlotKind"];
    if (kind === "header" || kind === "footer") {
      return { kind, element: associated };
    }
  }
  return null;
}
export {
  clickToPositionInHfSlot,
  findHfCaretSpan,
  findHfPmAnchor,
  findHfPmAnchors,
  findHfPmSpans,
  findHfSlotForTarget,
  findHfSlotKindForTarget
};
