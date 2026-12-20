// src/layout-engine/tableSliceOpening.ts
import { panic } from "better-result";
import { openedTableMeasure } from "./measure/tableFragmentRows.js";
import {
  exactTableRowHeight,
  tableFragmentOpening
} from "./measure/tableRowHeight.js";
import {
  bandCellLineBands,
  BREAK_OFFSET_EPSILON,
  tableCellGapAnchor,
  tableCellNestedTables
} from "./tableRowBreak.js";
var placedHeight = ({ block }, measure, opening) => openedTableMeasure({ block, measure, opening }).totalHeight;
function tableSliceOpening({
  measure,
  before,
  band,
  bandStart,
  nextTop,
  shownThrough,
  shown,
  rowAbove
}) {
  const { block, grid } = band.source;
  const rows = measure.rows;
  const bandRowEnd = bandStart + band.rows.length;
  const lines = bandCellLineBands(band.source, bandStart, bandRowEnd);
  const opened = [];
  const crossing = [];
  band.rows.forEach(({ row, top }, index) => {
    if (row.hidden) {
      return;
    }
    const rowIndex = bandStart + index;
    row.cells.forEach((cell, cellIndex) => {
      const column = grid.sourceColumnsByCell.get(cell) ?? panic("table slice opening: the cell is not in the grid");
      const spanEnd = Math.min(bandRowEnd, rowIndex + Math.max(1, Math.trunc(cell.rowSpan ?? 1)));
      const bottom = band.rows[spanEnd - 1 - bandStart]?.bottom ?? top;
      const showed = (lines[index]?.[cellIndex] ?? []).some((line) => line.bottom <= shownThrough + BREAK_OFFSET_EPSILON);
      if (Math.abs(top - nextTop) <= BREAK_OFFSET_EPSILON && !showed) {
        opened.push({ rowIndex, column, rowAbove });
      } else if (top < nextTop + BREAK_OFFSET_EPSILON && bottom > nextTop + BREAK_OFFSET_EPSILON) {
        crossing.push({ rowIndex, cellIndex, top, spanEnd });
      }
    });
  });
  const nested = new Map(before?.nested ?? []);
  const demands = [];
  for (const { rowIndex, cellIndex, top, spanEnd } of shown === "throughCut" ? crossing : []) {
    for (const inner of tableCellNestedTables(band.source, rowIndex, cellIndex)) {
      const innerTop = top + inner.top;
      const innerBefore = before?.nested.get(inner.table.block.id);
      const innerHeight = inner.table.measure.totalHeight;
      if (innerTop >= nextTop - BREAK_OFFSET_EPSILON || innerTop + innerHeight <= nextTop + BREAK_OFFSET_EPSILON) {
        continue;
      }
      const innerRows = [];
      let rowTop = 0;
      for (const [index, row] of inner.table.block.rows.entries()) {
        const height = inner.table.measure.rows[index]?.height ?? 0;
        innerRows.push({ row, top: rowTop, bottom: rowTop + height });
        rowTop += height;
      }
      const innerOpening = tableSliceOpening({
        measure: inner.measure,
        before: innerBefore,
        band: { source: inner.table, rows: innerRows },
        bandStart: 0,
        nextTop: nextTop - innerTop,
        shownThrough: shownThrough - innerTop,
        shown,
        rowAbove: { kind: "opensFragment" }
      });
      if (innerOpening === undefined) {
        continue;
      }
      nested.set(inner.table.block.id, innerOpening);
      const by = placedHeight(inner.table, inner.measure, innerOpening) - innerHeight;
      if (by > BREAK_OFFSET_EPSILON) {
        demands.push({
          rowIndex,
          spanEnd,
          by,
          table: inner.table.block.id,
          before: innerBefore
        });
      }
    }
  }
  const cellsAbove = [...before?.cellsAbove ?? [], ...before?.cells ?? []];
  if (opened.length === 0 && demands.length === 0) {
    return before === undefined && nested.size === 0 ? undefined : {
      cells: [],
      cellsAbove,
      gaps: before?.gaps ?? [],
      rows: before?.rows ?? [],
      nested
    };
  }
  const heightsBefore = new Map((before?.rows ?? []).map(({ rowIndex, height }) => [rowIndex, height]));
  const heightIn = (heights, index) => heights.get(index) ?? rows[index]?.height ?? 0;
  const growthIn = (heights, from, to) => {
    let growth = 0;
    for (let index = from;index < to; index++) {
      growth += heightIn(heights, index) - heightIn(heightsBefore, index);
    }
    return growth;
  };
  const openedRows = [...new Set(opened.map(({ rowIndex }) => rowIndex))].sort((a, b) => a - b);
  const sized = (exactBand) => {
    const heights = new Map(heightsBefore);
    for (const rowIndex of openedRows) {
      const placedSoFar = openedTableMeasure({
        block,
        measure,
        opening: {
          cells: [],
          cellsAbove,
          gaps: before?.gaps ?? [],
          rows: [...heights].map(([index, height]) => ({
            rowIndex: index,
            height
          })),
          nested
        }
      });
      for (const placed of tableFragmentOpening({
        block,
        measure: placedSoFar,
        grid,
        rowIndex,
        cells: opened.filter((cell) => cell.rowIndex === rowIndex),
        exactBand
      })) {
        heights.set(placed.rowIndex, placed.height);
      }
    }
    for (const { rowIndex, spanEnd, by } of demands) {
      const lacking = by - growthIn(heights, rowIndex, spanEnd);
      if (lacking <= BREAK_OFFSET_EPSILON) {
        continue;
      }
      const target = block.rows.slice(rowIndex, spanEnd).findLastIndex((row) => !row.hidden && exactTableRowHeight(row) === undefined);
      if (target >= 0) {
        const index = rowIndex + target;
        heights.set(index, heightIn(heights, index) + lacking);
      }
    }
    return heights;
  };
  const heights = sized(crossing.length === 0 ? "drops" : "keeps");
  for (const demand of demands) {
    if (demand.by - growthIn(heights, demand.rowIndex, demand.spanEnd) > BREAK_OFFSET_EPSILON) {
      if (demand.before === undefined) {
        nested.delete(demand.table);
      } else {
        nested.set(demand.table, demand.before);
      }
    }
  }
  const gaps = crossing.flatMap(({ rowIndex, cellIndex, top, spanEnd }) => {
    const by = growthIn(heights, rowIndex, spanEnd);
    return by > BREAK_OFFSET_EPSILON ? [
      {
        rowIndex,
        cellIndex,
        anchor: tableCellGapAnchor({
          table: band.source,
          rowIndex,
          cellIndex,
          from: shownThrough - top
        }),
        by
      }
    ] : [];
  });
  if (before === undefined && opened.length === 0 && gaps.length === 0 && heights.size === 0 && nested.size === 0) {
    return;
  }
  return {
    cells: opened,
    cellsAbove,
    gaps: [...before?.gaps ?? [], ...gaps],
    rows: [...heights].map(([rowIndex, height]) => ({ rowIndex, height })),
    nested
  };
}
export {
  tableSliceOpening
};
