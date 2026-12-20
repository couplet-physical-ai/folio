// src/layout-engine/measure/tableVisibleBand.ts
import { panic } from "better-result";
import { isFloatingImageRun, isFloatingTextBoxBlock } from "../types.js";
var bandFromOrigin = (band, origin) => ({
  top: band.top - origin,
  bottom: band.bottom - origin
});
var intersectBands = (band, clip) => {
  const top = Math.max(band.top, clip.top);
  return { top, bottom: Math.max(top, Math.min(band.bottom, clip.bottom)) };
};
var BAND_EDGE_TOLERANCE_PX = 0.0001;
var isOutsideBand = (band, top, bottom) => band !== undefined && (bottom <= band.top + BAND_EDGE_TOLERANCE_PX || top >= band.bottom - BAND_EDGE_TOLERANCE_PX);
var isTextOutsideBand = (band, top, bottom) => band.bottom <= band.top + BAND_EDGE_TOLERANCE_PX || isOutsideBand(band, top, bottom);
var tableRowPaintBottom = (row, rowIndex, rowTops) => {
  let widestSpan = 1;
  for (const cell of row.cells) {
    widestSpan = Math.max(widestSpan, cell.rowSpan ?? 1);
  }
  const lastTop = rowTops.length - 1;
  return rowTops[Math.min(lastTop, rowIndex + widestSpan)] ?? 0;
};
var repeatedHeaderRowTops = (rowTops, headerRowCount) => {
  const headerBottom = rowTops[headerRowCount] ?? panic(`table header of ${String(headerRowCount)} rows is outside the rows`);
  return rowTops.map((top) => Math.min(top, headerBottom));
};
var cellFloatsOwnContent = (cell) => cell.blocks.some((cellBlock) => cellBlock.kind === "textBox" && isFloatingTextBoxBlock(cellBlock) || cellBlock.kind === "paragraph" && cellBlock.runs.some((run) => run.kind === "image" && isFloatingImageRun(run)));
function tableHasFloatingCellContent(block) {
  return block.rows.some((row) => row.cells.some((cell) => cellFloatsOwnContent(cell) || cell.blocks.some((cellBlock) => cellBlock.kind === "table" && tableHasFloatingCellContent(cellBlock))));
}
export {
  bandFromOrigin,
  intersectBands,
  isOutsideBand,
  isTextOutsideBand,
  repeatedHeaderRowTops,
  tableHasFloatingCellContent,
  tableRowPaintBottom
};
