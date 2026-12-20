// src/paged-layout/sectionBlockWidths.ts
import { collectSectionConfigs } from "../layout-engine/index.js";
import { hasPageBreakBefore } from "../layout-engine/keep-together.js";
import {
  calculateColumnLefts,
  calculateColumnWidths
} from "../layout-engine/paginator.js";
import {
  physicalColumnRegionIsShared,
  sectionStartAdvanceOf
} from "../layout-engine/section-breaks.js";
function resolvePreBlockPageTransition(block, config) {
  if (!hasPageBreakBefore(block)) {
    return { type: "none" };
  }
  return {
    type: "physicalPage",
    geometry: { pageSize: config.pageSize, margins: config.margins }
  };
}
var SINGLE_COLUMN_LAYOUT = { count: 1, gap: 0 };
function computePerBlockWidths({
  blocks,
  bodyConfig,
  finalConfig
}) {
  return computePerBlockMeasureInputs({
    blocks,
    bodyConfig,
    finalConfig
  }).widths;
}
function computePerBlockMeasureInputs({
  blocks,
  bodyConfig,
  finalConfig
}) {
  const { configs: sectionConfigs, breakIndices } = collectSectionConfigs(blocks, bodyConfig, finalConfig);
  let sectionIdx = 0;
  let columnIndex = 0;
  let measuredSectionIdx = -1;
  let activeColumns = SINGLE_COLUMN_LAYOUT;
  let activeColumnWidths = [];
  let activeContentLefts = [];
  let columnGeometryDirty = true;
  const widths = [];
  const marginTops = [];
  const physicalMarginTops = [];
  const pageHeights = [];
  const pageWidths = [];
  const marginLefts = [];
  const marginRights = [];
  const marginBottoms = [];
  const physicalPageHeights = [];
  const physicalPageWidths = [];
  const physicalMarginLefts = [];
  const physicalMarginRights = [];
  const physicalMarginBottoms = [];
  const contentLefts = [];
  const columnIndices = [];
  const columnCounts = [];
  const sectionAdvances = [];
  const initialConfig = sectionConfigs[0] ?? finalConfig;
  let physicalPageGeometry = {
    pageSize: initialConfig.pageSize,
    margins: initialConfig.margins
  };
  let hasPhysicalPage = false;
  let hasPhysicalPageContent = false;
  for (let i = 0;i < blocks.length; i++) {
    const config = sectionConfigs[sectionIdx] ?? finalConfig;
    const block = blocks[i];
    const preBlockTransition = resolvePreBlockPageTransition(block, config);
    switch (preBlockTransition.type) {
      case "physicalPage":
        physicalPageGeometry = preBlockTransition.geometry;
        hasPhysicalPage = true;
        hasPhysicalPageContent = false;
        columnGeometryDirty = true;
        columnIndex = 0;
        break;
      case "none":
        break;
      default:
    }
    if (measuredSectionIdx !== sectionIdx || columnGeometryDirty) {
      activeColumns = config.columns ?? SINGLE_COLUMN_LAYOUT;
      activeColumnWidths = calculateColumnWidths(physicalPageGeometry.pageSize.w, physicalPageGeometry.margins.left, physicalPageGeometry.margins.right, activeColumns);
      activeContentLefts = calculateColumnLefts(physicalPageGeometry.margins.left, activeColumnWidths, activeColumns);
      measuredSectionIdx = sectionIdx;
      columnGeometryDirty = false;
    }
    widths.push(activeColumnWidths[columnIndex] ?? activeColumnWidths[0] ?? 0);
    contentLefts.push(activeContentLefts[columnIndex] ?? physicalPageGeometry.margins.left);
    columnIndices.push(columnIndex);
    columnCounts.push(activeColumns.count);
    sectionAdvances.push(undefined);
    marginTops.push(config.margins.top);
    physicalMarginTops.push(physicalPageGeometry.margins.top);
    pageHeights.push(config.pageSize.h);
    pageWidths.push(config.pageSize.w);
    marginLefts.push(config.margins.left);
    marginRights.push(config.margins.right);
    marginBottoms.push(config.margins.bottom);
    physicalPageHeights.push(physicalPageGeometry.pageSize.h);
    physicalPageWidths.push(physicalPageGeometry.pageSize.w);
    physicalMarginLefts.push(physicalPageGeometry.margins.left);
    physicalMarginRights.push(physicalPageGeometry.margins.right);
    physicalMarginBottoms.push(physicalPageGeometry.margins.bottom);
    if (sectionIdx < breakIndices.length && i === breakIndices[sectionIdx]) {
      const sectionBreak = block;
      const nextConfig = sectionConfigs[sectionIdx + 1] ?? finalConfig;
      const advance = sectionBreak?.kind === "sectionBreak" ? sectionStartAdvanceOf(sectionBreak.type) : "page";
      const sharesColumnRegion = hasPhysicalPage && advance === "column" && physicalColumnRegionIsShared({ ...physicalPageGeometry, columns: activeColumns }, nextConfig);
      const continuesInNextColumn = sharesColumnRegion && columnIndex + 1 < activeColumns.count;
      const pageSizeIsShared = Math.round(nextConfig.pageSize.w) === Math.round(physicalPageGeometry.pageSize.w) && Math.round(nextConfig.pageSize.h) === Math.round(physicalPageGeometry.pageSize.h);
      let sectionAdvance = "region";
      if (advance === "page" || !pageSizeIsShared || sharesColumnRegion && !continuesInNextColumn) {
        sectionAdvance = "page";
      } else if (continuesInNextColumn) {
        sectionAdvance = "column";
      }
      sectionAdvances[i] = sectionAdvance;
      const sharesPhysicalPage = sectionAdvance === "column" || sectionAdvance === "region" && hasPhysicalPageContent;
      if (!sharesPhysicalPage) {
        physicalPageGeometry = {
          pageSize: nextConfig.pageSize,
          margins: nextConfig.margins
        };
        hasPhysicalPageContent = false;
      }
      if (sectionAdvance === "page") {
        hasPhysicalPage = true;
      }
      columnGeometryDirty = true;
      sectionIdx++;
      columnIndex = sectionAdvance === "column" ? columnIndex + 1 : 0;
    } else if (block.kind === "pageBreak") {
      physicalPageGeometry = {
        pageSize: config.pageSize,
        margins: config.margins
      };
      hasPhysicalPage = true;
      hasPhysicalPageContent = false;
      columnGeometryDirty = true;
      columnIndex = 0;
    } else if (block.kind === "columnBreak") {
      if (columnIndex + 1 >= activeColumns.count) {
        physicalPageGeometry = {
          pageSize: config.pageSize,
          margins: config.margins
        };
        hasPhysicalPageContent = false;
        columnGeometryDirty = true;
      }
      hasPhysicalPage = true;
      columnIndex = (columnIndex + 1) % activeColumns.count;
    } else {
      hasPhysicalPage = true;
      hasPhysicalPageContent = true;
    }
  }
  return {
    widths,
    marginTops,
    pageHeights,
    pageWidths,
    marginLefts,
    marginRights,
    marginBottoms,
    contentLefts,
    columnIndices,
    columnCounts,
    sectionAdvances,
    physicalPageGeometry: {
      pageHeights: physicalPageHeights,
      pageWidths: physicalPageWidths,
      marginTops: physicalMarginTops,
      marginLefts: physicalMarginLefts,
      marginRights: physicalMarginRights,
      marginBottoms: physicalMarginBottoms
    }
  };
}
export {
  computePerBlockMeasureInputs,
  computePerBlockWidths
};
