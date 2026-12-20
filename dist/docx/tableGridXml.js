// src/docx/tableGridXml.ts
import {
  declaredUnmeasuredColumnCount,
  inferredTableColumnCount,
  MAX_TABLE_GRID_COLUMNS as MAX_GRID_COLUMNS,
  statedTableColumnWidths
} from "@stll/docx-core/model";
import { serializeTableGeometryChange } from "./reviewResolutionProvenance.js";
import { intAttr } from "./serializer/xmlUtils.js";
var gridColumnCount = inferredTableColumnCount;
var liveGridColumnCount = (table) => {
  const measured = table.columnWidths?.length ?? 0;
  if (measured > 0)
    return measured;
  const declared = declaredUnmeasuredColumnCount(table.unmeasuredColumnCount);
  if (declared !== undefined)
    return declared;
  const change = table.formatting?.gridChange;
  const geometry = change?.geometryChange;
  if (change === undefined || geometry === undefined)
    return gridColumnCount(table);
  if (geometry.type === "mergeCells")
    return change.columnWidths.length;
  const ids = new Set(geometry.revisionIds);
  const rows = table.rows.map((row) => ({
    ...row,
    cells: row.cells.filter(({ structuralChange }) => structuralChange?.type !== "tableCellDeletion" || !ids.has(structuralChange.info.id))
  }));
  return gridColumnCount({ ...table, rows });
};
var serializeGridColumns = (widths) => widths.map((width) => width === undefined ? "<w:gridCol/>" : `<w:gridCol w:w="${intAttr(width)}"/>`).join("");
var serializeTableGridChange = (change) => {
  const { id, columnWidths } = change;
  const columns = serializeGridColumns(columnWidths);
  return `<w:tblGridChange w:id="${intAttr(id)}"${serializeTableGeometryChange(change)}><w:tblGrid>${columns}</w:tblGrid></w:tblGridChange>`;
};
var modelTableGrid = (table) => {
  const change = table.formatting?.gridChange;
  const gridChange = change === undefined ? "" : serializeTableGridChange(change);
  const columnWidths = table.columnWidths === undefined ? undefined : statedTableColumnWidths(table);
  if (columnWidths && columnWidths.length > 0) {
    const columns = serializeGridColumns(columnWidths);
    return `<w:tblGrid>${columns}${gridChange}</w:tblGrid>`;
  }
  const columns = liveGridColumnCount(table);
  return columns === 0 && gridChange === "" ? "<w:tblGrid/>" : `<w:tblGrid>${"<w:gridCol/>".repeat(columns)}${gridChange}</w:tblGrid>`;
};
export {
  MAX_GRID_COLUMNS,
  gridColumnCount,
  liveGridColumnCount,
  modelTableGrid
};
