// src/layout-engine/section-breaks.ts
import { panic } from "better-result";
var DEFAULT_COLUMNS = { count: 1, gap: 0 };
var DEFAULT_SECTION_BREAK_TYPE = "nextPage";
function normalizeSectionBreakType(sectionStart) {
  switch (sectionStart) {
    case undefined:
      return DEFAULT_SECTION_BREAK_TYPE;
    case "nextPage":
    case "nextColumn":
    case "continuous":
    case "evenPage":
    case "oddPage":
      return sectionStart;
    default:
      return panic(`Section break: "${String(sectionStart)}" is not an ST_SectionMark member`);
  }
}
var SECTION_START_ADVANCE = {
  nextPage: "page",
  evenPage: "page",
  oddPage: "page",
  nextColumn: "column",
  continuous: "region"
};
var sectionStartAdvanceOf = (sectionStart) => SECTION_START_ADVANCE[normalizeSectionBreakType(sectionStart)];
var sameTrack = (left, right) => left === undefined || right === undefined ? left === right : left.length === right.length && left.every((value, index) => value === right[index]);
var columnRegionIsShared = (active, next) => active.count > 1 && next !== undefined && next.count === active.count && next.gap === active.gap && sameTrack(active.widths, next.widths) && sameTrack(active.gaps, next.gaps);
var physicalColumnRegionIsShared = (active, next) => Math.round(active.pageSize.w) === Math.round(next.pageSize.w) && Math.round(active.pageSize.h) === Math.round(next.pageSize.h) && active.margins.top === next.margins.top && active.margins.right === next.margins.right && active.margins.bottom === next.margins.bottom && active.margins.left === next.margins.left && columnRegionIsShared(active.columns, next.columns);
function createInitialSectionState(margins, pageSize, columns) {
  return {
    activeTopMargin: margins.top,
    activeBottomMargin: margins.bottom,
    activeLeftMargin: margins.left,
    activeRightMargin: margins.right,
    pendingTopMargin: null,
    pendingBottomMargin: null,
    pendingLeftMargin: null,
    pendingRightMargin: null,
    activePageSize: { ...pageSize },
    pendingPageSize: null,
    activeColumns: columns ? { ...columns } : { ...DEFAULT_COLUMNS },
    pendingColumns: null,
    activeOrientation: null,
    pendingOrientation: null,
    hasAnyPages: false
  };
}
function isColumnsChanging(newColumns, activeColumns) {
  if (newColumns) {
    return newColumns.count !== activeColumns.count || newColumns.gap !== activeColumns.gap;
  }
  return activeColumns.count > 1;
}
function getColumnConfig(columns) {
  return columns ? { count: columns.count, gap: columns.gap } : { ...DEFAULT_COLUMNS };
}
function scheduleSectionBreak(block, state, _baseMargins) {
  const next = { ...state };
  const sectionType = normalizeSectionBreakType(block.type);
  const sectionMargins = block.margins;
  const sectionPageSize = block.pageSize;
  const sectionOrientation = block.orientation;
  if (sectionMargins) {
    if (typeof sectionMargins.top === "number") {
      next.pendingTopMargin = Math.max(0, sectionMargins.top);
    }
    if (typeof sectionMargins.bottom === "number") {
      next.pendingBottomMargin = Math.max(0, sectionMargins.bottom);
    }
    if (typeof sectionMargins.left === "number") {
      next.pendingLeftMargin = Math.max(0, sectionMargins.left);
    }
    if (typeof sectionMargins.right === "number") {
      next.pendingRightMargin = Math.max(0, sectionMargins.right);
    }
  }
  if (sectionPageSize) {
    next.pendingPageSize = { w: sectionPageSize.w, h: sectionPageSize.h };
  }
  if (sectionOrientation) {
    next.pendingOrientation = sectionOrientation;
  }
  const columnsChanging = isColumnsChanging(undefined, next.activeColumns);
  switch (sectionType) {
    case "nextPage":
      next.pendingColumns = getColumnConfig();
      return {
        decision: { forcePageBreak: true, forceMidPageRegion: false },
        state: next
      };
    case "evenPage":
      next.pendingColumns = getColumnConfig();
      return {
        decision: {
          forcePageBreak: true,
          forceMidPageRegion: false,
          requiredParity: "even"
        },
        state: next
      };
    case "oddPage":
      next.pendingColumns = getColumnConfig();
      return {
        decision: {
          forcePageBreak: true,
          forceMidPageRegion: false,
          requiredParity: "odd"
        },
        state: next
      };
    case "nextColumn":
    case "continuous":
      if (columnsChanging) {
        next.pendingColumns = getColumnConfig();
        return {
          decision: { forcePageBreak: false, forceMidPageRegion: true },
          state: next
        };
      }
      return {
        decision: { forcePageBreak: false, forceMidPageRegion: false },
        state: next
      };
  }
}
function applyPendingToActive(state) {
  const next = { ...state };
  if (next.pendingTopMargin !== null) {
    next.activeTopMargin = next.pendingTopMargin;
    next.pendingTopMargin = null;
  }
  if (next.pendingBottomMargin !== null) {
    next.activeBottomMargin = next.pendingBottomMargin;
    next.pendingBottomMargin = null;
  }
  if (next.pendingLeftMargin !== null) {
    next.activeLeftMargin = next.pendingLeftMargin;
    next.pendingLeftMargin = null;
  }
  if (next.pendingRightMargin !== null) {
    next.activeRightMargin = next.pendingRightMargin;
    next.pendingRightMargin = null;
  }
  if (next.pendingPageSize !== null) {
    next.activePageSize = next.pendingPageSize;
    next.pendingPageSize = null;
  }
  if (next.pendingColumns !== null) {
    next.activeColumns = next.pendingColumns;
    next.pendingColumns = null;
  }
  if (next.pendingOrientation !== null) {
    next.activeOrientation = next.pendingOrientation;
    next.pendingOrientation = null;
  }
  return next;
}
function getEffectiveMargins(state) {
  return {
    top: state.pendingTopMargin ?? state.activeTopMargin,
    bottom: state.pendingBottomMargin ?? state.activeBottomMargin,
    left: state.pendingLeftMargin ?? state.activeLeftMargin,
    right: state.pendingRightMargin ?? state.activeRightMargin
  };
}
function getEffectivePageSize(state) {
  return state.pendingPageSize ?? state.activePageSize;
}
function getEffectiveColumns(state) {
  return state.pendingColumns ?? state.activeColumns;
}
export {
  DEFAULT_SECTION_BREAK_TYPE,
  applyPendingToActive,
  columnRegionIsShared,
  createInitialSectionState,
  getEffectiveColumns,
  getEffectiveMargins,
  getEffectivePageSize,
  normalizeSectionBreakType,
  physicalColumnRegionIsShared,
  scheduleSectionBreak,
  sectionStartAdvanceOf
};
