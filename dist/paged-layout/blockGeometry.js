// src/paged-layout/blockGeometry.ts
import { resolveSequentialBlockAnchor } from "../ai-edits/blockRange.js";
import {
  findPageShellForPmPos,
  PAINTER_PAINTED_EVENT
} from "../layout-painter/renderPage.js";
import {
  PAINTED_START_SELECTOR,
  readPaintedStart
} from "../utils/paintedPositions.js";
var PAINTED_BLOCK_SELECTOR = `[data-block-id]${PAINTED_START_SELECTOR}`;
var PAGE_SELECTOR = "[data-page-number]";
var pageNumberOf = (page) => {
  const raw = page.dataset["pageNumber"];
  const pageNumber = raw === undefined ? Number.NaN : Number(raw);
  return Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : null;
};
var requestedBlocks = (blockIds, snapshot) => {
  const uniqueIds = new Set(blockIds);
  const requested = [];
  for (const blockId of uniqueIds) {
    const anchor = Object.hasOwn(snapshot.anchors, blockId) ? snapshot.anchors[blockId] : resolveSequentialBlockAnchor(blockId, snapshot);
    if (anchor) {
      requested.push({ blockId, pmStart: anchor.from });
    }
  }
  return requested;
};
var paintedBlocksByPmStart = (page) => {
  const blocks = new Map;
  for (const element of page.querySelectorAll(PAINTED_BLOCK_SELECTOR)) {
    const pmStart = readPaintedStart(element) ?? Number.NaN;
    if (Number.isFinite(pmStart) && !blocks.has(pmStart)) {
      blocks.set(pmStart, element);
    }
  }
  return blocks;
};
var groupVirtualizedRequestsByPage = (requests, pagesContainer) => {
  const byPage = new Map;
  for (const request of requests) {
    const page = findPageShellForPmPos(pagesContainer, request.pmStart)?.element;
    if (!page) {
      return null;
    }
    const pageRequests = byPage.get(page);
    if (pageRequests) {
      pageRequests.push(request);
    } else {
      byPage.set(page, [request]);
    }
  }
  return byPage;
};
var findPaintedElements = (requests, pagesContainer) => {
  const found = new Map;
  const virtualizedRequests = groupVirtualizedRequestsByPage(requests, pagesContainer);
  if (virtualizedRequests) {
    for (const [page, pageRequests] of virtualizedRequests) {
      const pageNumber = pageNumberOf(page);
      if (pageNumber === null) {
        continue;
      }
      const blocks = paintedBlocksByPmStart(page);
      for (const request of pageRequests) {
        const element = blocks.get(request.pmStart);
        if (element) {
          found.set(request.blockId, { element, page: pageNumber });
        }
      }
    }
    return found;
  }
  const requestsByPmStart = new Map(requests.map((request) => [request.pmStart, request]));
  for (const page of pagesContainer.querySelectorAll(PAGE_SELECTOR)) {
    const pageNumber = pageNumberOf(page);
    if (pageNumber === null) {
      continue;
    }
    const blocks = paintedBlocksByPmStart(page);
    for (const [pmStart, request] of requestsByPmStart) {
      const element = blocks.get(pmStart);
      if (element) {
        found.set(request.blockId, { element, page: pageNumber });
        requestsByPmStart.delete(pmStart);
      }
    }
    if (requestsByPmStart.size === 0) {
      break;
    }
  }
  return found;
};
var readBlockRects = ({
  blockIds,
  snapshot,
  pagesContainer,
  scrollRoot
}) => {
  const requests = requestedBlocks(blockIds, snapshot);
  const paintedElements = findPaintedElements(requests, pagesContainer);
  if (paintedElements.size === 0) {
    return new Map;
  }
  const rootRect = scrollRoot.getBoundingClientRect();
  const rects = new Map;
  for (const request of requests) {
    const painted = paintedElements.get(request.blockId);
    if (!painted) {
      continue;
    }
    const rect = painted.element.getBoundingClientRect();
    rects.set(request.blockId, {
      blockId: request.blockId,
      page: painted.page,
      top: rect.top - rootRect.top - scrollRoot.clientTop + scrollRoot.scrollTop,
      left: rect.left - rootRect.left - scrollRoot.clientLeft + scrollRoot.scrollLeft,
      width: rect.width,
      height: rect.height
    });
  }
  return rects;
};
var onPaintedLayoutChange = (pagesContainer, listener) => {
  pagesContainer.addEventListener(PAINTER_PAINTED_EVENT, listener);
  return () => {
    pagesContainer.removeEventListener(PAINTER_PAINTED_EVENT, listener);
  };
};
export {
  onPaintedLayoutChange,
  readBlockRects
};
