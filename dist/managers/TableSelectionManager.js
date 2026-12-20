// src/managers/TableSelectionManager.ts
import { cloneDocumentWithParagraphPropertySources } from "../docx/paragraphPropertySource.js";
import {
  readModel
} from "../types/documentModel.js";
import {
  addColumn,
  addRow,
  createTableContext,
  deleteColumn,
  deleteRow,
  getColumnCount,
  mergeCells,
  splitCell
} from "../utils/tableOperations.js";
import { Subscribable } from "./Subscribable.js";
var TABLE_DATA_ATTRIBUTES = {
  TABLE_INDEX: "data-table-index",
  ROW_INDEX: "data-row",
  COLUMN_INDEX: "data-col",
  TABLE_CELL: "data-table-cell"
};
function findTableFromClick(target, container) {
  if (!(target instanceof Element)) {
    return null;
  }
  let current = target;
  while (current && current !== container) {
    if (current.tagName === "TD" || current.tagName === "TH") {
      const rowAttr = current.getAttribute(TABLE_DATA_ATTRIBUTES.ROW_INDEX);
      const colAttr = current.getAttribute(TABLE_DATA_ATTRIBUTES.COLUMN_INDEX);
      if (rowAttr !== null && colAttr !== null) {
        let tableElement = current;
        while (tableElement && tableElement !== container) {
          if (tableElement.tagName === "TABLE") {
            const tableIndexAttr = tableElement.getAttribute(TABLE_DATA_ATTRIBUTES.TABLE_INDEX);
            if (tableIndexAttr !== null) {
              return {
                tableIndex: Number.parseInt(tableIndexAttr, 10),
                rowIndex: Number.parseInt(rowAttr, 10),
                columnIndex: Number.parseInt(colAttr, 10)
              };
            }
            break;
          }
          tableElement = tableElement.parentElement;
        }
      }
      break;
    }
    current = current.parentElement;
  }
  return null;
}
function getTableFromDocument(doc, tableIndex) {
  let currentTableIndex = 0;
  for (const block of doc.package.document.content) {
    if (block.type === "table") {
      if (currentTableIndex === tableIndex) {
        return block;
      }
      currentTableIndex++;
    }
  }
  return null;
}
function updateTableInDocument(doc, tableIndex, newTable) {
  let currentTableIndex = 0;
  const newContent = doc.package.document.content.map((block) => {
    if (block.type === "table") {
      if (currentTableIndex === tableIndex) {
        currentTableIndex++;
        return newTable;
      }
      currentTableIndex++;
    }
    return block;
  });
  return {
    ...doc,
    package: {
      ...doc.package,
      document: {
        ...doc.package.document,
        content: newContent
      }
    }
  };
}
function deleteTableFromDocument(doc, tableIndex) {
  let currentTableIndex = 0;
  const newContent = doc.package.document.content.filter((block) => {
    if (block.type === "table") {
      const shouldDelete = currentTableIndex === tableIndex;
      currentTableIndex++;
      return !shouldDelete;
    }
    return true;
  });
  return {
    ...doc,
    package: {
      ...doc.package,
      document: {
        ...doc.package.document,
        content: newContent
      }
    }
  };
}
var EMPTY_SELECTION = {
  context: null,
  table: null,
  tableIndex: null,
  rowIndex: null,
  columnIndex: null
};

class TableSelectionManager extends Subscribable {
  constructor() {
    super(EMPTY_SELECTION);
  }
  selectCellCoordinates(coords) {
    this.setSnapshot({
      context: null,
      table: null,
      tableIndex: coords.tableIndex,
      rowIndex: coords.rowIndex,
      columnIndex: coords.columnIndex
    });
  }
  selectCell(doc, coords) {
    const table = getTableFromDocument(readModel(doc), coords.tableIndex);
    if (!table) {
      this.setSnapshot(EMPTY_SELECTION);
      return null;
    }
    const selection = {
      tableIndex: coords.tableIndex,
      rowIndex: coords.rowIndex,
      columnIndex: coords.columnIndex
    };
    const context = createTableContext(table, selection);
    this.setSnapshot({
      context,
      table,
      tableIndex: coords.tableIndex,
      rowIndex: coords.rowIndex,
      columnIndex: coords.columnIndex
    });
    return context;
  }
  clearSelection() {
    this.setSnapshot(EMPTY_SELECTION);
  }
  isCellSelected(tableIndex, rowIndex, columnIndex) {
    const snapshot = this.getSnapshot();
    return snapshot.tableIndex === tableIndex && snapshot.rowIndex === rowIndex && snapshot.columnIndex === columnIndex;
  }
  handleAction(doc, action) {
    const { context, tableIndex, rowIndex, columnIndex } = this.getSnapshot();
    if (context === null || tableIndex === null || rowIndex === null || columnIndex === null) {
      return { type: "noop" };
    }
    const owned = cloneDocumentWithParagraphPropertySources(doc);
    const table = getTableFromDocument(owned, tableIndex);
    if (table === null) {
      return { type: "noop" };
    }
    let newTable = null;
    let newRowIndex = rowIndex;
    let newColumnIndex = columnIndex;
    switch (action) {
      case "addRowAbove":
        newTable = addRow(table, rowIndex, "before");
        newRowIndex = rowIndex + 1;
        break;
      case "addRowBelow":
        newTable = addRow(table, rowIndex, "after");
        break;
      case "addColumnLeft":
        newTable = addColumn(table, columnIndex, "before");
        newColumnIndex = columnIndex + 1;
        break;
      case "addColumnRight":
        newTable = addColumn(table, columnIndex, "after");
        break;
      case "deleteRow":
        if (table.rows.length > 1) {
          newTable = deleteRow(table, rowIndex);
          if (newRowIndex >= newTable.rows.length) {
            newRowIndex = newTable.rows.length - 1;
          }
        }
        break;
      case "deleteColumn": {
        const colCount = getColumnCount(table);
        if (colCount > 1) {
          newTable = deleteColumn(table, columnIndex);
          const newColCount = getColumnCount(newTable);
          if (newColumnIndex >= newColCount) {
            newColumnIndex = newColCount - 1;
          }
        }
        break;
      }
      case "mergeCells":
        if (context.selection.selectedCells) {
          newTable = mergeCells(table, context.selection);
        }
        break;
      case "splitCell":
        if (context.canSplitCell) {
          newTable = splitCell(table, rowIndex, columnIndex);
        }
        break;
      case "deleteTable": {
        const newDoc = deleteTableFromDocument(owned, tableIndex);
        this.clearSelection();
        return { type: "deleted", document: newDoc };
      }
      case "borderAll":
      case "borderBottom":
      case "borderInside":
      case "borderLeft":
      case "borderNone":
      case "borderOutside":
      case "borderRight":
      case "borderTop":
      case "selectColumn":
      case "selectRow":
      case "selectTable":
        break;
    }
    if (!newTable) {
      return { type: "noop" };
    }
    const newDoc = updateTableInDocument(owned, tableIndex, newTable);
    const nextContext = this.selectCell(newDoc, {
      tableIndex,
      rowIndex: newRowIndex,
      columnIndex: newColumnIndex
    });
    if (!nextContext) {
      return { type: "noop" };
    }
    return { type: "updated", document: newDoc, context: nextContext };
  }
}
export {
  TABLE_DATA_ATTRIBUTES,
  TableSelectionManager,
  deleteTableFromDocument,
  findTableFromClick,
  getTableFromDocument,
  updateTableInDocument
};
