// src/layout-engine/paginator.ts
import { panic } from "better-result";
import { columnPictureClipViewportForColumn } from "../utils/paragraphInlineLayout.js";
import {
  collapseParagraphSpacing,
  isAtFollowingColumnStart
} from "./paragraphSpacing.js";
import { DEFAULT_FOOTNOTE_SEPARATOR_BAND } from "./types.js";
var MIN_BODY_COLUMN_HEIGHT = 96 / 72;
var bodyColumnBottom = (pageHeight, { top, bottom }) => Math.max(pageHeight - bottom, top + MIN_BODY_COLUMN_HEIGHT);
var SECTION_START_PLACEMENT = {
  CONTINUOUS: "continuous",
  NEXT_PAGE: "nextPage"
};
var isEmptyCarrier = (fragment) => fragment.kind === "paragraph" && fragment.paginationRole === "empty-carrier";
function calculateColumnWidths(pageWidth, leftMargin, rightMargin, columns) {
  if (columns.widths?.length === columns.count && columns.widths.every((width) => Number.isFinite(width) && width > 0)) {
    return [...columns.widths];
  }
  const contentWidth = pageWidth - leftMargin - rightMargin;
  const totalGaps = (columns.count - 1) * columns.gap;
  const equalWidth = (contentWidth - totalGaps) / columns.count;
  return Array.from({ length: columns.count }, () => equalWidth);
}
var gapAfterColumn = (columns, columnIndex) => columns.gaps?.[columnIndex] ?? columns.gap;
function calculateColumnLefts(leftMargin, columnWidths, columns) {
  const lefts = [];
  let x = leftMargin;
  for (let index = 0;index < columnWidths.length; index++) {
    lefts.push(x);
    x += (columnWidths[index] ?? 0) + gapAfterColumn(columns, index);
  }
  return lefts;
}
function resolveColumnLeft({
  leftMargin,
  columnWidths,
  columns,
  columnIndex
}) {
  let x = leftMargin;
  for (let index = 0;index < columnIndex; index++) {
    x += (columnWidths[index] ?? columnWidths[0] ?? 0) + gapAfterColumn(columns, index);
  }
  return x;
}
function arePageSizesEqual(left, right) {
  return left.w === right.w && left.h === right.h;
}
function areMarginsEqual(left, right) {
  return left.top === right.top && left.right === right.right && left.bottom === right.bottom && left.left === right.left && left.header === right.header && left.footer === right.footer;
}
function createPaginator(options) {
  const separatorBand = options.footnoteSeparator ?? DEFAULT_FOOTNOTE_SEPARATOR_BAND;
  let pageSize = { ...options.pageSize };
  let margins = { ...options.margins };
  let columns = options.columns ?? { count: 1, gap: 0 };
  let pendingPageSize;
  let pendingMargins;
  let currentSectionIndex = 0;
  let currentSectionPageNumber = 0;
  let currentPageNumbering = options.pageNumbering ?? {
    type: "continue"
  };
  let nextLogicalPageNumber = currentPageNumbering.type === "restart" ? currentPageNumbering.start : 1;
  let sectionStart = {
    type: "pending",
    placement: "nextPage"
  };
  let pageTopContinuation;
  const pages = [];
  const states = [];
  const paginationStateByPage = new WeakMap;
  function getContentBottom() {
    return bodyColumnBottom(pageSize.h, margins);
  }
  function getContentHeight() {
    return getContentBottom() - margins.top;
  }
  function getContentWidth() {
    return pageSize.w - margins.left - margins.right;
  }
  function currentPageUsesActiveLayout(state) {
    if (pendingPageSize || pendingMargins) {
      return false;
    }
    return arePageSizesEqual(state.page.size, pageSize) && areMarginsEqual(state.page.margins, getPageMargins(state.page.number, state.page.logicalNumber));
  }
  let columnWidths = calculateColumnWidths(pageSize.w, margins.left, margins.right, columns);
  function recalculateColumnWidths() {
    columnWidths = calculateColumnWidths(pageSize.w, margins.left, margins.right, columns);
  }
  function applyPendingLayout() {
    if (pendingPageSize) {
      pageSize = pendingPageSize;
    }
    if (pendingMargins) {
      margins = pendingMargins;
    }
    pendingPageSize = undefined;
    pendingMargins = undefined;
    recalculateColumnWidths();
  }
  function getPageMargins(pageNumber, logicalPageNumber) {
    const evenMargins = logicalPageNumber % 2 === 0 ? options.sectionEvenPageMargins?.[currentSectionIndex] : undefined;
    const titlePageMargins = currentSectionPageNumber === 1 ? options.sectionFirstPageMargins?.[currentSectionIndex] : undefined;
    let pageMargins;
    if (titlePageMargins) {
      pageMargins = { ...titlePageMargins };
    } else if (pageNumber === 1 && options.firstPageMargins) {
      pageMargins = { ...options.firstPageMargins };
    } else {
      pageMargins = { ...evenMargins ?? margins };
    }
    if (options.mirrorMargins === true && pageNumber % 2 === 0) {
      return {
        ...pageMargins,
        left: pageMargins.right,
        right: pageMargins.left
      };
    }
    return pageMargins;
  }
  let columnRegionTop = margins.top;
  let columnRegionMaxBottom = margins.top;
  function getColumnX(columnIndex) {
    const activeLeftMargin = states.at(-1)?.page.margins.left ?? getPageMargins(1, nextLogicalPageNumber).left;
    return resolveColumnLeft({
      leftMargin: activeLeftMargin,
      columnWidths,
      columns,
      columnIndex
    });
  }
  function getColumnPictureViewport(columnIndex) {
    const state = getCurrentState();
    if (columns.count < 2) {
      return { left: 0, right: state.page.size.w };
    }
    const horizontalColumns = Array.from({ length: columns.count }, (_, index) => ({
      left: getColumnX(index),
      width: columnWidths[index] ?? 0
    }));
    return columnPictureClipViewportForColumn({
      paper: { left: 0, right: state.page.size.w },
      columns: horizontalColumns,
      columnIndex
    });
  }
  function getPagePaginationState(page) {
    const state = paginationStateByPage.get(page);
    if (!state) {
      panic("Paginator: page visibility state is missing");
    }
    return state;
  }
  function materializeCarrierGeometry(state) {
    if (!state) {
      return;
    }
    const paginationState = getPagePaginationState(state.page);
    if (!paginationState.carrierGeometryNeedsMaterialization) {
      return;
    }
    const x = getColumnX(0);
    const width = columnWidths[0] ?? getContentWidth();
    for (const fragment of state.page.fragments) {
      if (!isEmptyCarrier(fragment)) {
        continue;
      }
      fragment.x = x;
      fragment.y = state.topMargin;
      fragment.width = width;
    }
    paginationState.carrierGeometryNeedsMaterialization = false;
  }
  function createNewPage() {
    materializeCarrierGeometry(states.at(-1));
    if (pendingPageSize || pendingMargins) {
      applyPendingLayout();
    }
    const pageNumber = pages.length + 1;
    const logicalNumber = nextLogicalPageNumber;
    nextLogicalPageNumber += 1;
    sectionStart = { type: "placed" };
    currentSectionPageNumber += 1;
    const pageMargins = getPageMargins(pageNumber, logicalNumber);
    const topMargin = pageMargins.top;
    const contentBottom = bodyColumnBottom(pageSize.h, pageMargins);
    const footnoteHeightFloor = options.footnoteReservedHeights?.get(pageNumber) ?? 0;
    const carriedDemand = options.footnoteCarriedHeights?.get(pageNumber) ?? 0;
    const startingFootnoteHeight = Math.max(footnoteHeightFloor, carriedDemand);
    const pageContentBottom = contentBottom - startingFootnoteHeight;
    const page = {
      number: pageNumber,
      logicalNumber,
      ...currentPageNumbering.format === undefined ? {} : { logicalNumberFormat: currentPageNumbering.format },
      fragments: [],
      margins: pageMargins,
      size: { ...pageSize },
      ...startingFootnoteHeight > 0 ? { footnoteReservedHeight: startingFootnoteHeight } : {},
      ...options.footnoteSeparator === undefined ? {} : { footnoteSeparator: options.footnoteSeparator },
      ...columns.count > 1 ? { columns: { ...columns } } : {}
    };
    applySectionMetadata(page);
    const state = {
      page,
      cursorY: topMargin,
      columnIndex: 0,
      topMargin,
      contentBottom: pageContentBottom,
      rawContentBottom: contentBottom,
      footnoteHeight: startingFootnoteHeight,
      footnoteHeightFloor,
      footnoteDemandHeight: carriedDemand,
      trailingSpacing: 0
    };
    paginationStateByPage.set(page, {
      visibleFragmentCount: 0,
      carrierGeometryNeedsMaterialization: false,
      dropsLeadingSpacing: false
    });
    pages.push(page);
    states.push(state);
    columnRegionTop = topMargin;
    columnRegionMaxBottom = topMargin;
    const continuationHeight = pageTopContinuation?.(state, getColumnX(0), columnWidths[0] ?? getContentWidth()) ?? 0;
    if (continuationHeight > 0) {
      state.cursorY += continuationHeight;
      state.topMargin += continuationHeight;
      columnRegionTop = state.topMargin;
      columnRegionMaxBottom = state.topMargin;
    }
    if (options.onNewPage) {
      options.onNewPage(state);
    }
    return state;
  }
  function getCurrentState() {
    if (states.length === 0) {
      return createNewPage();
    }
    const last = states.at(-1);
    if (!last) {
      return createNewPage();
    }
    return last;
  }
  function getAvailableHeight(state) {
    return state.contentBottom - state.cursorY;
  }
  function fits(height, state) {
    const s = state || getCurrentState();
    return getAvailableHeight(s) >= height;
  }
  function advanceColumn(state) {
    if (state.columnIndex < columns.count - 1) {
      columnRegionMaxBottom = Math.max(columnRegionMaxBottom, state.cursorY);
      state.columnIndex += 1;
      state.cursorY = columnRegionTop;
      state.trailingSpacing = 0;
      return state;
    }
    return createNewPage();
  }
  const isAtFollowingColumnTop = (state) => isAtFollowingColumnStart(state.columnIndex, state.cursorY === columnRegionTop);
  const isAtFlowPageTop = (state) => state.columnIndex === 0 && state.cursorY === state.topMargin && getPagePaginationState(state.page).dropsLeadingSpacing;
  const isAtFreshColumnRegion = (state) => isAtFollowingColumnTop(state) || isAtFlowPageTop(state);
  const advanceFlow = (state) => {
    const next = advanceColumn(state);
    if (next.page !== state.page) {
      getPagePaginationState(next.page).dropsLeadingSpacing = true;
    }
    return next;
  };
  function ensureFits(input) {
    let state = getCurrentState();
    const requiredHeight = typeof input === "number" ? input : input.requiredHeight;
    const safeHeight = Number.isFinite(requiredHeight) && requiredHeight > 0 ? requiredHeight : 0;
    const freshColumnHeight = typeof input === "number" ? undefined : input.freshColumnHeight;
    const safeFreshColumnHeight = freshColumnHeight !== undefined && Number.isFinite(freshColumnHeight) && freshColumnHeight > 0 ? freshColumnHeight : safeHeight;
    let heightToFit = isAtFreshColumnRegion(state) ? safeFreshColumnHeight : safeHeight;
    while (!fits(heightToFit, state)) {
      const columnCapacity = state.contentBottom - columnRegionTop;
      if (heightToFit > columnCapacity) {
        if (state.columnIndex < columns.count - 1 && safeFreshColumnHeight <= columnCapacity) {
          state = advanceFlow(state);
          heightToFit = safeFreshColumnHeight;
          continue;
        }
        if (columnRegionTop > state.topMargin) {
          return forcePageBreak({ dropsLeadingSpacing: true });
        }
        if (state.cursorY !== state.topMargin) {
          state = advanceFlow(state);
        }
        return state;
      }
      state = advanceFlow(state);
      heightToFit = isAtFreshColumnRegion(state) ? safeFreshColumnHeight : safeHeight;
    }
    return state;
  }
  function addFragment(fragment, height, spaceBefore = 0, spaceAfter = 0) {
    const initialState = getCurrentState();
    const initialColumnIndex = initialState.columnIndex;
    const effectiveSpaceBefore = collapseParagraphSpacing({
      before: spaceBefore,
      after: initialState.trailingSpacing
    });
    const totalHeight = effectiveSpaceBefore + height;
    const state = ensureFits({
      requiredHeight: totalHeight,
      freshColumnHeight: height
    });
    const isSameFlowRegion = state === initialState && state.columnIndex === initialColumnIndex;
    let actualSpaceBefore = isSameFlowRegion ? effectiveSpaceBefore : spaceBefore;
    if (isAtFollowingColumnTop(state) || fragment.kind === "paragraph" && isAtFlowPageTop(state)) {
      actualSpaceBefore = 0;
    }
    const x = getColumnX(state.columnIndex);
    const y = state.cursorY + actualSpaceBefore;
    fragment.x = x;
    fragment.y = y;
    if (fragment.kind === "paragraph") {
      fragment.inlinePictureViewport = getColumnPictureViewport(state.columnIndex);
    }
    commitFragment(state, fragment);
    state.cursorY = y + height;
    state.trailingSpacing = spaceAfter;
    return { state, x, y };
  }
  function consumeSharedSectionPage(state) {
    if (sectionStart.type !== "pending" || sectionStart.placement !== "continuous" || state.page.sectionIndex === currentSectionIndex) {
      return;
    }
    if (currentPageNumbering.type === "restart") {
      nextLogicalPageNumber = currentPageNumbering.start + 1;
    }
    currentSectionPageNumber = 1;
    sectionStart = { type: "placed" };
  }
  function commitFragment(state, fragment) {
    consumeSharedSectionPage(state);
    const paginationState = getPagePaginationState(state.page);
    if (!isEmptyCarrier(fragment)) {
      materializeCarrierGeometry(state);
      paginationState.visibleFragmentCount += 1;
    }
    const fragments = state.page.fragments;
    fragments.push(fragment);
  }
  function addUnflowedFragment(fragment) {
    const state = getCurrentState();
    if (fragment.kind === "paragraph" && fragment.inlinePictureViewport === undefined) {
      fragment.inlinePictureViewport = {
        left: fragment.x,
        right: fragment.x + fragment.width
      };
    }
    commitFragment(state, fragment);
    return state;
  }
  function addFootnoteHeight(additionalHeight, footnoteIds) {
    if (!Number.isFinite(additionalHeight) || additionalHeight <= 0) {
      return;
    }
    const state = getCurrentState();
    const separatorOverhead = state.footnoteDemandHeight === 0 ? separatorBand.height : 0;
    state.footnoteDemandHeight += additionalHeight + separatorOverhead;
    state.footnoteHeight = Math.max(state.footnoteHeightFloor, state.footnoteDemandHeight);
    state.contentBottom = state.rawContentBottom - state.footnoteHeight;
    state.page.footnoteReservedHeight = state.footnoteHeight;
    if (footnoteIds && footnoteIds.length > 0) {
      const existing = state.page.footnoteIds ?? [];
      for (const id of footnoteIds) {
        if (!existing.includes(id)) {
          existing.push(id);
        }
      }
      state.page.footnoteIds = existing;
    }
  }
  function markPageOpening(state, breakOptions) {
    getPagePaginationState(state.page).dropsLeadingSpacing = breakOptions.dropsLeadingSpacing === true;
    return state;
  }
  function forcePageBreak(breakOptions = {}) {
    const current = states.at(-1);
    if (current?.page.fragments.length) {
      consumeSharedSectionPage(current);
    }
    if (breakOptions.coalesceBlankPage && current && getPagePaginationState(current.page).visibleFragmentCount === 0 && current.cursorY === current.topMargin) {
      if (current.page.sectionIndex !== currentSectionIndex) {
        retargetCurrentBlankPage();
        return markPageOpening(current, breakOptions);
      }
      if (currentPageUsesActiveLayout(current)) {
        return markPageOpening(current, breakOptions);
      }
    }
    return markPageOpening(createNewPage(), breakOptions);
  }
  function coalescePageBreak() {
    const state = getCurrentState();
    consumeSharedSectionPage(state);
    const previousMargins = state.page.margins;
    const logicalNumber = nextLogicalPageNumber;
    nextLogicalPageNumber += 1;
    currentSectionPageNumber += 1;
    state.page.logicalNumber = logicalNumber;
    if (currentPageNumbering.format === undefined) {
      delete state.page.logicalNumberFormat;
    } else {
      state.page.logicalNumberFormat = currentPageNumbering.format;
    }
    applySectionMetadata(state.page);
    const pageMargins = getPageMargins(state.page.number, logicalNumber);
    const xDelta = pageMargins.left - previousMargins.left;
    const yDelta = pageMargins.top - previousMargins.top;
    const paginationState = getPagePaginationState(state.page);
    if (paginationState.visibleFragmentCount === 0) {
      paginationState.carrierGeometryNeedsMaterialization = state.page.fragments.length > 0;
    } else {
      for (const fragment of state.page.fragments) {
        fragment.x += xDelta;
        fragment.y += yDelta;
      }
    }
    state.page.margins = pageMargins;
    state.topMargin = pageMargins.top;
    state.cursorY += yDelta;
    state.rawContentBottom = bodyColumnBottom(pageSize.h, pageMargins);
    state.contentBottom = state.rawContentBottom - state.footnoteHeight;
    columnRegionTop += yDelta;
    columnRegionMaxBottom += yDelta;
    return state;
  }
  function retargetCurrentBlankPage() {
    const current = states.at(-1);
    if (!current || getPagePaginationState(current.page).visibleFragmentCount > 0 || current.cursorY !== current.topMargin) {
      return false;
    }
    if (pendingPageSize || pendingMargins) {
      applyPendingLayout();
    }
    retargetSectionMetadata(current.page);
    const pageMargins = getPageMargins(current.page.number, current.page.logicalNumber);
    const topMargin = pageMargins.top;
    const rawContentBottom = bodyColumnBottom(pageSize.h, pageMargins);
    const footnoteHeightFloor = options.footnoteReservedHeights?.get(current.page.number) ?? 0;
    const carriedDemand = options.footnoteCarriedHeights?.get(current.page.number) ?? 0;
    const startingFootnoteHeight = Math.max(footnoteHeightFloor, carriedDemand);
    current.page.size = { ...pageSize };
    current.page.margins = pageMargins;
    if (startingFootnoteHeight > 0) {
      current.page.footnoteReservedHeight = startingFootnoteHeight;
    } else {
      delete current.page.footnoteReservedHeight;
    }
    if (columns.count > 1) {
      current.page.columns = { ...columns };
    } else {
      delete current.page.columns;
    }
    current.topMargin = topMargin;
    current.cursorY = topMargin;
    getPagePaginationState(current.page).carrierGeometryNeedsMaterialization = current.page.fragments.length > 0;
    current.columnIndex = 0;
    current.rawContentBottom = rawContentBottom;
    current.footnoteHeight = startingFootnoteHeight;
    current.footnoteHeightFloor = footnoteHeightFloor;
    current.footnoteDemandHeight = carriedDemand;
    current.contentBottom = rawContentBottom - startingFootnoteHeight;
    current.trailingSpacing = 0;
    columnRegionTop = topMargin;
    return true;
  }
  function forceColumnBreak() {
    const state = getCurrentState();
    return advanceFlow(state);
  }
  function updateColumns(newColumns) {
    const previousColumnCount = columns.count;
    const state = getCurrentState();
    const previousRegionBottom = Math.max(columnRegionMaxBottom, state.cursorY);
    columns = newColumns;
    recalculateColumnWidths();
    if (columns.count > 1) {
      state.page.columns = { ...columns };
    } else {
      delete state.page.columns;
    }
    state.contentBottom = state.rawContentBottom - state.footnoteHeight;
    if (previousColumnCount > 1) {
      state.cursorY = previousRegionBottom;
    }
    columnRegionTop = state.cursorY;
    columnRegionMaxBottom = state.cursorY;
    state.columnIndex = 0;
  }
  function updatePageLayout(newPageSize, newMargins, applyImmediately = true) {
    if (!applyImmediately) {
      pendingPageSize = newPageSize ? { ...newPageSize } : pendingPageSize;
      pendingMargins = newMargins ? { ...newMargins } : pendingMargins;
      return;
    }
    if (newPageSize) {
      pageSize = { ...newPageSize };
    }
    if (newMargins) {
      margins = { ...newMargins };
    }
    recalculateColumnWidths();
    pendingPageSize = undefined;
    pendingMargins = undefined;
  }
  function startSection({
    sectionIndex,
    pageNumbering = { type: "continue" },
    placement = SECTION_START_PLACEMENT.NEXT_PAGE
  }) {
    currentSectionIndex = sectionIndex;
    currentSectionPageNumber = 0;
    currentPageNumbering = pageNumbering;
    sectionStart = { type: "pending", placement };
    if (pageNumbering.type === "restart") {
      nextLogicalPageNumber = pageNumbering.start;
    }
  }
  function retargetSectionMetadata(page) {
    currentSectionPageNumber = 1;
    if (sectionStart.type === "pending" && currentPageNumbering.type === "restart") {
      page.logicalNumber = currentPageNumbering.start;
      nextLogicalPageNumber = currentPageNumbering.start + 1;
    }
    sectionStart = { type: "placed" };
    if (currentPageNumbering.format === undefined) {
      delete page.logicalNumberFormat;
    } else {
      page.logicalNumberFormat = currentPageNumbering.format;
    }
    applySectionMetadata(page);
  }
  function applySectionMetadata(page) {
    page.sectionIndex = currentSectionIndex;
    page.sectionPageNumber = currentSectionPageNumber;
    const refs = options.sectionHeaderFooterRefs?.[currentSectionIndex];
    if (refs) {
      page.headerFooterRefs = refs;
    } else {
      delete page.headerFooterRefs;
    }
  }
  return {
    get pages() {
      materializeCarrierGeometry(states.at(-1));
      return pages;
    },
    states,
    get columnWidth() {
      const columnIndex = states.at(-1)?.columnIndex ?? 0;
      return columnWidths[columnIndex] ?? columnWidths[0] ?? getContentWidth();
    },
    footnoteSeparatorHeight: separatorBand.height,
    get columns() {
      return { ...columns };
    },
    getCurrentState,
    getAvailableHeight: () => getAvailableHeight(getCurrentState()),
    getContentHeight,
    getContentWidth,
    fits: (height) => fits(height),
    ensureFits,
    isAtFreshColumnRegion: () => {
      const state = getCurrentState();
      return isAtFreshColumnRegion(state);
    },
    addFragment,
    addUnflowedFragment,
    addFootnoteHeight,
    forcePageBreak,
    coalescePageBreak,
    retargetCurrentBlankPage,
    forceColumnBreak,
    getColumnX,
    updateColumns,
    updatePageLayout,
    startSection,
    setPageTopContinuation: (continuation) => {
      pageTopContinuation = continuation;
    }
  };
}
export {
  MIN_BODY_COLUMN_HEIGHT,
  SECTION_START_PLACEMENT,
  calculateColumnLefts,
  calculateColumnWidths,
  createPaginator,
  resolveColumnLeft
};
