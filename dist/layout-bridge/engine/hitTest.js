// src/layout-bridge/engine/hitTest.ts
import { getHeaderRowsHeight } from "../../layout-engine/index.js";
import { measuredLineRangeHeight } from "../../layout-engine/lineFlow.js";
import { getTableCellContentWidth } from "../../layout-engine/measure/tableCellFloating.js";
import {
  buildTableCellGrid,
  buildTableCellPlacements,
  getTableCellSpacingInsetsY,
  tableCellShownRowSpan
} from "../../layout-engine/measure/tableCellGrid.js";
import {
  tableFragmentMeasure,
  tablePlacedCellContentBox,
  tableRowsHeight
} from "../../layout-engine/measure/tableFragmentRows.js";
import { resolveTableCellPadding } from "../../layout-engine/types.js";
import { indexBlocksById } from "./blockIndex.js";
function hitTestPage(layout, point) {
  if (layout.pages.length === 0) {
    return null;
  }
  const pageGap = layout.pageGap ?? 0;
  let cursorY = 0;
  let nearestPageIndex = null;
  let nearestDistance = Infinity;
  for (let pageIndex = 0;pageIndex < layout.pages.length; pageIndex++) {
    const page = layout.pages[pageIndex];
    const pageHeight = page.size.h;
    const pageTop = cursorY;
    const pageBottom = pageTop + pageHeight;
    if (point.y >= pageTop && point.y < pageBottom) {
      return { pageIndex, page, pageY: point.y - pageTop };
    }
    const pageCenter = pageTop + pageHeight / 2;
    const distance = Math.abs(point.y - pageCenter);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestPageIndex = pageIndex;
    }
    cursorY = pageBottom + pageGap;
  }
  if (nearestPageIndex !== null) {
    const page = layout.pages[nearestPageIndex];
    const pageTop = getPageTop(layout, nearestPageIndex);
    return {
      pageIndex: nearestPageIndex,
      page,
      pageY: Math.max(0, Math.min(point.y - pageTop, page.size.h))
    };
  }
  return null;
}
function getPageTop(layout, pageIndex) {
  const pageGap = layout.pageGap ?? 0;
  let y = 0;
  for (let i = 0;i < pageIndex && i < layout.pages.length; i++) {
    const page = layout.pages[i];
    const pageHeight = page.size.h;
    y += pageHeight + pageGap;
  }
  return y;
}
function getPageIndexAtY(layout, y) {
  const hit = hitTestPage(layout, { x: 0, y });
  return hit?.pageIndex ?? null;
}
function calculateParagraphFragmentHeight(fragment, measure) {
  return measuredLineRangeHeight(measure.lines, fragment.fromLine, fragment.toLine);
}
function hitTestFragment(pageHit, blocks, measures, pagePoint) {
  const sortedFragments = [...pageHit.page.fragments].toSorted((a, b) => {
    const dy = a.y - b.y;
    if (Math.abs(dy) > 0.5) {
      return dy;
    }
    return a.x - b.x;
  });
  const blockIndices = indexBlocksById(blocks);
  for (const fragment of sortedFragments) {
    const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
    if (blockIndex === -1) {
      continue;
    }
    const block = blocks[blockIndex];
    const measure = measures[blockIndex];
    if (!block || !measure) {
      continue;
    }
    let fragmentHeight;
    if (fragment.kind === "paragraph") {
      if (block.kind !== "paragraph" || measure.kind !== "paragraph") {
        continue;
      }
      fragmentHeight = calculateParagraphFragmentHeight(fragment, measure);
    } else if (fragment.kind === "table") {
      fragmentHeight = fragment.height;
    } else if (fragment.kind === "image") {
      fragmentHeight = fragment.height;
    } else {
      continue;
    }
    const withinX = pagePoint.x >= fragment.x && pagePoint.x <= fragment.x + fragment.width;
    const withinY = pagePoint.y >= fragment.y && pagePoint.y <= fragment.y + fragmentHeight;
    if (withinX && withinY) {
      return {
        fragment,
        block,
        measure,
        pageIndex: pageHit.pageIndex,
        localX: pagePoint.x - fragment.x,
        localY: pagePoint.y - fragment.y
      };
    }
  }
  return null;
}
function hitTestImageFragment(pageHit, blocks, measures, pagePoint) {
  const blockIndices = indexBlocksById(blocks);
  for (const fragment of pageHit.page.fragments) {
    if (fragment.kind !== "image") {
      continue;
    }
    const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
    if (blockIndex === -1) {
      continue;
    }
    const block = blocks[blockIndex];
    const measure = measures[blockIndex];
    if (!block || !measure) {
      continue;
    }
    const withinX = pagePoint.x >= fragment.x && pagePoint.x <= fragment.x + fragment.width;
    const withinY = pagePoint.y >= fragment.y && pagePoint.y <= fragment.y + fragment.height;
    if (withinX && withinY) {
      return {
        fragment,
        block,
        measure,
        pageIndex: pageHit.pageIndex,
        localX: pagePoint.x - fragment.x,
        localY: pagePoint.y - fragment.y
      };
    }
  }
  return null;
}
function hitTestTableCell(pageHit, blocks, measures, pagePoint) {
  const blockIndices = indexBlocksById(blocks);
  for (const fragment of pageHit.page.fragments) {
    if (fragment.kind !== "table") {
      continue;
    }
    const tableFragment = fragment;
    const withinX = pagePoint.x >= tableFragment.x && pagePoint.x <= tableFragment.x + tableFragment.width;
    const withinY = pagePoint.y >= tableFragment.y && pagePoint.y <= tableFragment.y + tableFragment.height;
    if (!withinX || !withinY) {
      continue;
    }
    const blockIndex = blockIndices.get(tableFragment.blockId) ?? -1;
    if (blockIndex === -1) {
      continue;
    }
    const block = blocks[blockIndex];
    const measure = measures[blockIndex];
    if (!block || block.kind !== "table" || !measure || measure.kind !== "table") {
      continue;
    }
    const tableBlock = block;
    const tableMeasure = tableFragmentMeasure({
      fragment: tableFragment,
      block: tableBlock,
      measure
    });
    const localX = pagePoint.x - tableFragment.x;
    const localY = pagePoint.y - tableFragment.y;
    const headerRowCount = tableFragment.headerRowCount ?? 0;
    const headerHeight = headerRowCount > 0 && tableFragment.continuesFromPrev ? getHeaderRowsHeight(tableMeasure, headerRowCount) : 0;
    let rowY = 0;
    let rowIndex = -1;
    if (tableMeasure.rows.length === 0 || tableBlock.rows.length === 0) {
      continue;
    }
    if (headerHeight > 0 && localY < headerHeight) {
      let hdrY = 0;
      for (let h = 0;h < headerRowCount && h < tableMeasure.rows.length; h++) {
        const hdrRowMeasure = tableMeasure.rows[h];
        if (localY >= hdrY && localY < hdrY + hdrRowMeasure.height) {
          rowIndex = h;
          break;
        }
        hdrY += hdrRowMeasure.height;
      }
      if (rowIndex === -1) {
        rowIndex = 0;
      }
    } else {
      const adjustedLocalY = localY - headerHeight + (tableFragment.topClip ?? 0);
      for (let r = tableFragment.fromRow;r < tableFragment.toRow && r < tableMeasure.rows.length; r++) {
        const rowMeasure = tableMeasure.rows[r];
        if (adjustedLocalY >= rowY && adjustedLocalY < rowY + rowMeasure.height) {
          rowIndex = r;
          break;
        }
        rowY += rowMeasure.height;
      }
    }
    if (rowIndex === -1) {
      rowIndex = Math.min(tableFragment.toRow - 1, tableMeasure.rows.length - 1);
      if (rowIndex < tableFragment.fromRow) {
        continue;
      }
    }
    const cellGrid = buildTableCellGrid(tableBlock.rows, tableMeasure.columnWidths.length);
    const cellPlacements = buildTableCellPlacements({
      grid: cellGrid,
      columnWidths: tableMeasure.columnWidths,
      bidi: tableBlock.bidi === true,
      cellSpacing: tableBlock.cellSpacing
    });
    const lowestOriginRow = headerHeight > 0 && rowIndex < headerRowCount ? 0 : tableFragment.fromRow;
    let hit;
    let cellLeft = 0;
    let nearestDistance = Infinity;
    for (const cell of new Set(cellGrid.sourceCellsByRow.get(rowIndex)?.values())) {
      const placement = cellPlacements.get(cell);
      const origin = tableBlock.rows.findIndex((row, r) => r >= lowestOriginRow && row.cells.includes(cell));
      if (!placement || origin < 0 || origin > rowIndex) {
        continue;
      }
      const right = placement.left + placement.width;
      const distance = localX >= placement.left && localX < right ? -1 : Math.min(Math.abs(localX - placement.left), Math.abs(localX - right));
      if (distance < nearestDistance) {
        nearestDistance = distance;
        hit = { cell, rowIndex: origin };
        cellLeft = placement.left;
      }
      if (distance < 0) {
        break;
      }
    }
    if (!hit) {
      continue;
    }
    rowIndex = hit.rowIndex;
    const cell = hit.cell;
    const colIndex = tableBlock.rows[rowIndex]?.cells.indexOf(cell) ?? -1;
    const cellMeasure = tableMeasure.rows[rowIndex]?.cells[colIndex];
    if (!cellMeasure) {
      continue;
    }
    const isClickOnHeader = headerHeight > 0 && rowIndex < headerRowCount;
    const rowTop = isClickOnHeader ? tableRowsHeight(tableMeasure, 0, rowIndex) : headerHeight + tableRowsHeight(tableMeasure, tableFragment.fromRow, rowIndex);
    let cellBlock;
    let cellBlockMeasure;
    if (cell.blocks.length > 0) {
      const firstBlock = cell.blocks[0];
      const firstMeasure = cellMeasure.blocks[0];
      if (firstBlock.kind === "paragraph" && firstMeasure?.kind === "paragraph") {
        cellBlock = firstBlock;
        cellBlockMeasure = firstMeasure;
      }
    }
    const { left: padLeft } = resolveTableCellPadding(cell);
    const cellLocalX = localX - cellLeft - padLeft;
    const cellContentWidth = getTableCellContentWidth(cell, cellMeasure);
    const clipOffset = isClickOnHeader ? 0 : tableFragment.topClip ?? 0;
    const rowSpan = tableCellShownRowSpan({
      cell,
      rowIndex,
      lastRow: isClickOnHeader ? headerRowCount - 1 : tableBlock.rows.length - 1
    });
    const cellSpacing = getTableCellSpacingInsetsY(tableBlock.cellSpacing, rowIndex, rowSpan, tableBlock.rows.length);
    const slotHeight = tableRowsHeight(tableMeasure, rowIndex, rowIndex + rowSpan);
    const { contentTop } = tablePlacedCellContentBox({
      measure: tableMeasure,
      grid: cellGrid,
      cell,
      rowIndex,
      measuredHeight: cellMeasure.height,
      boxHeight: Math.max(0, slotHeight - cellSpacing.top - cellSpacing.bottom),
      bordersSeparated: (tableBlock.cellSpacing ?? 0) > 0
    });
    const cellLocalY = localY - rowTop + clipOffset - cellSpacing.top - contentTop;
    return {
      fragment: tableFragment,
      block: tableBlock,
      measure: tableMeasure,
      pageIndex: pageHit.pageIndex,
      rowIndex,
      colIndex,
      ...cellBlock !== undefined ? { cellBlock } : {},
      ...cellBlockMeasure !== undefined ? { cellMeasure: cellBlockMeasure } : {},
      cellLocalX: Math.max(0, cellLocalX),
      cellContentWidth,
      cellLocalY: Math.max(0, cellLocalY)
    };
  }
  return null;
}
function hitTest(layout, blocks, measures, point) {
  const result = {
    pageHit: null,
    fragmentHit: null,
    tableCellHit: null
  };
  result.pageHit = hitTestPage(layout, point);
  if (!result.pageHit) {
    return result;
  }
  const pageTop = getPageTop(layout, result.pageHit.pageIndex);
  const pagePoint = {
    x: point.x,
    y: point.y - pageTop
  };
  result.fragmentHit = hitTestFragment(result.pageHit, blocks, measures, pagePoint);
  if (result.fragmentHit?.fragment.kind === "table") {
    result.tableCellHit = hitTestTableCell(result.pageHit, blocks, measures, pagePoint);
  }
  return result;
}
function getTotalDocumentHeight(layout) {
  if (layout.pages.length === 0) {
    return 0;
  }
  const pageGap = layout.pageGap ?? 0;
  let height = 0;
  for (let i = 0;i < layout.pages.length; i++) {
    const page = layout.pages[i];
    height += page.size.h;
    if (i < layout.pages.length - 1) {
      height += pageGap;
    }
  }
  return height;
}
function getScrollYForPage(layout, pageIndex) {
  return getPageTop(layout, pageIndex);
}
function getPageBounds(layout, pageIndex) {
  if (pageIndex < 0 || pageIndex >= layout.pages.length) {
    return null;
  }
  const top = getPageTop(layout, pageIndex);
  const page = layout.pages[pageIndex];
  const height = page.size.h;
  return {
    top,
    bottom: top + height
  };
}
function isPointInContentArea(_layout, pageHit, pagePoint) {
  const page = pageHit.page;
  const margins = page.margins;
  const contentLeft = margins.left;
  const contentRight = page.size.w - margins.right;
  const contentTop = margins.top;
  const contentBottom = page.size.h - margins.bottom;
  return pagePoint.x >= contentLeft && pagePoint.x <= contentRight && pagePoint.y >= contentTop && pagePoint.y <= contentBottom;
}
function findNearestFragment(pageHit, blocks, measures, pagePoint) {
  let nearestHit = null;
  let nearestDistance = Infinity;
  const blockIndices = indexBlocksById(blocks);
  for (const fragment of pageHit.page.fragments) {
    const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
    if (blockIndex === -1) {
      continue;
    }
    const block = blocks[blockIndex];
    const measure = measures[blockIndex];
    if (!block || !measure) {
      continue;
    }
    let height;
    if (fragment.kind === "paragraph" && measure.kind === "paragraph") {
      height = calculateParagraphFragmentHeight(fragment, measure);
    } else if (fragment.kind === "table" || fragment.kind === "image") {
      height = fragment.height;
    } else {
      continue;
    }
    const centerX = fragment.x + fragment.width / 2;
    const centerY = fragment.y + height / 2;
    const distance = Math.hypot(pagePoint.x - centerX, pagePoint.y - centerY);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestHit = {
        fragment,
        block,
        measure,
        pageIndex: pageHit.pageIndex,
        localX: Math.max(0, Math.min(pagePoint.x - fragment.x, fragment.width)),
        localY: Math.max(0, Math.min(pagePoint.y - fragment.y, height))
      };
    }
  }
  return nearestHit;
}
export {
  findNearestFragment,
  getPageBounds,
  getPageIndexAtY,
  getPageTop,
  getScrollYForPage,
  getTotalDocumentHeight,
  hitTest,
  hitTestFragment,
  hitTestImageFragment,
  hitTestPage,
  hitTestTableCell,
  isPointInContentArea
};
