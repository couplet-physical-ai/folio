// src/layout-bridge/convert/fixedTableColumnWidths.ts
import {
  expectTableCellAttrs,
  expectTableRowAttrs
} from "../../prosemirror/attrs/index.js";
import { rowGridOmissions } from "../../prosemirror/rowGridOmissions.js";
var fixedTableColumnWidths = (table, grid) => {
  const preferred = new Map;
  for (let rowIndex = 0;rowIndex < table.childCount; rowIndex++) {
    const row = table.child(rowIndex);
    const rowAttrs = expectTableRowAttrs(row);
    if (rowAttrs.trIns || rowAttrs.trDel || rowAttrs.hidden) {
      return grid;
    }
    let column = rowGridOmissions(row, 0).gridBefore;
    for (let cellIndex = 0;cellIndex < row.childCount; cellIndex++) {
      const attrs = expectTableCellAttrs(row.child(cellIndex));
      if (attrs._omittedGridSlot) {
        continue;
      }
      const width = attrs._authoredWidth;
      if (attrs.colspan !== 1 || attrs.rowspan !== 1 || attrs._preserveVMergeRestart || attrs._originalFormatting?.vMerge !== undefined || !width || width.type !== "dxa" || !Number.isFinite(width.value) || width.value <= 0) {
        return grid;
      }
      if (column < grid.length) {
        preferred.set(column, Math.max(preferred.get(column) ?? 0, width.value));
      }
      column++;
    }
  }
  return grid.map((width, column) => preferred.get(column) ?? width);
};
export {
  fixedTableColumnWidths
};
