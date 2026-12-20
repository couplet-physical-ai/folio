// src/layout-engine/measure/tableCellGrid.ts
import { panic } from "better-result";
import { paintsCssBorder } from "../../utils/borderCss.js";
import { resolveTableCellPadding } from "../types.js";
import { tableCellEdgeInset } from "./tableBorderBands.js";
var spacingUnit = (cellSpacing) => cellSpacing !== undefined && Number.isFinite(cellSpacing) && cellSpacing > 0 ? cellSpacing : 0;
var getTableCellSpacingInsetsX = (cellSpacing, sourceColumn, columnSpan, columnCount) => {
  const unit = spacingUnit(cellSpacing);
  if (unit === 0) {
    return { start: 0, end: 0 };
  }
  return {
    start: sourceColumn <= 0 ? unit * 2 : unit,
    end: sourceColumn + columnSpan >= columnCount ? unit * 2 : unit
  };
};
var getTableCellSpacingInsetsY = (cellSpacing, rowIndex, rowSpan, rowCount) => {
  const unit = spacingUnit(cellSpacing);
  if (unit === 0) {
    return { top: 0, bottom: 0 };
  }
  return {
    top: rowIndex <= 0 ? unit * 2 : unit,
    bottom: rowIndex + Math.max(1, rowSpan) >= rowCount ? unit * 2 : unit
  };
};
var getExactTableRowBottomMargins = (rows) => {
  if (!rows.some((row) => row.heightRule === "exact" && !row.hidden)) {
    return [];
  }
  const margins = rows.map(() => 0);
  for (const [rowIndex, row] of rows.entries()) {
    if (row.hidden) {
      continue;
    }
    for (const cell of row.cells) {
      const rowSpan = Math.max(1, Math.trunc(cell.rowSpan ?? 1));
      const lastRow = Math.min(rows.length - 1, rowIndex + rowSpan - 1);
      const closingRow = rows[lastRow];
      if (closingRow?.heightRule === "exact" && !closingRow.hidden) {
        const { bottom } = resolveTableCellPadding(cell);
        margins[lastRow] = Math.max(margins[lastRow] ?? 0, bottom);
      }
    }
  }
  return margins;
};
var MAX_INFERRED_TABLE_COLUMNS = 63;
var getTableGridColumnCount = (table) => {
  const declared = table.columnWidths?.length ?? 0;
  if (declared > 0)
    return declared;
  const firstRow = table.rows.at(0);
  const inferred = firstRow?.cells.reduce((sum, cell) => sum + (cell.colSpan ?? 1), 0) ?? 0;
  return Math.min(inferred, MAX_INFERRED_TABLE_COLUMNS);
};
var hiddenMergeStart = (rows) => {
  for (const [rowIndex, row] of rows.entries()) {
    if (row.hidden !== true) {
      continue;
    }
    for (const cell of row.cells) {
      if (firstShownRowCovered(rows, rowIndex, cell) !== undefined) {
        return { rowIndex, cell };
      }
    }
  }
  return;
};
var firstShownRowCovered = (rows, rowIndex, cell) => {
  const rowEnd = Math.min(rows.length, rowIndex + Math.max(1, Math.trunc(cell.rowSpan ?? 1)));
  for (let covered = rowIndex + 1;covered < rowEnd; covered++) {
    if (rows[covered]?.hidden !== true) {
      return covered;
    }
  }
  return;
};
var buildTableCellGrid = (rows, columnCount) => {
  const hidden = hiddenMergeStart(rows);
  if (hidden !== undefined) {
    return panic(`table cell ${String(hidden.cell.id)}: a merge hidden row ${String(hidden.rowIndex)} starts covers a shown row`);
  }
  return placeTableCells(rows, columnCount);
};
var placeTableCells = (rows, columnCount) => {
  const occupiedColumnsByRow = new Map;
  const sourceCellsByRow = new Map;
  const sourceColumnsByCell = new Map;
  const sourceRowByCell = new Map;
  const hiddenRows = new Set;
  for (let rowIndex = 0;rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    if (!row) {
      continue;
    }
    if (row.hidden === true) {
      hiddenRows.add(rowIndex);
    }
    const gridBefore = Math.max(0, Math.min(columnCount, Math.trunc(row.gridBefore ?? 0)));
    let columnIndex = firstAvailableColumn(occupiedColumnsByRow.get(rowIndex), gridBefore);
    for (const cell of row.cells) {
      const columnSpan = Math.max(1, Math.trunc(cell.colSpan ?? 1));
      const rowSpan = Math.max(1, Math.trunc(cell.rowSpan ?? 1));
      sourceColumnsByCell.set(cell, columnIndex);
      sourceRowByCell.set(cell, rowIndex);
      const rowEnd = Math.min(rows.length, rowIndex + rowSpan);
      const columnEnd = Math.min(columnCount, columnIndex + columnSpan);
      for (let gridRowIndex = rowIndex;gridRowIndex < rowEnd; gridRowIndex++) {
        const cellsByColumn = getOrCreateCellRow(sourceCellsByRow, gridRowIndex);
        for (let gridColumnIndex = columnIndex;gridColumnIndex < columnEnd; gridColumnIndex++) {
          cellsByColumn.set(gridColumnIndex, cell);
        }
      }
      if (rowSpan > 1) {
        for (let spannedRowIndex = rowIndex + 1;spannedRowIndex < rowEnd; spannedRowIndex++) {
          const occupied = getOrCreateOccupiedRow(occupiedColumnsByRow, spannedRowIndex);
          for (let gridColumnIndex = columnIndex;gridColumnIndex < columnEnd; gridColumnIndex++) {
            occupied.add(gridColumnIndex);
          }
        }
      }
      columnIndex = firstAvailableColumn(occupiedColumnsByRow.get(rowIndex), columnIndex + columnSpan);
    }
  }
  return {
    occupiedColumnsByRow,
    sourceCellsByRow,
    sourceColumnsByCell,
    sourceRowByCell,
    hiddenRows
  };
};
var trailingRowBorders = (rowBorders, fromMember) => {
  const [first, ...rest] = rowBorders.slice(fromMember);
  const { top: _memberTop, ...sides } = first ?? {};
  const top = rowBorders.at(0)?.top;
  return [top === undefined ? sides : { ...sides, top }, ...rest];
};
var shownMemberBorders = (borders, member) => {
  const { topLeftToBottomRight, topRightToBottomLeft } = borders ?? {};
  const { top, bottom, left, right } = member ?? {};
  return Object.fromEntries(Object.entries({
    top,
    bottom,
    left,
    right,
    topLeftToBottomRight,
    topRightToBottomLeft
  }).filter(([, spec]) => spec !== undefined));
};
var tableRowsShowingHiddenMergeStarts = (rows, columnCount) => {
  if (hiddenMergeStart(rows) === undefined) {
    return [...rows];
  }
  const columns = new Map(placeTableCells(rows, columnCount).sourceColumnsByCell);
  const columnOf = (cell) => columns.get(cell) ?? panic(`table cell ${String(cell.id)} is not in the grid`);
  const cellsByRow = rows.map((row) => [...row.cells]);
  for (const [rowIndex, row] of rows.entries()) {
    if (row.hidden !== true) {
      continue;
    }
    for (const cell of row.cells) {
      const shownRow = firstShownRowCovered(rows, rowIndex, cell);
      if (shownRow === undefined) {
        continue;
      }
      const rowSpan = rowIndex + Math.max(1, Math.trunc(cell.rowSpan ?? 1)) - shownRow;
      const { rowSpan: _hiddenSpan, rowBorders, ...rest } = cell;
      const members = rowBorders === undefined ? undefined : trailingRowBorders(rowBorders, shownRow - rowIndex);
      const shown = rowSpan > 1 ? {
        ...rest,
        rowSpan,
        ...members === undefined ? {} : { rowBorders: members }
      } : {
        ...rest,
        ...members === undefined ? {} : { borders: shownMemberBorders(cell.borders, members.at(0)) }
      };
      columns.set(shown, columnOf(cell));
      cellsByRow[rowIndex] = (cellsByRow[rowIndex] ?? []).filter((kept) => kept !== cell);
      const target = cellsByRow[shownRow] ?? [];
      const at = target.filter((placed) => columnOf(placed) < columnOf(cell)).length;
      cellsByRow[shownRow] = target.toSpliced(at, 0, shown);
    }
  }
  return rows.map((row, rowIndex) => {
    const cells = cellsByRow[rowIndex] ?? row.cells;
    return cells.length === row.cells.length && cells.every((cell, index) => cell === row.cells[index]) ? row : { ...row, cells };
  });
};
var getFirstAvailableColumn = (grid, rowIndex, startingColumn) => firstAvailableColumn(grid.occupiedColumnsByRow.get(rowIndex), startingColumn);
var getSourceCellAt = (grid, rowIndex, columnIndex) => grid.sourceCellsByRow.get(rowIndex)?.get(columnIndex);
var tableCellSpansShownRowAfter = (grid, cell, rowIndex) => {
  const column = grid.sourceColumnsByCell.get(cell) ?? panic("table cell span: the cell is not in the grid");
  for (let spanned = rowIndex + 1;grid.sourceCellsByRow.get(spanned)?.get(column) === cell; spanned++) {
    if (!grid.hiddenRows.has(spanned)) {
      return true;
    }
  }
  return false;
};
var tableCellShownRowSpan = ({
  cell,
  rowIndex,
  lastRow
}) => Math.max(1, Math.min(Math.trunc(cell.rowSpan ?? 1), lastRow + 1 - rowIndex));
var getSourceCellColumn = (grid, cell) => grid.sourceColumnsByCell.get(cell);
var buildTableCellPlacements = ({
  grid,
  columnWidths,
  bidi,
  cellSpacing
}) => {
  const columnOffsets = [0];
  for (const columnWidth of columnWidths) {
    columnOffsets.push((columnOffsets.at(-1) ?? 0) + columnWidth);
  }
  const tableWidth = columnOffsets.at(-1) ?? 0;
  const placements = new Map;
  for (const [cell, sourceColumn] of grid.sourceColumnsByCell) {
    if (sourceColumn < 0 || sourceColumn >= columnWidths.length) {
      continue;
    }
    const declaredColumnSpan = Math.max(1, Math.trunc(cell.colSpan ?? 1));
    const columnSpan = Math.min(declaredColumnSpan, columnWidths.length - sourceColumn);
    const slotLeft = columnOffsets.at(sourceColumn) ?? 0;
    const slotRight = columnOffsets.at(sourceColumn + columnSpan) ?? slotLeft;
    const insets = getTableCellSpacingInsetsX(cellSpacing, sourceColumn, columnSpan, columnWidths.length);
    const logicalLeft = Math.min(slotRight, slotLeft + insets.start);
    const logicalRight = Math.max(logicalLeft, slotRight - insets.end);
    const width = logicalRight - logicalLeft;
    placements.set(cell, {
      sourceColumn,
      columnSpan,
      left: bidi ? tableWidth - logicalRight : logicalLeft,
      width
    });
  }
  return placements;
};
var effectiveCellTopBorder = (cell) => cell?.rowBorders?.[0]?.top ?? cell?.borders?.top;
var effectiveCellBottomBorder = (cell) => cell?.rowBorders?.at(-1)?.bottom ?? cell?.borders?.bottom;
var tableCellPaintsTopEdge = ({
  bordersSeparated,
  opensFragment,
  aboveCell
}) => {
  const aboveBottom = effectiveCellBottomBorder(aboveCell);
  return bordersSeparated || opensFragment || aboveBottom === undefined || !paintsCssBorder(aboveBottom.style);
};
var tableCellNeighbourAbove = (grid, rowAbove, column) => {
  switch (rowAbove.kind) {
    case "opensFragment":
      return { opensFragment: true, aboveCell: undefined };
    case "row": {
      const aboveCell = getSourceCellAt(grid, rowAbove.rowIndex, column);
      return {
        opensFragment: false,
        aboveCell: aboveCell === undefined || tableCellSpansShownRowAfter(grid, aboveCell, rowAbove.rowIndex) ? undefined : aboveCell
      };
    }
    default:
      return panic(`unknown table row neighbour ${String(rowAbove)}`);
  }
};
var effectiveCellSideBorderAt = (grid, cell, side, rowIndex) => {
  if (!cell) {
    return;
  }
  const rowBorders = cell.rowBorders;
  if (rowBorders && rowBorders.length > 0) {
    const startRow = grid.sourceRowByCell.get(cell) ?? rowIndex;
    const memberIndex = rowIndex - startRow;
    if (memberIndex >= 0 && memberIndex < rowBorders.length) {
      return rowBorders[memberIndex]?.[side];
    }
  }
  return cell.borders?.[side];
};
var buildTableCellSideSegments = ({
  cell,
  rowIndex,
  rowSpan,
  rowTops,
  spacingTop,
  boxHeight,
  grid,
  leftNeighborColumn,
  isFirstColumn,
  bordersSeparated
}) => {
  const segments = [];
  const originTop = rowTops[rowIndex] ?? 0;
  for (let memberOffset = 0;memberOffset < rowSpan; memberOffset++) {
    const memberRow = rowIndex + memberOffset;
    const rawTop = (rowTops[memberRow] ?? originTop) - originTop - spacingTop;
    const rawBottom = (rowTops[memberRow + 1] ?? rowTops[memberRow] ?? originTop) - originTop - spacingTop;
    const segTop = Math.max(0, Math.min(boxHeight, rawTop));
    const segBottom = Math.max(segTop, Math.min(boxHeight, rawBottom));
    const segHeight = segBottom - segTop;
    if (segHeight <= 0) {
      continue;
    }
    const leftNeighbor = getSourceCellAt(grid, memberRow, leftNeighborColumn);
    const leftNeighborRight = effectiveCellSideBorderAt(grid, leftNeighbor, "right", memberRow);
    const drawLeft = bordersSeparated || isFirstColumn || !(leftNeighborRight !== undefined && paintsCssBorder(leftNeighborRight.style));
    segments.push({
      rowIndex: memberRow,
      topOffset: segTop,
      height: segHeight,
      left: effectiveCellSideBorderAt(grid, cell, "left", memberRow),
      right: effectiveCellSideBorderAt(grid, cell, "right", memberRow),
      drawLeft
    });
  }
  return segments;
};
var getTableCellBorderInsets = ({
  grid,
  cell,
  rowAbove,
  bordersSeparated
}) => {
  const sourceColumn = cell ? getSourceCellColumn(grid, cell) : undefined;
  if (cell && sourceColumn === undefined) {
    return panic("table cell border insets: the cell is not in the grid");
  }
  const paintsTop = tableCellPaintsTopEdge({
    bordersSeparated,
    ...sourceColumn === undefined ? {
      opensFragment: rowAbove.kind === "opensFragment",
      aboveCell: undefined
    } : tableCellNeighbourAbove(grid, rowAbove, sourceColumn)
  });
  return {
    top: paintsTop ? tableCellEdgeInset(effectiveCellTopBorder(cell)) : 0,
    bottom: tableCellEdgeInset(effectiveCellBottomBorder(cell))
  };
};
var tableRowsAboveInFlow = (rows) => {
  let shownRow;
  return rows.map((row, rowIndex) => {
    const above = shownRow === undefined ? { kind: "opensFragment" } : { kind: "row", rowIndex: shownRow };
    if (!row.hidden) {
      shownRow = rowIndex;
    }
    return above;
  });
};
var getTableCellEdgeBands = ({
  cell,
  insets,
  drawLeft,
  sideSegments
}) => {
  const first = sideSegments?.at(0);
  const sides = first ? {
    left: first.drawLeft ? tableCellEdgeInset(first.left) : 0,
    right: tableCellEdgeInset(first.right)
  } : {
    left: drawLeft ? tableCellEdgeInset(cell.borders?.left) : 0,
    right: tableCellEdgeInset(cell.borders?.right)
  };
  return {
    top: insets.top,
    bottom: insets.bottom,
    left: sides.left,
    right: sides.right
  };
};
var collapsedInteriorLeftBorderInset = ({
  bordersSeparated,
  isFirstColumn,
  drawLeft,
  bidi,
  ownLeftBorder
}) => {
  if (bordersSeparated || isFirstColumn || drawLeft || bidi) {
    return 0;
  }
  return ownLeftBorder !== undefined && paintsCssBorder(ownLeftBorder.style) ? tableCellEdgeInset(ownLeftBorder) : 0;
};
var firstAvailableColumn = (occupiedColumns, startingColumn) => {
  let columnIndex = startingColumn;
  while (occupiedColumns?.has(columnIndex)) {
    columnIndex++;
  }
  return columnIndex;
};
var getOrCreateCellRow = (sourceCellsByRow, rowIndex) => {
  const existing = sourceCellsByRow.get(rowIndex);
  if (existing !== undefined) {
    return existing;
  }
  const cellsByColumn = new Map;
  sourceCellsByRow.set(rowIndex, cellsByColumn);
  return cellsByColumn;
};
var getOrCreateOccupiedRow = (occupiedColumnsByRow, rowIndex) => {
  const existing = occupiedColumnsByRow.get(rowIndex);
  if (existing !== undefined) {
    return existing;
  }
  const occupiedColumns = new Set;
  occupiedColumnsByRow.set(rowIndex, occupiedColumns);
  return occupiedColumns;
};
export {
  buildTableCellGrid,
  buildTableCellPlacements,
  buildTableCellSideSegments,
  collapsedInteriorLeftBorderInset,
  effectiveCellBottomBorder,
  effectiveCellSideBorderAt,
  effectiveCellTopBorder,
  getExactTableRowBottomMargins,
  getFirstAvailableColumn,
  getSourceCellAt,
  getSourceCellColumn,
  getTableCellBorderInsets,
  getTableCellEdgeBands,
  getTableCellSpacingInsetsX,
  getTableCellSpacingInsetsY,
  getTableGridColumnCount,
  tableCellNeighbourAbove,
  tableCellPaintsTopEdge,
  tableCellShownRowSpan,
  tableCellSpansShownRowAfter,
  tableRowsAboveInFlow,
  tableRowsShowingHiddenMergeStarts
};
