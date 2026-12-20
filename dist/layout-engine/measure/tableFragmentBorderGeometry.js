// src/layout-engine/measure/tableFragmentBorderGeometry.ts
import { paintsCssBorder } from "../../utils/borderCss.js";
import {
  buildTableCellGrid,
  buildTableCellPlacements,
  effectiveCellBottomBorder
} from "./tableCellGrid.js";
import {
  tableFragmentRowClips
} from "./tableFragmentRows.js";
var isVisible = (border) => border !== undefined && paintsCssBorder(border.style);
var tableFragmentBottomBorders = ({
  fragment,
  block,
  measure,
  placements: suppliedPlacements
}) => {
  if (fragment.continuesOnNext !== true || fragment.bottomClip === undefined)
    return [];
  const cutRow = fragment.fromRow + (tableFragmentRowClips(fragment, measure)?.findLastIndex((clip) => clip.bottom > 0) ?? 0);
  const cutCells = block.rows.slice(fragment.fromRow, cutRow + 1).flatMap((row, index) => row.cells.filter((cell) => fragment.fromRow + index + Math.max(1, cell.rowSpan ?? 1) > cutRow));
  if (cutCells.length === 0)
    return [];
  const placements = suppliedPlacements ?? buildTableCellPlacements({
    grid: buildTableCellGrid(block.rows, measure.columnWidths.length),
    columnWidths: measure.columnWidths,
    bidi: block.bidi === true,
    cellSpacing: block.cellSpacing
  });
  return cutCells.flatMap((cell) => {
    const placement = placements.get(cell);
    const border = effectiveCellBottomBorder(cell);
    return placement && isVisible(border) ? [{ left: placement.left, width: placement.width, border }] : [];
  });
};
export {
  tableFragmentBottomBorders
};
