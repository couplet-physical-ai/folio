// src/layout-engine/measure/tableFragmentRows.ts
import { panic } from "better-result";
import {
  tableCellContentBox
} from "./tableCellContentBox.js";
import {
  NO_TABLE_CELL_GAPS
} from "./tableCellFlow.js";
import {
  getSourceCellColumn,
  getTableCellBorderInsets,
  tableRowsAboveInFlow
} from "./tableCellGrid.js";
import { bandFromOrigin } from "./tableVisibleBand.js";
var pagePlacedRows = /* @__PURE__ */ Symbol("tablePagePlacedRows");
var nestedPlacedRows = /* @__PURE__ */ Symbol("tableNestedPlacedRows");
var NO_NESTED_OPENINGS = new Map;
var openedRows = ({
  block,
  measure,
  opening
}) => {
  const placed = new Map((opening?.rows ?? []).map(({ rowIndex, height }) => [rowIndex, height]));
  const gaps = new Map;
  for (const gap of opening?.gaps ?? []) {
    const key = `${String(gap.rowIndex)}:${String(gap.cellIndex)}`;
    gaps.set(key, [...gaps.get(key) ?? [], gap]);
  }
  const rows = measure.rows.map((row, rowIndex) => {
    const height = placed.get(rowIndex) ?? row.height;
    const cells = row.cells.map((cell, cellIndex) => gappedCell(cell, gaps.get(`${String(rowIndex)}:${String(cellIndex)}`)));
    return { ...row, height, cells };
  });
  return {
    ...measure,
    rows,
    totalHeight: rows.reduce((total, row, rowIndex) => total + row.height - (measure.rows[rowIndex]?.height ?? 0), measure.totalHeight),
    rowsAboveInFlow: tableRowsAboveInFlow(block.rows)
  };
};
var nestedTableMeasure = (options) => ({
  ...openedRows(options),
  placement: "nested",
  opening: options.opening,
  [nestedPlacedRows]: true
});
var openedTableMeasure = (options) => ({
  ...openedRows(options),
  placement: "page",
  opening: options.opening,
  [pagePlacedRows]: true
});
var gappedParagraph = (measure, line, by) => measure.kind === "paragraph" && line > 0 ? {
  ...measure,
  lines: measure.lines.map((measured, index) => index === line ? {
    ...measured,
    floatSkipBefore: (measured.floatSkipBefore ?? 0) + by
  } : measured),
  totalHeight: measure.totalHeight + by
} : panic("a line gap sits before a paragraph's line after its first");
var gappedCell = (cell, gaps) => {
  if (gaps === undefined) {
    return { ...cell, gaps: NO_TABLE_CELL_GAPS };
  }
  let blocks = cell.blocks;
  const blockGaps = new Map;
  const lineGaps = new Map;
  let height = cell.height;
  for (const { anchor, by } of gaps) {
    height += by;
    switch (anchor.kind) {
      case "line": {
        blocks = blocks.map((measure, index) => index === anchor.block ? gappedParagraph(measure, anchor.line, by) : measure);
        const lines = new Map(lineGaps.get(anchor.block) ?? []);
        lines.set(anchor.line, (lines.get(anchor.line) ?? 0) + by);
        lineGaps.set(anchor.block, lines);
        break;
      }
      case "block":
        blockGaps.set(anchor.block, (blockGaps.get(anchor.block) ?? 0) + by);
        break;
      case "end":
        break;
      default:
        return panic("unhandled table gap anchor");
    }
  }
  return {
    ...cell,
    blocks,
    height,
    gaps: { blocks: blockGaps, lines: lineGaps }
  };
};
var tableFragmentMeasure = ({
  fragment,
  block,
  measure
}) => openedTableMeasure({ block, measure, opening: fragment.opening });
var tablePlacedCellAbove = ({
  measure,
  rowIndex,
  column
}) => [
  ...measure.opening?.cells ?? [],
  ...measure.opening?.cellsAbove ?? []
].find((cell) => cell.rowIndex === rowIndex && cell.column === column)?.rowAbove ?? measure.rowsAboveInFlow[rowIndex] ?? panic(`table row ${String(rowIndex)} is outside the placed table`);
var tablePlacedCellContentBox = ({
  measure,
  grid,
  cell,
  rowIndex,
  measuredHeight,
  boxHeight,
  bordersSeparated
}) => {
  const placed = {
    measure,
    rowIndex,
    column: getSourceCellColumn(grid, cell) ?? panic("table cell content box: the cell is not in the grid")
  };
  return tableCellContentBox({
    cell,
    measuredHeight,
    boxHeight,
    insets: getTableCellBorderInsets({
      grid,
      cell,
      rowAbove: tablePlacedCellAbove(placed),
      bordersSeparated
    })
  });
};
var tableRowsHeight = (measure, fromRow, toRow) => {
  let height = 0;
  for (let r = fromRow;r < Math.min(toRow, measure.rows.length); r++) {
    height += measure.rows[r]?.height ?? 0;
  }
  return height;
};
function tableFragmentRowClips(fragment, measure) {
  const { fromRow, toRow, topClip, bottomClip, cellLineBand } = fragment;
  if (topClip === undefined && bottomClip === undefined) {
    return;
  }
  const band = {
    top: topClip ?? 0,
    bottom: bottomClip ?? tableRowsHeight(measure, fromRow, toRow)
  };
  const clips = [];
  for (let r = fromRow;r < toRow; r++) {
    const offset = tableRowsHeight(measure, fromRow, r);
    const cells = cellLineBand?.rows[r - fromRow];
    clips.push({
      ...bandFromOrigin(band, offset),
      ...cells && {
        cells: cells.map((cell) => bandFromOrigin(cell, offset))
      }
    });
  }
  return clips;
}
export {
  NO_NESTED_OPENINGS,
  nestedTableMeasure,
  openedTableMeasure,
  tableFragmentMeasure,
  tableFragmentRowClips,
  tablePlacedCellAbove,
  tablePlacedCellContentBox,
  tableRowsHeight
};
