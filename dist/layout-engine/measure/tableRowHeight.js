// src/layout-engine/measure/tableRowHeight.ts
import { panic } from "better-result";
import { paintsCssBorder } from "../../utils/borderCss.js";
import { BREAK_OFFSET_EPSILON } from "../tableRowBreak.js";
import {
  resolveTableCellPadding
} from "../types.js";
import { tableCellEdgeInset } from "./tableBorderBands.js";
import {
  effectiveCellBottomBorder,
  effectiveCellTopBorder,
  getTableCellBorderInsets
} from "./tableCellGrid.js";
import {
  tablePlacedCellAbove
} from "./tableFragmentRows.js";
var statedHeight = (height) => height === 0 || Number.isNaN(height) ? undefined : height;
var exactTableRowHeight = (row) => row?.heightRule === "exact" ? statedHeight(row.height) : undefined;
var tableRowBaseHeight = ({
  row,
  cells,
  sourceCells,
  insets
}) => {
  let tallest = 0;
  let widestInsets = 0;
  for (const [index, cell] of cells.entries()) {
    const source = sourceCells[index];
    if (Math.trunc(source?.rowSpan ?? 1) > 1) {
      continue;
    }
    const { top: padTop, bottom: padBottom } = resolveTableCellPadding(source);
    const bands = insets(source);
    tallest = Math.max(tallest, cell.height + bands.top + bands.bottom);
    widestInsets = Math.max(widestInsets, padTop + padBottom + bands.top + bands.bottom);
  }
  const stated = statedHeight(row?.height);
  if (stated === undefined) {
    return { height: tallest, source: "content" };
  }
  const minimum = stated + widestInsets;
  return minimum > tallest ? { height: minimum, source: stated > 0 ? "minimum" : "content" } : { height: tallest, source: "content" };
};
var exactRowBorderDrop = (block, rowIndex, grid) => {
  if (rowIndex <= 0 || (block.cellSpacing ?? 0) > 0) {
    return 0;
  }
  const row = block.rows[rowIndex];
  if (!row || row.hidden || row.cells.some((cell) => {
    const top = effectiveCellTopBorder(cell);
    return top !== undefined && paintsCssBorder(top.style);
  })) {
    return 0;
  }
  let prevRowIndex = rowIndex - 1;
  while (prevRowIndex >= 0 && block.rows[prevRowIndex]?.hidden) {
    prevRowIndex -= 1;
  }
  const prevRowCells = grid.sourceCellsByRow.get(prevRowIndex);
  if (!prevRowCells) {
    return 0;
  }
  let maxBottomWidth = 0;
  for (const cell of new Set(prevRowCells.values())) {
    const bottom = effectiveCellBottomBorder(cell);
    if (bottom !== undefined && paintsCssBorder(bottom.style)) {
      maxBottomWidth = Math.max(maxBottomWidth, tableCellEdgeInset(bottom));
    }
  }
  return maxBottomWidth;
};
var tableFragmentOpening = ({
  block,
  measure,
  grid,
  rowIndex,
  cells: openedCells,
  exactBand
}) => {
  const row = block.rows[rowIndex];
  const heights = new Map;
  const heightOf = (index) => heights.get(index) ?? measure.rows[index]?.height ?? 0;
  const placed = () => [...heights].map(([index, height]) => ({ rowIndex: index, height }));
  if (!row || row.hidden || (block.cellSpacing ?? 0) > 0) {
    return placed();
  }
  const columnOf = (cell) => cell === undefined ? panic("table opening: a measured cell has no source cell") : grid.sourceColumnsByCell.get(cell) ?? panic("table opening: the cell is not in the grid");
  const openingOf = (cell) => openedCells.find((opened) => opened.column === columnOf(cell));
  const opened = (cell) => getTableCellBorderInsets({
    grid,
    cell,
    rowAbove: openingOf(cell)?.rowAbove ?? tablePlacedCellAbove({ measure, rowIndex, column: columnOf(cell) }),
    bordersSeparated: false
  });
  const measured = heightOf(rowIndex);
  const cells = measure.rows[rowIndex]?.cells ?? [];
  if (exactTableRowHeight(row) !== undefined) {
    const drop = exactBand === "drops" && row.cells.every((cell) => openingOf(cell)?.rowAbove.kind === "opensFragment") ? exactRowBorderDrop(block, rowIndex, grid) : 0;
    if (drop > 0 && measured - drop > BREAK_OFFSET_EPSILON) {
      heights.set(rowIndex, measured - drop);
    }
  } else {
    const base = tableRowBaseHeight({
      row,
      cells,
      sourceCells: row.cells,
      insets: opened
    }).height;
    if (base > measured) {
      heights.set(rowIndex, base);
    }
  }
  const merged = row.cells.flatMap((cell, index) => {
    const span = Math.trunc(cell.rowSpan ?? 1);
    if (span <= 1 || openingOf(cell) === undefined) {
      return [];
    }
    const spanEnd = Math.min(block.rows.length, rowIndex + span);
    const target = block.rows.slice(rowIndex, spanEnd).findLastIndex((spanned) => !spanned.hidden && exactTableRowHeight(spanned) === undefined);
    return target < 0 ? [] : [{ cell, index, spanEnd, targetRow: rowIndex + target }];
  }).sort((a, b) => a.targetRow - b.targetRow);
  for (const { cell, index, spanEnd, targetRow } of merged) {
    const bands = opened(cell);
    let slot = 0;
    for (let spanned = rowIndex;spanned < spanEnd; spanned++) {
      slot += heightOf(spanned);
    }
    const deficit = (cells[index]?.height ?? 0) + bands.top + bands.bottom - slot;
    if (deficit > 0) {
      heights.set(targetRow, heightOf(targetRow) + deficit);
    }
  }
  return placed();
};
export {
  exactTableRowHeight,
  tableFragmentOpening,
  tableRowBaseHeight
};
