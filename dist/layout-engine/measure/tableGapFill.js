// src/layout-engine/measure/tableGapFill.ts
import {
  getSourceCellAt,
  getTableCellSpacingInsetsY,
  tableCellShownRowSpan
} from "./tableCellGrid.js";
var cellStartRow = (grid, cell, rowIndex, column) => {
  let start = rowIndex;
  while (start > 0 && getSourceCellAt(grid, start - 1, column) === cell) {
    start -= 1;
  }
  return start;
};
var subtractSpans = (from, to, cuts) => {
  const rest = [];
  let cursor = from;
  for (const cut of [...cuts].sort((a, b) => a.start - b.start)) {
    if (cut.start > cursor) {
      rest.push({ start: cursor, end: Math.min(cut.start, to) });
    }
    cursor = Math.max(cursor, cut.end);
  }
  if (cursor < to) {
    rest.push({ start: cursor, end: to });
  }
  return rest.filter(({ start, end }) => end > start);
};
var tableRowGapRects = ({
  rowCount,
  rowIndex,
  lastRow,
  rowTops,
  grid,
  placements,
  columnWidths,
  cellSpacing,
  bidi
}) => {
  const columnOffsets = [0];
  for (const width of columnWidths) {
    columnOffsets.push((columnOffsets.at(-1) ?? 0) + width);
  }
  const tableWidth = columnOffsets.at(-1) ?? 0;
  const rowTop = rowTops[rowIndex];
  const rowBottom = rowTops[rowIndex + 1];
  const cellsByColumn = grid.sourceCellsByRow.get(rowIndex);
  if (rowTop === undefined || rowBottom === undefined || rowBottom <= rowTop || !cellsByColumn) {
    return [];
  }
  const holes = [];
  let bandStart = Number.POSITIVE_INFINITY;
  let bandEnd = Number.NEGATIVE_INFINITY;
  for (const cell of new Set(cellsByColumn.values())) {
    const placement = placements.get(cell);
    if (!placement) {
      continue;
    }
    const slotStart = columnOffsets[placement.sourceColumn] ?? 0;
    const slotEnd = columnOffsets[placement.sourceColumn + placement.columnSpan] ?? tableWidth;
    bandStart = Math.min(bandStart, bidi ? tableWidth - slotEnd : slotStart);
    bandEnd = Math.max(bandEnd, bidi ? tableWidth - slotStart : slotEnd);
    const cellLeft = placement.left;
    const cellRight = placement.left + placement.width;
    const startRow = cellStartRow(grid, cell, rowIndex, placement.sourceColumn);
    const rowSpan = tableCellShownRowSpan({
      cell,
      rowIndex: startRow,
      lastRow
    });
    const endRow = Math.min(rowTops.length - 1, startRow + rowSpan);
    const insetsY = getTableCellSpacingInsetsY(cellSpacing, startRow, rowSpan, rowCount);
    const boxTop = (rowTops[startRow] ?? rowTop) + insetsY.top;
    const boxBottom = (rowTops[endRow] ?? rowBottom) - insetsY.bottom;
    const top = Math.max(boxTop, rowTop) - rowTop;
    const bottom = Math.min(boxBottom, rowBottom) - rowTop;
    if (bottom > top && cellRight > cellLeft) {
      holes.push({
        x: { start: cellLeft, end: cellRight },
        y: { start: top, end: bottom }
      });
    }
  }
  if (!(bandEnd > bandStart)) {
    return [];
  }
  const edges = [
    ...new Set([
      bandStart,
      bandEnd,
      ...holes.flatMap(({ x }) => [x.start, x.end])
    ])
  ].filter((edge) => edge >= bandStart && edge <= bandEnd).sort((a, b) => a - b);
  const height = rowBottom - rowTop;
  const rects = [];
  for (let index = 0;index + 1 < edges.length; index += 1) {
    const start = edges[index];
    const end = edges[index + 1];
    const covering = holes.filter(({ x }) => x.start < end && x.end > start).map(({ y }) => y);
    for (const span of subtractSpans(0, height, covering)) {
      rects.push({
        x: start,
        y: span.start,
        width: end - start,
        height: span.end - span.start
      });
    }
  }
  return rects;
};
export {
  tableRowGapRects
};
