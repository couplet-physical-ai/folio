// src/ai-edits/table-row-column-mutations.ts
import {
  columnIsHeader,
  removeColumn,
  rowIsHeader,
  TableMap,
  tableNodeTypes
} from "prosemirror-tables";
import { addTrackedDeletionMark } from "../prosemirror/addTrackedDeletionMark.js";
import { markStructuralChange } from "../prosemirror/paragraphChangeTrackerMeta.js";
import {
  markRowsEmptiedInBatch,
  omittedSlotTakingColumn,
  reconcileTableGridAfterColumnInsertion,
  reconcileTableGridAfterColumnRemoval,
  removeRowsWithoutCells,
  removeTableRow
} from "../prosemirror/tableGridMutation.js";
import { sliceText } from "../utils/sliceText.js";
import { stripBlockIdentityAttrs } from "./block-identity.js";
import {
  findEnclosingTableCell,
  findEnclosingTableRow
} from "./table-targets.js";
import {
  tableCellShapeFrom,
  tableRowFromTemplate
} from "./table-template.js";
var cellRevision = (revision, index) => ({
  ...revision,
  revisionId: revision.revisionId + index
});
var UNPLACED_TEXT_PREVIEW_LENGTH = 40;
var previewCellText = (text) => JSON.stringify(text.length > UNPLACED_TEXT_PREVIEW_LENGTH ? `${sliceText({ text, units: "codeUnits", end: UNPLACED_TEXT_PREVIEW_LENGTH })}…` : text);
var describeUnplacedCellTexts = ({
  cellTexts,
  capacity,
  target
}) => {
  if (cellTexts === undefined || cellTexts.length <= capacity) {
    return null;
  }
  const unplaced = cellTexts.slice(capacity).map((text, offset) => `cellTexts[${capacity + offset}] ${previewCellText(text)}`);
  const cause = target === "row" ? "a merged cell from the row above reaches through the rest" : "a merged cell spans across the rest";
  return `the new ${target} has ${capacity} cell${capacity === 1 ? "" : "s"} (${cause}), so ${unplaced.join(", ")} would not be placed`;
};
var getTableColumnCoordinateKey = ({
  tablePosition,
  columnIndex
}) => `${tablePosition}:${columnIndex}`;
var findTableColumnInsertion = ({
  doc,
  blockFrom,
  position
}) => {
  const target = findEnclosingTableCell(doc, blockFrom);
  if (!target) {
    return null;
  }
  return {
    tablePosition: target.tablePosition,
    columnIndex: position === "before" ? target.leftColumnIndex : target.rightColumnIndex,
    boundaryPosition: position === "before" ? target.cellPosition : target.cellEndPosition
  };
};
var findTableRowInsertion = ({
  doc,
  blockFrom,
  position
}) => {
  const target = findEnclosingTableRow(doc, blockFrom);
  if (!target) {
    return null;
  }
  const map = TableMap.get(target.table);
  const rowIndex = position === "before" ? target.rowIndex : target.rowIndex + 1;
  return buildTableRowInsertion({
    map,
    table: target.table,
    tableStart: target.tableStart,
    rowIndex
  });
};
var applyTableRowInsertion = ({
  tr,
  insertion,
  cellTexts,
  revision,
  template
}) => {
  const liveRowspanUpdates = [];
  for (const updatePosition of insertion.rowspanUpdates) {
    const cellPosition = insertion.tableStart + updatePosition;
    const liveCell = tr.doc.nodeAt(cellPosition);
    const rowspan = liveCell?.attrs["rowspan"];
    if (!liveCell || typeof rowspan !== "number") {
      return { type: "unsupported" };
    }
    liveRowspanUpdates.push({
      position: cellPosition,
      cell: liveCell,
      rowspan
    });
  }
  for (const update of liveRowspanUpdates) {
    tr.setNodeMarkup(update.position, undefined, {
      ...update.cell.attrs,
      rowspan: update.rowspan + 1
    });
  }
  const rowAttrs = revision ? {
    trIns: revision
  } : null;
  const templated = template === undefined || insertion.rowspanUpdates.length > 0 ? null : tableRowFromTemplate({ template, columnCount: insertion.columnCount });
  const row = templated ? templated.type.create({ ...templated.attrs, ...rowAttrs }, templated.content) : populateTableRow(insertion.rowType.create(rowAttrs, insertion.cells), cellTexts, insertion.runMarks);
  tr.insert(insertion.rowPosition, row);
  if (revision) {
    markTableRowContent({
      tr,
      rowPosition: insertion.rowPosition,
      kind: "insertion",
      revision
    });
  }
  return applied(tr, revision);
};
var markTableRowContent = ({
  tr,
  rowPosition,
  kind,
  revision
}) => {
  const row = tr.doc.nodeAt(rowPosition);
  const markType = tr.doc.type.schema.marks[kind];
  if (!row || row.type.spec["tableRole"] !== "row" || !markType) {
    return;
  }
  const mark = markType.create({
    revisionId: revision.revisionId,
    author: revision.author,
    date: revision.date,
    ...revision.initials != null && { initials: revision.initials },
    ...revision.provenance != null && { provenance: revision.provenance },
    ...revision.suggestionId != null && {
      suggestionId: revision.suggestionId
    }
  });
  const contentFrom = rowPosition + 1;
  const markable = [];
  let wholeRowMarkable = true;
  row.descendants((node, offset) => {
    if (isRowSpanningCell(node)) {
      wholeRowMarkable = false;
      return false;
    }
    if (!node.isInline) {
      return true;
    }
    if (node.marks.some(isTrackedChangeMark)) {
      wholeRowMarkable = false;
      if (kind === "insertion") {
        return false;
      }
    }
    const from = contentFrom + offset;
    markable.push({ from, to: from + node.nodeSize });
    return false;
  });
  if (wholeRowMarkable) {
    if (kind === "deletion") {
      addTrackedDeletionMark({
        insertionPolicy: "preserve-pending",
        tr,
        from: contentFrom,
        to: rowPosition + row.nodeSize - 1,
        mark
      });
    } else {
      tr.addMark(contentFrom, rowPosition + row.nodeSize - 1, mark);
    }
    return;
  }
  for (const range of markable) {
    if (kind === "deletion")
      addTrackedDeletionMark({
        insertionPolicy: "preserve-pending",
        tr,
        ...range,
        mark
      });
    else
      tr.addMark(range.from, range.to, mark);
  }
};
var isTrackedChangeMark = (mark) => mark.type.name === "insertion" || mark.type.name === "deletion";
var isRowSpanningCell = (node) => {
  const role = node.type.spec["tableRole"];
  return (role === "cell" || role === "header_cell") && Number(node.attrs["rowspan"]) > 1;
};
var applyTableColumnInsertion = ({
  tr,
  insertion,
  cellTexts,
  revision
}) => {
  const tablePosition = tr.mapping.map(insertion.tablePosition, 1);
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return { type: "unsupported" };
  }
  const map = TableMap.get(table);
  if (insertion.columnIndex >= 0 && insertion.columnIndex <= map.width) {
    const overflow = describeUnplacedCellTexts({
      cellTexts,
      capacity: getInsertedPhysicalColumnRows(map, table, insertion.columnIndex).length,
      target: "column"
    });
    if (overflow !== null) {
      return { type: "payloadDoesNotFit", message: overflow };
    }
  }
  const actions = buildTableColumnInsertionActions({
    map,
    table,
    columnIndex: insertion.columnIndex,
    cellTexts
  });
  if (!actions || revision && actions.some(({ type }) => type === "setColspan")) {
    return { type: "unsupported" };
  }
  const mapFrom = tr.mapping.maps.length;
  let markedCells = 0;
  for (const action of actions) {
    const position = tr.mapping.slice(mapFrom).map(tablePosition + 1 + action.position);
    if (action.type === "setColspan") {
      tr.setNodeMarkup(position, undefined, action.attrs);
      continue;
    }
    if (action.type === "growOmittedSlot") {
      tr.setNodeAttribute(position, "colspan", action.colspan);
      continue;
    }
    const cell = revision ? action.cell.type.create({
      ...action.cell.attrs,
      cellMarker: {
        kind: "ins",
        info: cellRevision(revision, markedCells++)
      }
    }, action.cell.content) : action.cell;
    tr.insert(position, cell);
  }
  reconcileTableGridAfterColumnInsertion({
    tr,
    tablePosition,
    previousTable: table,
    insertedColumn: insertion.columnIndex
  });
  return applied(tr, revision, markedCells);
};
var applyTableColumnInsertions = ({
  tr,
  insertion,
  columnCount,
  cellTexts,
  revision
}) => {
  if (columnCount === 1)
    return applyTableColumnInsertion({ tr, insertion, cellTexts, revision });
  const table = tr.doc.nodeAt(tr.mapping.map(insertion.tablePosition, 1));
  if (!table || table.type.spec["tableRole"] !== "table") {
    return { type: "unsupported" };
  }
  const map = TableMap.get(table);
  if (insertion.columnIndex < 0 || insertion.columnIndex > map.width) {
    return { type: "unsupported" };
  }
  const rows = getInsertedPhysicalColumnRows(map, table, insertion.columnIndex).length;
  const overflow = describeUnplacedCellTexts({
    cellTexts,
    capacity: rows * columnCount,
    target: "column"
  });
  if (overflow !== null) {
    return { type: "payloadDoesNotFit", message: overflow };
  }
  const textsOf = (column) => {
    if (cellTexts === undefined)
      return;
    const texts = [];
    for (let row = 0;row < rows; row++) {
      const text = cellTexts[row * columnCount + column];
      if (text === undefined)
        break;
      texts.push(text);
    }
    return texts;
  };
  let transaction = tr;
  const revisionIds = [];
  for (let column = 0;column < columnCount; column++) {
    const result = applyTableColumnInsertion({
      tr: transaction,
      insertion: { ...insertion, columnIndex: insertion.columnIndex + column },
      cellTexts: textsOf(column),
      revision: revision === null ? null : cellRevision(revision, revisionIds.length)
    });
    if (result.type !== "applied")
      return result;
    transaction = result.transaction;
    revisionIds.push(...result.revisionIds);
  }
  return {
    type: "applied",
    transaction,
    revisionId: revisionIds.at(0) ?? null,
    revisionIds
  };
};
var applyTableColumnDeletion = ({
  tr,
  deletion,
  insertedColumnCount,
  revision,
  emptiedRows
}) => {
  const tablePosition = tr.mapping.map(deletion.tablePosition, 1);
  const table = tr.doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return { type: "unsupported" };
  }
  const map = TableMap.get(table);
  const columnIndex = deletion.columnIndex + insertedColumnCount;
  if (columnIndex < 0 || columnIndex >= map.width) {
    return { type: "unsupported" };
  }
  if (revision) {
    const cells = getTableColumnDeletionCellPositions({
      map,
      table,
      columnIndex
    });
    switch (cells.type) {
      case "unsupported":
        return cells;
      case "pendingTableChange":
        return {
          type: "pendingTableChange",
          message: "A cell of the column already carries a structural revision."
        };
      case "cells":
        break;
      default: {
        const unreachable = cells;
        return unreachable;
      }
    }
    const cellPositions = cells.positions;
    for (const [index, cellPosition] of cellPositions.entries()) {
      tr.setNodeAttribute(tablePosition + 1 + cellPosition, "cellMarker", {
        kind: "del",
        info: cellRevision(revision, index)
      });
    }
    markStructuralChange(tr);
    return applied(tr, revision, cellPositions.length);
  }
  if (map.width === 1) {
    const transaction = deleteTableNode({ tr, tablePosition, table });
    return transaction ? applied(transaction, null) : { type: "unsupported" };
  }
  removeColumn(tr, {
    map,
    table,
    tableStart: tablePosition + 1,
    left: columnIndex,
    top: 0,
    right: columnIndex + 1,
    bottom: map.height
  }, columnIndex);
  reconcileTableGridAfterColumnRemoval({
    tr,
    tablePosition,
    previousTable: table,
    removedColumn: columnIndex
  });
  if (emptiedRows) {
    markRowsEmptiedInBatch({
      tr,
      tablePosition,
      previousTable: table,
      emptied: emptiedRows
    });
  } else {
    removeRowsWithoutCells(tr, tablePosition, table);
  }
  return applied(tr, null);
};
var applyTableRowDeletion = ({
  tr,
  deletion,
  revision
}) => {
  if (revision) {
    const rowPosition = tr.mapping.map(deletion.rowPosition);
    const row = tr.doc.nodeAt(rowPosition);
    if (!row || row.type.spec["tableRole"] !== "row") {
      return { type: "unsupported" };
    }
    if (row.attrs["trIns"] != null || row.attrs["trDel"] != null) {
      return {
        type: "pendingTableChange",
        message: "A row already carries a structural revision."
      };
    }
    tr.setNodeAttribute(rowPosition, "trDel", revision);
    markTableRowContent({ tr, rowPosition, kind: "deletion", revision });
    markStructuralChange(tr);
    return applied(tr, revision);
  }
  const at = tr.doc.resolve(tr.mapping.map(deletion.rowPosition));
  const table = at.parent;
  if (table.type.spec["tableRole"] !== "table" || at.nodeAfter?.type.spec["tableRole"] !== "row") {
    return { type: "unsupported" };
  }
  const tablePosition = at.before();
  if (table.childCount === 1) {
    const transaction = deleteTableNode({ tr, tablePosition, table });
    return transaction ? applied(transaction, null) : { type: "unsupported" };
  }
  removeTableRow(tr, { map: TableMap.get(table), table, tableStart: at.start() }, at.index());
  return applied(tr, null);
};
var applied = (transaction, revision, revisionCount = 1) => ({
  type: "applied",
  transaction,
  revisionId: revision?.revisionId ?? null,
  revisionIds: revision ? Array.from({ length: revisionCount }, (_, index) => revision.revisionId + index) : []
});
var deleteTableNode = ({
  tr,
  tablePosition,
  table
}) => {
  const tableEnd = tablePosition + table.nodeSize;
  const resolved = tr.doc.resolve(tablePosition);
  const parent = resolved.parent;
  const tableIndex = resolved.index();
  if (parent.canReplace(tableIndex, tableIndex + 1)) {
    return tr.delete(tablePosition, tableEnd);
  }
  const emptyParagraph = tr.doc.type.schema.nodes["paragraph"]?.createAndFill();
  if (!emptyParagraph || !parent.canReplaceWith(tableIndex, tableIndex + 1, emptyParagraph.type, emptyParagraph.marks)) {
    return null;
  }
  return tr.replaceWith(tablePosition, tableEnd, emptyParagraph);
};
var buildTableRowInsertion = ({
  map,
  table,
  tableStart,
  rowIndex
}) => {
  const cells = [];
  const runMarks = [];
  const rowspanUpdates = [];
  let referenceRow = rowIndex > 0 ? -1 : 0;
  if (rowIsHeader(map, table, rowIndex + referenceRow)) {
    referenceRow = rowIndex === 0 || rowIndex === map.height ? null : 0;
  }
  for (let col = 0, index = map.width * rowIndex;col < map.width; col++, index++) {
    if (rowIndex > 0 && rowIndex < map.height && map.map[index] === map.map[index - map.width]) {
      const cellPosition = map.map[index];
      if (cellPosition === undefined) {
        return null;
      }
      const cell = table.nodeAt(cellPosition);
      if (!cell) {
        return null;
      }
      const colspan = cell.attrs["colspan"];
      if (typeof colspan !== "number" || colspan < 1) {
        return null;
      }
      rowspanUpdates.push(cellPosition);
      col += colspan - 1;
      index += colspan - 1;
      continue;
    }
    const referencePosition = referenceRow === null ? undefined : map.map[index + referenceRow * map.width];
    const reference = referencePosition === undefined ? null : table.nodeAt(referencePosition);
    const shape = reference === null || referencePosition === undefined ? null : tableCellShapeFrom({
      neighbour: reference,
      columnOffset: col - map.colCount(referencePosition)
    });
    const cell = shape?.cell ?? reference?.type.createAndFill() ?? tableNodeTypes(table.type.schema).cell.createAndFill();
    if (!cell) {
      return null;
    }
    cells.push(cell);
    runMarks.push(shape?.runMarks ?? []);
  }
  if (cells.length === 0) {
    return null;
  }
  let rowPosition = tableStart;
  for (let index = 0;index < rowIndex; index++) {
    rowPosition += table.child(index).nodeSize;
  }
  return {
    tableStart,
    rowPosition,
    rowType: tableNodeTypes(table.type.schema).row,
    cells,
    runMarks,
    rowspanUpdates,
    columnCount: map.width
  };
};
var CELL_LINE_BREAK_PATTERN = /\r\n|\r|\n/;
var splitCellParagraphTexts = (text) => text.split(CELL_LINE_BREAK_PATTERN);
var populateTableRow = (row, cellTexts, runMarks) => {
  if (cellTexts === undefined) {
    return row;
  }
  const cells = [];
  row.forEach((cell, _offset, index) => {
    const text = cellTexts[index] ?? "";
    const paragraph = cell.firstChild;
    if (!paragraph?.isTextblock) {
      cells.push(cell);
      return;
    }
    const attrs = stripBlockIdentityAttrs(paragraph.attrs);
    const marks = runMarks[index] ?? [];
    const paragraphs = splitCellParagraphTexts(text).map((line) => paragraph.type.create(attrs, line.length > 0 ? row.type.schema.text(line, marks) : null));
    cells.push(cell.type.create(cell.attrs, paragraphs));
  });
  return row.type.create(row.attrs, cells);
};
var getInsertedPhysicalColumnRows = (map, table, columnIndex) => {
  const rows = [];
  for (let row = 0;row < map.height; row++) {
    const index = row * map.width + columnIndex;
    const crossesColspan = columnIndex > 0 && columnIndex < map.width && map.map[index - 1] === map.map[index];
    if (!crossesColspan && omittedSlotTakingColumn(map, table, row, columnIndex) === null) {
      rows.push(row);
    }
  }
  return rows;
};
var expandTableCellColspan = (cell, colspanOffset) => {
  const colspan = cell.attrs["colspan"];
  const rowspan = cell.attrs["rowspan"];
  const colwidth = cell.attrs["colwidth"];
  if (typeof colspan !== "number" || !Number.isInteger(colspan) || colspan < 1 || typeof rowspan !== "number" || !Number.isInteger(rowspan) || rowspan < 1 || !Number.isInteger(colspanOffset) || colspanOffset < 0 || colspanOffset > colspan) {
    return null;
  }
  if (colwidth !== null && !Array.isArray(colwidth)) {
    return null;
  }
  if (Array.isArray(colwidth) && !colwidth.every((width) => typeof width === "number")) {
    return null;
  }
  const nextColwidth = Array.isArray(colwidth) ? [...colwidth] : null;
  nextColwidth?.splice(colspanOffset, 0, 0);
  return {
    ...cell.attrs,
    colspan: colspan + 1,
    colwidth: nextColwidth
  };
};
var populateTableCell = (cell, text) => {
  const paragraph = cell.firstChild;
  if (!paragraph?.isTextblock) {
    return null;
  }
  const attrs = stripBlockIdentityAttrs(paragraph.attrs);
  const paragraphs = splitCellParagraphTexts(text).map((line) => paragraph.type.create(attrs, line.length > 0 ? cell.type.schema.text(line) : null));
  return cell.type.create(cell.attrs, paragraphs);
};
var buildTableColumnInsertionActions = ({
  map,
  table,
  columnIndex,
  cellTexts
}) => {
  if (columnIndex < 0 || columnIndex > map.width) {
    return null;
  }
  const physicalRows = getInsertedPhysicalColumnRows(map, table, columnIndex);
  if ((cellTexts?.length ?? 0) > physicalRows.length) {
    return null;
  }
  let referenceColumn = columnIndex > 0 ? -1 : 0;
  if (columnIsHeader(map, table, columnIndex + referenceColumn)) {
    referenceColumn = columnIndex === 0 || columnIndex === map.width ? null : 0;
  }
  const actions = [];
  let physicalCellIndex = 0;
  for (let row = 0;row < map.height; row++) {
    const index = row * map.width + columnIndex;
    const omitted = omittedSlotTakingColumn(map, table, row, columnIndex);
    if (omitted !== null) {
      actions.push({
        type: "growOmittedSlot",
        position: omitted,
        colspan: (Number(table.nodeAt(omitted)?.attrs["colspan"]) || 1) + 1
      });
      continue;
    }
    if (columnIndex > 0 && columnIndex < map.width && map.map[index - 1] === map.map[index]) {
      const position = map.map[index];
      if (position === undefined) {
        return null;
      }
      const cell = table.nodeAt(position);
      if (!cell) {
        return null;
      }
      const colspanOffset = columnIndex - map.colCount(position);
      const attrs = expandTableCellColspan(cell, colspanOffset);
      if (!attrs) {
        return null;
      }
      actions.push({ type: "setColspan", position, attrs });
      row += Number(cell.attrs["rowspan"]) - 1;
      continue;
    }
    const referencePosition = referenceColumn === null ? undefined : map.map[index + referenceColumn];
    const cellType = referencePosition === undefined ? tableNodeTypes(table.type.schema).cell : table.nodeAt(referencePosition)?.type;
    const cell = cellType?.createAndFill();
    if (!cell) {
      return null;
    }
    const populatedCell = populateTableCell(cell, cellTexts?.[physicalCellIndex] ?? "");
    if (!populatedCell) {
      return null;
    }
    actions.push({
      type: "insertCell",
      position: map.positionAt(row, columnIndex, table),
      cell: populatedCell
    });
    physicalCellIndex++;
  }
  return actions;
};
var getTableColumnDeletionCellPositions = ({
  map,
  table,
  columnIndex
}) => {
  if (columnIndex < 0 || columnIndex >= map.width) {
    return { type: "unsupported" };
  }
  const positions = new Set;
  let pendingCellChange = false;
  for (let row = 0;row < map.height; row++) {
    const position = map.map[row * map.width + columnIndex];
    if (position === undefined) {
      return { type: "unsupported" };
    }
    const cell = table.nodeAt(position);
    if (cell?.attrs["_omittedGridSlot"])
      continue;
    const tableRole = cell?.type.spec["tableRole"];
    if (!cell || tableRole !== "cell" && tableRole !== "header_cell" || cell.attrs["colspan"] !== 1) {
      return { type: "unsupported" };
    }
    pendingCellChange ||= cell.attrs["cellMarker"] != null;
    positions.add(position);
  }
  return pendingCellChange ? { type: "pendingTableChange" } : { type: "cells", positions: [...positions] };
};
export {
  applyTableColumnDeletion,
  applyTableColumnInsertion,
  applyTableColumnInsertions,
  applyTableRowDeletion,
  applyTableRowInsertion,
  describeUnplacedCellTexts,
  findTableColumnInsertion,
  findTableRowInsertion,
  getInsertedPhysicalColumnRows,
  getTableColumnCoordinateKey,
  markTableRowContent,
  splitCellParagraphTexts
};
