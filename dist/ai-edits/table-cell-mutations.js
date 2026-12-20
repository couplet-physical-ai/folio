// src/ai-edits/table-cell-mutations.ts
import { Result } from "better-result";
import { Fragment } from "prosemirror-model";
import { TableMap } from "prosemirror-tables";
import {
  decodeTableCellParagraphSourcePayload,
  restoreTableCellsWithParagraphPropertySources,
  transportTableCellsWithParagraphPropertySources
} from "../docx/paragraphPropertySource.js";
import { expectTableCellAttrs } from "../prosemirror/attrs/index.js";
import { standaloneTableCellFromProseMirror } from "../prosemirror/conversion/fromProseDoc.js";
import { standaloneTableCellToProseMirror } from "../prosemirror/conversion/toProseDoc.js";
import { markStructuralChange } from "../prosemirror/paragraphChangeTrackerMeta.js";
import { removeRowsWithoutCells } from "../prosemirror/tableGridMutation.js";
import {
  tableRectanglesEqual
} from "./table-mutation-plan.js";
import { tableRectangleCutsMergedCell } from "./table-targets.js";
var mergeTableRectangle = ({
  tr,
  tablePosition,
  table,
  rectangle
}) => {
  const map = TableMap.get(table);
  if (rectangle.left < 0 || rectangle.top < 0 || rectangle.right > map.width || rectangle.bottom > map.height || rectangle.left >= rectangle.right || rectangle.top >= rectangle.bottom || rectangle.right - rectangle.left === 1 && rectangle.bottom - rectangle.top === 1 || tableRectangleCutsMergedCell(map, rectangle)) {
    return null;
  }
  const tableStart = tablePosition + 1;
  const seen = new Set;
  const cells = [];
  const topRowCells = [];
  let appendedContent = Fragment.empty;
  for (let row = rectangle.top;row < rectangle.bottom; row++) {
    for (let column = rectangle.left;column < rectangle.right; column++) {
      const cellPosition = map.map[row * map.width + column];
      if (cellPosition === undefined || seen.has(cellPosition)) {
        continue;
      }
      const cell = table.nodeAt(cellPosition);
      if (!cell || cell.attrs["_omittedGridSlot"]) {
        return null;
      }
      seen.add(cellPosition);
      cells.push({ position: cellPosition, cell });
      if (row === rectangle.top) {
        topRowCells.push(cell);
      }
      if (cells.length > 1 && !isEmptyTableCell(cell)) {
        appendedContent = appendedContent.append(cell.content);
      }
    }
  }
  const merged = cells.at(0);
  if (!merged || cells.length < 2) {
    return null;
  }
  const colspan = merged.cell.attrs["colspan"];
  const rowspan = merged.cell.attrs["rowspan"];
  const colwidth = merged.cell.attrs["colwidth"];
  if (typeof colspan !== "number" || !Number.isInteger(colspan) || colspan < 1 || typeof rowspan !== "number" || !Number.isInteger(rowspan) || rowspan < 1 || colwidth !== null && colwidth !== undefined && (!Array.isArray(colwidth) || colwidth.length !== colspan || !colwidth.every((width) => typeof width === "number"))) {
    return null;
  }
  const mergedColspan = rectangle.right - rectangle.left;
  const nextColwidth = mergeTopRowColwidths(topRowCells, mergedColspan);
  const preferredWidth = mergeTopRowPreferredWidths(topRowCells);
  const mapFrom = tr.mapping.maps.length;
  for (const { position: cellPosition, cell } of cells.slice(1)) {
    const position = tr.mapping.slice(mapFrom).map(tableStart + cellPosition);
    tr = tr.delete(position, position + cell.nodeSize);
  }
  const absoluteMergedPosition = tableStart + merged.position;
  tr = tr.setNodeMarkup(absoluteMergedPosition, undefined, {
    ...merged.cell.attrs,
    colspan: mergedColspan,
    rowspan: rectangle.bottom - rectangle.top,
    colwidth: nextColwidth,
    width: preferredWidth.type === "value" ? preferredWidth.width : null,
    widthType: preferredWidth.type === "value" ? preferredWidth.widthType : null,
    _authoredWidth: preferredWidth.type === "value" ? { value: preferredWidth.width, type: preferredWidth.widthType } : null
  });
  if (appendedContent.size > 0) {
    const contentEnd = absoluteMergedPosition + 1 + merged.cell.content.size;
    const contentStart = isEmptyTableCell(merged.cell) ? absoluteMergedPosition + 1 : contentEnd;
    tr = tr.replaceWith(contentStart, contentEnd, appendedContent);
  }
  removeRowsWithoutCells(tr, tablePosition, table);
  return tr;
};
var mergeTopRowColwidths = (cells, mergedColspan) => {
  const widths = [];
  for (const cell of cells) {
    const colspan = cell.attrs["colspan"];
    const colwidth = cell.attrs["colwidth"];
    if (typeof colspan !== "number" || !Number.isInteger(colspan) || colspan < 1 || !Array.isArray(colwidth) || colwidth.length !== colspan || !colwidth.every((width) => typeof width === "number" && width > 0)) {
      return null;
    }
    widths.push(...colwidth);
  }
  return widths.length === mergedColspan ? widths : null;
};
var mergeTopRowPreferredWidths = (cells) => {
  let width = 0;
  let widthType;
  for (const cell of cells) {
    const stated = expectTableCellAttrs(cell)._authoredWidth;
    if (stated === undefined || !Number.isFinite(stated.value) || stated.type !== "dxa" && stated.type !== "pct" || widthType !== undefined && stated.type !== widthType) {
      return { type: "absent" };
    }
    width += stated.value;
    widthType = stated.type;
  }
  return widthType === undefined ? { type: "absent" } : { type: "value", width, widthType };
};
var mergeTrackedVerticalTableCells = ({
  tr,
  tablePosition,
  table,
  rectangle,
  revisionId,
  author,
  date
}) => {
  const map = TableMap.get(table);
  if (rectangle.right - rectangle.left !== 1 || rectangle.bottom - rectangle.top < 2 || rectangle.left < 0 || rectangle.top < 0 || rectangle.right > map.width || rectangle.bottom > map.height || tableRectangleCutsMergedCell(map, rectangle)) {
    return null;
  }
  const cells = [];
  for (let row = rectangle.top;row < rectangle.bottom; row++) {
    const position = map.map[row * map.width + rectangle.left];
    if (position === undefined) {
      return null;
    }
    const cell = table.nodeAt(position);
    if (cell?.attrs["_omittedGridSlot"]) {
      return null;
    }
    if (!cell || !tableRectanglesEqual(map.findCell(position), {
      left: rectangle.left,
      top: row,
      right: rectangle.right,
      bottom: row + 1
    })) {
      return null;
    }
    const attrs = expectTableCellAttrs(cell);
    if (attrs.colspan !== 1 || attrs.rowspan !== 1 || attrs.cellMarker !== undefined || attrs._docxVMergeContinuationCells !== undefined && attrs._docxVMergeContinuationCells !== null || attrs._preserveVMergeRestart === true || attrs._originalFormatting?.vMerge !== undefined) {
      return null;
    }
    cells.push({ position, cell });
  }
  const origin = cells.at(0);
  const leavesRowWithoutCells = cells.slice(1).some(({ position }) => table.child(map.findCell(position).top).childCount === 1);
  if (!origin || leavesRowWithoutCells || cells.length !== rectangle.bottom - rectangle.top || cells.some(({ cell }) => cell.type !== origin.cell.type) || cells.slice(1).some(({ cell }) => !isEmptyTableCell(cell))) {
    return null;
  }
  const continuationCells = [];
  for (const { cell } of cells.slice(1)) {
    const continuation = standaloneTableCellFromProseMirror(cell);
    continuation.formatting = {
      ...continuation.formatting,
      vMerge: "continue"
    };
    continuation.structuralChange = {
      type: "tableCellMerge",
      info: { id: revisionId, author, date },
      verticalMerge: "continue",
      verticalMergeOriginal: "rest"
    };
    continuationCells.push(continuation);
  }
  const nextTr = mergeTableRectangle({ tr, tablePosition, table, rectangle });
  if (!nextTr) {
    return null;
  }
  nextTr.setNodeAttribute(tablePosition + 1 + origin.position, "_docxVMergeContinuationCells", transportTableCellsWithParagraphPropertySources(continuationCells));
  markStructuralChange(nextTr);
  return nextTr;
};
var splitTableRectangle = ({
  tr,
  tablePosition,
  table,
  rectangle
}) => {
  const map = TableMap.get(table);
  if (rectangle.left < 0 || rectangle.top < 0 || rectangle.right > map.width || rectangle.bottom > map.height || rectangle.left >= rectangle.right || rectangle.top >= rectangle.bottom || rectangle.right - rectangle.left === 1 && rectangle.bottom - rectangle.top === 1) {
    return null;
  }
  const cellPosition = map.map[rectangle.top * map.width + rectangle.left];
  if (cellPosition === undefined) {
    return null;
  }
  const cellRectangle = map.findCell(cellPosition);
  if (!tableRectanglesEqual(cellRectangle, rectangle)) {
    return null;
  }
  const cell = table.nodeAt(cellPosition);
  if (!cell) {
    return null;
  }
  const colspan = cell.attrs["colspan"];
  const rowspan = cell.attrs["rowspan"];
  const colwidth = cell.attrs["colwidth"];
  if (typeof colspan !== "number" || !Number.isInteger(colspan) || colspan !== rectangle.right - rectangle.left || typeof rowspan !== "number" || !Number.isInteger(rowspan) || rowspan !== rectangle.bottom - rectangle.top || colwidth !== null && colwidth !== undefined && (!Array.isArray(colwidth) || colwidth.length !== colspan || !colwidth.every((width) => typeof width === "number"))) {
    return null;
  }
  const baseAttrs = {
    ...cell.attrs,
    colspan: 1,
    rowspan: 1,
    _preserveVMergeRestart: null,
    _docxVMergeContinuationCells: null
  };
  const attrsByColumn = Array.from({ length: colspan }, (_, index) => ({
    ...baseAttrs,
    colwidth: Array.isArray(colwidth) && typeof colwidth[index] === "number" && colwidth[index] > 0 ? [colwidth[index]] : null
  }));
  const tableStart = tablePosition + 1;
  const insertions = [];
  for (let row = rectangle.top;row < rectangle.bottom; row++) {
    let position = map.positionAt(row, rectangle.left, table);
    if (row === rectangle.top) {
      position += cell.nodeSize;
    }
    for (let column = rectangle.left;column < rectangle.right; column++) {
      if (row === rectangle.top && column === rectangle.left) {
        continue;
      }
      const attrs = attrsByColumn[column - rectangle.left];
      const nextCell = attrs ? cell.type.createAndFill(attrs) : null;
      if (!nextCell) {
        return null;
      }
      insertions.push({ position: tableStart + position, cell: nextCell });
    }
  }
  const mapFrom = tr.mapping.maps.length;
  for (const insertion of insertions) {
    tr = tr.insert(tr.mapping.slice(mapFrom).map(insertion.position, 1), insertion.cell);
  }
  return tr.setNodeMarkup(tableStart + cellPosition, undefined, attrsByColumn[0]);
};
var splitTrackedVerticalTableCell = ({
  tr,
  tablePosition,
  table,
  rectangle,
  revisionId,
  author,
  date
}) => {
  const map = TableMap.get(table);
  if (rectangle.right - rectangle.left !== 1 || rectangle.bottom - rectangle.top < 2 || rectangle.left < 0 || rectangle.top < 0 || rectangle.right > map.width || rectangle.bottom > map.height) {
    return null;
  }
  const relativeCellPosition = map.map[rectangle.top * map.width + rectangle.left];
  if (relativeCellPosition === undefined) {
    return null;
  }
  const cellRectangle = map.findCell(relativeCellPosition);
  if (!tableRectanglesEqual(cellRectangle, rectangle)) {
    return null;
  }
  const cell = table.nodeAt(relativeCellPosition);
  if (!cell) {
    return null;
  }
  const attrs = expectTableCellAttrs(cell);
  if (attrs.colspan !== 1 || attrs.rowspan !== rectangle.bottom - rectangle.top || attrs.cellMarker !== undefined) {
    return null;
  }
  const continuationPayload = attrs._docxVMergeContinuationCells === undefined || attrs._docxVMergeContinuationCells === null ? null : decodeTableCellParagraphSourcePayload(attrs._docxVMergeContinuationCells);
  const continuationCells = continuationPayload?.cells;
  if (continuationCells !== undefined && continuationCells.length !== rectangle.bottom - rectangle.top - 1) {
    return null;
  }
  const restoredContinuationCells = continuationPayload ? restoreTableCellsWithParagraphPropertySources(continuationPayload) : undefined;
  const marker = {
    kind: "merge",
    info: { revisionId, author, date },
    verticalMergeOriginal: "continue"
  };
  const insertedCells = [];
  for (let index = 0;index < rectangle.bottom - rectangle.top - 1; index++) {
    const source = continuationCells?.[index];
    if (source?.structuralChange !== undefined) {
      return null;
    }
    const restoredSource = restoredContinuationCells?.[index];
    if (source && !restoredSource) {
      return null;
    }
    const insertedCell = restoredSource ? trackedSplitCellFromStoredSource({
      origin: cell,
      source: restoredSource,
      marker
    }) : cell.type.createAndFill({
      ...cell.attrs,
      rowspan: 1,
      cellMarker: marker,
      _originalFormatting: formattingWithoutVerticalMerge(attrs._originalFormatting),
      _preserveVMergeRestart: null,
      _docxVMergeContinuationCells: null
    });
    if (!insertedCell) {
      return null;
    }
    insertedCells.push(insertedCell);
  }
  const tableStart = tablePosition + 1;
  const mapFrom = tr.mapping.maps.length;
  for (const [index, insertedCell] of insertedCells.entries()) {
    const row = rectangle.top + index + 1;
    const position = tableStart + map.positionAt(row, rectangle.left, table);
    tr = tr.insert(tr.mapping.slice(mapFrom).map(position, 1), insertedCell);
  }
  tr = tr.setNodeMarkup(tableStart + relativeCellPosition, undefined, {
    ...cell.attrs,
    rowspan: 1,
    _originalFormatting: formattingWithoutVerticalMerge(attrs._originalFormatting),
    _preserveVMergeRestart: null,
    _docxVMergeContinuationCells: null
  });
  markStructuralChange(tr);
  return tr;
};
var isEmptyTableCell = (cell) => cell.childCount === 1 && cell.firstChild?.isTextblock === true && cell.firstChild.childCount === 0;
var trackedSplitCellFromStoredSource = ({
  origin,
  source,
  marker
}) => {
  if (source.formatting?.gridSpan !== undefined && source.formatting.gridSpan > 1) {
    return null;
  }
  const formatting = formattingWithoutVerticalMerge(source.formatting);
  const restoredSource = {
    type: "tableCell",
    ...formatting ? { formatting } : {},
    ...source.propertyChanges ? { propertyChanges: source.propertyChanges } : {},
    content: source.content
  };
  const converted = standaloneTableCellToProseMirror(restoredSource, origin.type.name === "tableHeader" ? "tableHeader" : "tableCell");
  const compatible = Result.try(() => origin.type.schema.nodeFromJSON(converted.toJSON())).unwrapOr(null);
  if (!compatible) {
    return null;
  }
  return compatible.type.create({
    ...compatible.attrs,
    rowspan: 1,
    cellMarker: marker,
    _preserveVMergeRestart: null,
    _docxVMergeContinuationCells: null
  }, compatible.content);
};
var formattingWithoutVerticalMerge = (formatting) => {
  if (!formatting) {
    return;
  }
  const next = { ...formatting };
  delete next.vMerge;
  return next;
};
export {
  isEmptyTableCell,
  mergeTableRectangle,
  mergeTrackedVerticalTableCells,
  splitTableRectangle,
  splitTrackedVerticalTableCell
};
