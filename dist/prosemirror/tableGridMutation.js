// src/prosemirror/tableGridMutation.ts
import { panic } from "better-result";
import { removeColumn, TableMap } from "prosemirror-tables";
import { maxOf } from "../utils/extremes.js";
import { expectTableAttrs, mergeTableAttrs } from "./attrs/index.js";
var removeTableRow = (tr, { map, table, tableStart }, row) => {
  let rowPosition = 0;
  for (let index = 0;index < row; index++) {
    rowPosition += table.child(index).nodeSize;
  }
  const nextRow = rowPosition + table.child(row).nodeSize;
  const mapFrom = tr.mapping.maps.length;
  tr.delete(tableStart + rowPosition, tableStart + nextRow);
  for (let column = 0;column < map.width; ) {
    const index = row * map.width + column;
    const position = map.map[index];
    const cell = position === undefined ? null : table.nodeAt(position);
    if (position === undefined || !cell) {
      column += 1;
      continue;
    }
    const colspan = Math.max(1, Number(cell.attrs["colspan"]) || 1);
    const rowspan = Math.max(1, Number(cell.attrs["rowspan"]) || 1);
    if (row > 0 && position === map.map[index - map.width]) {
      tr.setNodeMarkup(tr.mapping.slice(mapFrom).map(tableStart + position), null, {
        ...cell.attrs,
        rowspan: rowspan - 1
      });
    } else if (row + 1 < map.height && position === map.map[index + map.width]) {
      const moved = cell.type.create({ ...cell.attrs, rowspan: rowspan - 1 }, cell.content);
      const below = map.positionAt(row + 1, column, table);
      tr.insert(tr.mapping.slice(mapFrom).map(tableStart + below), moved);
    }
    column += colspan;
  }
};
var rowHoldsNoCells = (row, besides) => {
  let holdsCell = false;
  row.forEach((cell) => {
    holdsCell ||= cell !== besides && cell.attrs["_omittedGridSlot"] == null;
  });
  return !holdsCell;
};
var omittedSlotOf = (cell) => cell?.attrs["_omittedGridSlot"];
var omittedSlotTakingColumn = (map, table, row, column) => {
  const left = column > 0 ? map.map[row * map.width + column - 1] : undefined;
  if (left !== undefined && omittedSlotOf(table.nodeAt(left)) === "after") {
    return left;
  }
  const right = column < map.width ? map.map[row * map.width + column] : undefined;
  return right !== undefined && omittedSlotOf(table.nodeAt(right)) === "before" ? right : null;
};
var reconcileOmittedGridSlots = (tr, tablePosition, previousTable, removedColumn) => {
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table")
    return;
  const reached = Array.from({ length: table.childCount }, () => 0);
  let omits = false;
  table.forEach((row, _offset, rowIndex) => {
    row.forEach((cell) => {
      if (omittedSlotOf(cell)) {
        omits = true;
        return;
      }
      const colspan = Number(cell.attrs["colspan"]) || 1;
      const rowspan = Number(cell.attrs["rowspan"]) || 1;
      for (let at = rowIndex;at < rowIndex + rowspan; at++) {
        if (at < reached.length)
          reached[at] = (reached[at] ?? 0) + colspan;
      }
    });
  });
  if (!omits)
    return;
  const width = maxOf(reached);
  const previousMap = TableMap.get(previousTable);
  const rowPositions = [];
  table.forEach((_row, offset) => rowPositions.push(tablePosition + 1 + offset));
  for (let rowIndex = table.childCount - 1;rowIndex >= 0; rowIndex--) {
    const row = table.child(rowIndex);
    let excess = -(width - (reached[rowIndex] ?? 0));
    row.forEach((cell) => {
      if (omittedSlotOf(cell)) {
        excess += Number(cell.attrs["colspan"]) || 1;
      }
    });
    if (excess <= 0)
      continue;
    const atPlace = previousMap.map[rowIndex * previousMap.width + removedColumn];
    const placeKind = atPlace === undefined ? undefined : omittedSlotOf(previousTable.nodeAt(atPlace));
    const slots = [];
    row.forEach((cell, offset) => {
      if (omittedSlotOf(cell)) {
        slots.push({
          node: cell,
          position: (rowPositions[rowIndex] ?? 0) + 1 + offset
        });
      }
    });
    const order = slots.toSorted((left, right) => Number(omittedSlotOf(right.node) === placeKind) - Number(omittedSlotOf(left.node) === placeKind) || right.position - left.position);
    const changes = new Map;
    for (const { node, position } of order) {
      if (excess <= 0)
        break;
      const colspan = Number(node.attrs["colspan"]) || 1;
      const taken = Math.min(colspan, excess);
      changes.set(position, colspan - taken);
      excess -= taken;
    }
    for (const { node, position } of slots.toReversed()) {
      const next = changes.get(position);
      if (next === undefined)
        continue;
      if (next === 0)
        tr.delete(position, position + node.nodeSize);
      else
        tr.setNodeAttribute(position, "colspan", next);
    }
  }
  removeRowsWithoutCells(tr, tablePosition, previousTable);
};
var ROW_CLEANUP_PENDING = "pending";
var markRowEmptiedInBatch = ({
  tr,
  rowPosition,
  emptied
}) => {
  const row = tr.doc.nodeAt(rowPosition);
  if (!row || row.type.spec.attrs?.["_batchRowCleanup"] === undefined) {
    panic("Batch row cleanup requires the table row cleanup attribute");
  }
  tr.setNodeAttribute(rowPosition, "_batchRowCleanup", ROW_CLEANUP_PENDING);
  emptied.pending = true;
};
var markRowsEmptiedInBatch = ({
  tr,
  tablePosition,
  previousTable,
  emptied
}) => {
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table")
    return;
  table.forEach((row, offset, index) => {
    if (rowHoldsNoCells(row) && !rowHoldsNoCells(previousTable.child(index))) {
      markRowEmptiedInBatch({
        tr,
        rowPosition: tablePosition + 1 + offset,
        emptied
      });
    }
  });
};
var removeRowsWithoutCells = (tr, tablePosition, previousTable) => {
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table")
    return;
  const emptied = [];
  table.forEach((row, _offset, index) => {
    const before = previousTable.maybeChild(index);
    if (rowHoldsNoCells(row) && before && !rowHoldsNoCells(before)) {
      emptied.push(index);
    }
  });
  for (const rowIndex of emptied.toReversed()) {
    const current = tr.doc.nodeAt(tablePosition);
    if (!current || current.childCount < 2)
      return;
    removeTableRow(tr, {
      map: TableMap.get(current),
      table: current,
      tableStart: tablePosition + 1
    }, rowIndex);
  }
};
var reconcileTableGridAfterColumnRemoval = ({
  tr,
  tablePosition,
  previousTable,
  removedColumn
}) => {
  const previousColumnCount = TableMap.get(previousTable).width;
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return;
  }
  const columnCount = TableMap.get(table).width;
  if (columnCount >= previousColumnCount) {
    return;
  }
  const removedColumnCount = previousColumnCount - columnCount;
  const previousWidths = expectTableAttrs(previousTable).columnWidths;
  const columnWidths = previousWidths !== undefined && previousWidths.length >= previousColumnCount ? previousWidths.toSpliced(removedColumn, removedColumnCount) : undefined;
  setTableGrid({ tr, tablePosition, table, columnWidths, columnCount });
};
var reconcileTableGridAfterColumnInsertion = ({
  tr,
  tablePosition,
  previousTable,
  insertedColumn
}) => {
  const previousColumnCount = TableMap.get(previousTable).width;
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return;
  }
  const columnCount = TableMap.get(table).width;
  if (columnCount <= previousColumnCount) {
    return;
  }
  const insertedColumnCount = columnCount - previousColumnCount;
  const previousWidths = expectTableAttrs(previousTable).columnWidths;
  const neighbourWidth = insertedColumnWidth(previousTable, insertedColumn);
  const columnWidths = previousWidths !== undefined && previousWidths.length >= previousColumnCount && neighbourWidth !== undefined ? previousWidths.toSpliced(insertedColumn, 0, ...Array.from({ length: insertedColumnCount }, () => neighbourWidth)) : undefined;
  setTableGrid({ tr, tablePosition, table, columnWidths, columnCount });
};
var insertedColumnWidth = (table, insertedColumn) => {
  const columnCount = TableMap.get(table).width;
  const widths = expectTableAttrs(table).columnWidths;
  if (widths === undefined || widths.length < columnCount) {
    return;
  }
  return widths[Math.max(0, Math.min(insertedColumn, columnCount) - 1)] ?? widths[0];
};
var resizeCellWidth = (tr, position, delta) => {
  const cell = tr.doc.nodeAt(position);
  const width = cell?.attrs["width"];
  const widthType = cell?.attrs["widthType"];
  if (!cell || delta === 0 || typeof width !== "number" || widthType !== null && widthType !== undefined && widthType !== "dxa") {
    return;
  }
  tr.setNodeMarkup(position, null, {
    ...cell.attrs,
    width: Math.max(1, width + delta)
  });
};
var setTableGrid = ({
  tr,
  tablePosition,
  table,
  columnWidths,
  columnCount
}) => {
  const formatting = expectTableAttrs(table)._originalFormatting;
  const originalFormatting = formatting ? { ...formatting } : undefined;
  if (originalFormatting) {
    delete originalFormatting.gridSourceXml;
  }
  tr.setNodeMarkup(tablePosition, undefined, mergeTableAttrs(table, {
    columnWidths: columnWidths !== undefined && columnWidths.length >= columnCount ? columnWidths : undefined,
    _originalFormatting: originalFormatting
  }));
};
var insertTableColumn = ({
  tr,
  tablePosition,
  column,
  templateColumn,
  createCell
}) => {
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return;
  }
  const map = TableMap.get(table);
  const tableStart = tablePosition + 1;
  const mapFrom = tr.mapping.maps.length;
  const addedWidth = insertedColumnWidth(table, column) ?? 0;
  for (let row = 0;row < map.height; row++) {
    const index = row * map.width + column;
    const position = map.map[index];
    const omitted = omittedSlotTakingColumn(map, table, row, column);
    if (omitted !== null) {
      const slot = table.nodeAt(omitted);
      tr.setNodeAttribute(tr.mapping.slice(mapFrom).map(tableStart + omitted), "colspan", (Number(slot?.attrs["colspan"]) || 1) + 1);
      continue;
    }
    const straddling = column > 0 && column < map.width && position !== undefined && map.map[index - 1] === position ? table.nodeAt(position) : null;
    if (straddling && position !== undefined) {
      const offset = column - map.colCount(position);
      const colwidth = straddling.attrs["colwidth"];
      const mapped = tr.mapping.slice(mapFrom).map(tableStart + position);
      tr.setNodeMarkup(mapped, null, {
        ...straddling.attrs,
        colspan: (Number(straddling.attrs["colspan"]) || 1) + 1,
        colwidth: Array.isArray(colwidth) ? colwidth.toSpliced(offset, 0, 0) : colwidth
      });
      resizeCellWidth(tr, mapped, addedWidth);
      row += (Number(straddling.attrs["rowspan"]) || 1) - 1;
      continue;
    }
    const templatePosition = map.map[row * map.width + templateColumn];
    const templateCell = templatePosition === undefined ? null : table.nodeAt(templatePosition);
    const template = omittedSlotOf(templateCell) ? null : templateCell;
    tr.insert(tr.mapping.slice(mapFrom).map(tableStart + map.positionAt(row, column, table)), createCell(template));
  }
  reconcileTableGridAfterColumnInsertion({
    tr,
    tablePosition,
    previousTable: table,
    insertedColumn: column
  });
};
var removeTableColumns = (tr, tablePosition, left, right) => {
  const previousTable = tr.doc.nodeAt(tablePosition);
  if (!previousTable)
    return;
  for (let column = right - 1;column >= left; column--) {
    const table = tr.doc.nodeAt(tablePosition);
    if (!table || table.type.spec["tableRole"] !== "table") {
      return;
    }
    const map = TableMap.get(table);
    const widths = expectTableAttrs(table).columnWidths;
    const removedWidth = widths?.length === map.width ? widths[column] ?? 0 : 0;
    const narrowed = new Set;
    for (let row = 0;row < map.height; row++) {
      const index = row * map.width + column;
      const position = map.map[index];
      if (position !== undefined && (column > 0 && map.map[index - 1] === position || column < map.width - 1 && map.map[index + 1] === position)) {
        narrowed.add(position);
      }
    }
    const mapFrom = tr.mapping.maps.length;
    removeColumn(tr, {
      map,
      table,
      tableStart: tablePosition + 1,
      left: column,
      right: column + 1,
      top: 0,
      bottom: map.height
    }, column);
    for (const position of narrowed) {
      resizeCellWidth(tr, tr.mapping.slice(mapFrom).map(tablePosition + 1 + position), -removedWidth);
    }
    reconcileTableGridAfterColumnRemoval({
      tr,
      tablePosition,
      previousTable: table,
      removedColumn: column
    });
  }
  removeRowsWithoutCells(tr, tablePosition, previousTable);
};
export {
  ROW_CLEANUP_PENDING,
  insertTableColumn,
  insertedColumnWidth,
  markRowEmptiedInBatch,
  markRowsEmptiedInBatch,
  omittedSlotTakingColumn,
  reconcileOmittedGridSlots,
  reconcileTableGridAfterColumnInsertion,
  reconcileTableGridAfterColumnRemoval,
  removeRowsWithoutCells,
  removeTableColumns,
  removeTableRow,
  rowHoldsNoCells
};
