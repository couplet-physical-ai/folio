// src/utils/tableOperations.ts
import { finalizeParagraphFormatting } from "@stll/docx-core/model";
import { TABLE_JUSTIFICATION_VALUES } from "../types/documentEnumValues.js";
var TABLE_PROPERTY_JUSTIFICATION_ORDER = {
  left: 0,
  center: 1,
  right: 2,
  start: 3,
  end: 4
};
var TABLE_PROPERTY_JUSTIFICATIONS = Object.freeze(TABLE_JUSTIFICATION_VALUES.toSorted((left, right) => TABLE_PROPERTY_JUSTIFICATION_ORDER[left] - TABLE_PROPERTY_JUSTIFICATION_ORDER[right]));
var toTablePropertyJustification = (value) => {
  for (const justification of TABLE_PROPERTY_JUSTIFICATIONS) {
    if (value === justification) {
      return justification;
    }
  }
  return "left";
};
var getColumnCount = (table) => {
  let maxCols = 0;
  for (const row of table.rows) {
    let colCount = 0;
    for (const cell of row.cells) {
      colCount += cell.formatting?.gridSpan ?? 1;
    }
    maxCols = Math.max(maxCols, colCount);
  }
  return maxCols;
};
var getCellAt = (table, rowIndex, columnIndex) => {
  const row = table.rows[rowIndex];
  if (!row) {
    return null;
  }
  let currentCol = 0;
  for (const cell of row.cells) {
    const colspan = cell.formatting?.gridSpan ?? 1;
    if (columnIndex >= currentCol && columnIndex < currentCol + colspan) {
      return cell;
    }
    currentCol += colspan;
  }
  return null;
};
var createTableContext = (table, selection) => {
  const rowCount = table.rows.length;
  const columnCount = getColumnCount(table);
  const hasMultiCellSelection = !!(selection.selectedCells && (selection.selectedCells.startRow !== selection.selectedCells.endRow || selection.selectedCells.startCol !== selection.selectedCells.endCol));
  const currentCell = getCellAt(table, selection.rowIndex, selection.columnIndex);
  const canSplitCell = !!(currentCell && ((currentCell.formatting?.gridSpan ?? 1) > 1 || currentCell.formatting?.vMerge === "restart"));
  return {
    table,
    selection,
    hasMultiCellSelection,
    canSplitCell,
    rowCount,
    columnCount
  };
};
var emptyCellParagraph = () => {
  const formatting = finalizeParagraphFormatting({});
  return {
    type: "paragraph",
    content: [],
    ...formatting === undefined ? {} : { formatting }
  };
};
var createEmptyCell = () => ({
  type: "tableCell",
  content: [emptyCellParagraph()],
  formatting: {}
});
var createEmptyRow = (templateRow, columnCount) => {
  const cells = [];
  let colIndex = 0;
  for (const templateCell of templateRow.cells) {
    cells.push({
      type: "tableCell",
      content: [emptyCellParagraph()],
      formatting: (() => {
        if (!templateCell.formatting) {
          return {};
        }
        const { vMerge: _vm, ...rest } = templateCell.formatting;
        return rest;
      })()
    });
    colIndex += templateCell.formatting?.gridSpan ?? 1;
  }
  while (colIndex < columnCount) {
    cells.push(createEmptyCell());
    colIndex++;
  }
  return {
    type: "tableRow",
    cells,
    formatting: { ...templateRow.formatting, header: false }
  };
};
var addRow = (table, atIndex, position = "after") => {
  const newRows = [...table.rows];
  const insertIndex = position === "before" ? atIndex : atIndex + 1;
  const templateRow = table.rows[atIndex] ?? table.rows[0];
  if (!templateRow) {
    return table;
  }
  newRows.splice(insertIndex, 0, createEmptyRow(templateRow, getColumnCount(table)));
  return { ...table, rows: newRows };
};
var deleteRow = (table, rowIndex) => {
  if (table.rows.length <= 1) {
    return table;
  }
  return { ...table, rows: table.rows.filter((_, i) => i !== rowIndex) };
};
var addColumn = (table, atIndex, position = "after") => {
  const insertIndex = position === "before" ? atIndex : atIndex + 1;
  const newRows = table.rows.map((row) => {
    const newCells = [...row.cells];
    let currentCol = 0;
    let insertCellIndex = 0;
    for (let i = 0;i < row.cells.length; i++) {
      const colspan = row.cells[i]?.formatting?.gridSpan ?? 1;
      if (insertIndex <= currentCol + colspan) {
        insertCellIndex = position === "before" ? i : i + 1;
        break;
      }
      currentCol += colspan;
      insertCellIndex = i + 1;
    }
    newCells.splice(insertCellIndex, 0, createEmptyCell());
    return { ...row, cells: newCells };
  });
  let newColumnWidths = table.columnWidths;
  if (table.columnWidths && table.columnWidths.length > 0) {
    newColumnWidths = [...table.columnWidths];
    const templateWidth = table.columnWidths[atIndex] ?? table.columnWidths[0] ?? 1440;
    newColumnWidths.splice(insertIndex, 0, templateWidth);
  }
  return {
    ...table,
    rows: newRows,
    ...newColumnWidths !== undefined ? { columnWidths: newColumnWidths } : {}
  };
};
var deleteColumn = (table, columnIndex) => {
  if (getColumnCount(table) <= 1) {
    return table;
  }
  const newRows = table.rows.map((row) => {
    let currentCol = 0;
    const newCells = [];
    for (const cell of row.cells) {
      const colspan = cell.formatting?.gridSpan ?? 1;
      if (columnIndex >= currentCol && columnIndex < currentCol + colspan) {
        if (colspan > 1) {
          newCells.push({
            ...cell,
            formatting: { ...cell.formatting, gridSpan: colspan - 1 }
          });
        }
      } else {
        newCells.push(cell);
      }
      currentCol += colspan;
    }
    return { ...row, cells: newCells };
  });
  let newColumnWidths = table.columnWidths;
  if (table.columnWidths && table.columnWidths.length > columnIndex) {
    newColumnWidths = table.columnWidths.filter((_, i) => i !== columnIndex);
  }
  return {
    ...table,
    rows: newRows,
    ...newColumnWidths !== undefined ? { columnWidths: newColumnWidths } : {}
  };
};
var mergeCells = (table, selection) => {
  if (!selection.selectedCells) {
    return table;
  }
  const { startRow, startCol, endRow, endCol } = selection.selectedCells;
  const rowSpan = endRow - startRow + 1;
  const colSpan = endCol - startCol + 1;
  const newRows = table.rows.map((row, rowIndex) => {
    if (rowIndex < startRow || rowIndex > endRow) {
      return row;
    }
    const newCells = [];
    let currentCol = 0;
    for (const cell of row.cells) {
      const cellColSpan = cell.formatting?.gridSpan ?? 1;
      const cellEndCol = currentCol + cellColSpan - 1;
      const inSelection = currentCol <= endCol && cellEndCol >= startCol;
      if (!inSelection) {
        newCells.push(cell);
      } else if (rowIndex === startRow && currentCol === startCol) {
        newCells.push({
          ...cell,
          formatting: {
            ...cell.formatting,
            gridSpan: colSpan,
            ...rowSpan > 1 ? { vMerge: "restart" } : {}
          }
        });
      } else if (rowIndex > startRow && currentCol === startCol) {
        newCells.push({
          ...cell,
          formatting: {
            ...cell.formatting,
            gridSpan: colSpan,
            vMerge: "continue"
          }
        });
      }
      currentCol += cellColSpan;
    }
    return { ...row, cells: newCells };
  });
  return { ...table, rows: newRows };
};
var splitCell = (table, rowIndex, columnIndex) => {
  const cell = getCellAt(table, rowIndex, columnIndex);
  if (!cell) {
    return table;
  }
  const gridSpan = cell.formatting?.gridSpan ?? 1;
  const isVMergeStart = cell.formatting?.vMerge === "restart";
  if (gridSpan <= 1 && !isVMergeStart) {
    return table;
  }
  const newRows = table.rows.map((row, rIndex) => {
    if (rIndex !== rowIndex && !isVMergeStart) {
      return row;
    }
    const newCells = [];
    let currentCol = 0;
    for (const rowCell of row.cells) {
      const cellColSpan = rowCell.formatting?.gridSpan ?? 1;
      if (currentCol === columnIndex || currentCol <= columnIndex && columnIndex < currentCol + cellColSpan) {
        if (gridSpan > 1) {
          for (let i = 0;i < gridSpan; i++) {
            newCells.push({
              type: "tableCell",
              content: i === 0 ? rowCell.content : [emptyCellParagraph()],
              formatting: (() => {
                if (!rowCell.formatting) {
                  return {};
                }
                const {
                  gridSpan: _gs,
                  vMerge: _vm,
                  ...rest
                } = rowCell.formatting;
                return rest;
              })()
            });
          }
        } else if (isVMergeStart && rIndex === rowIndex) {
          newCells.push({
            ...rowCell,
            formatting: (() => {
              if (!rowCell.formatting) {
                return {};
              }
              const { vMerge: _vm, ...rest } = rowCell.formatting;
              return rest;
            })()
          });
        } else if (rowCell.formatting?.vMerge === "continue") {
          const { vMerge: _vm, ...restFormatting } = rowCell.formatting;
          newCells.push({
            type: "tableCell",
            content: [emptyCellParagraph()],
            formatting: restFormatting
          });
        } else {
          newCells.push(rowCell);
        }
      } else {
        newCells.push(rowCell);
      }
      currentCol += cellColSpan;
    }
    return { ...row, cells: newCells };
  });
  return { ...table, rows: newRows };
};
export {
  TABLE_PROPERTY_JUSTIFICATIONS,
  addColumn,
  addRow,
  createTableContext,
  deleteColumn,
  deleteRow,
  getCellAt,
  getColumnCount,
  mergeCells,
  splitCell,
  toTablePropertyJustification
};
