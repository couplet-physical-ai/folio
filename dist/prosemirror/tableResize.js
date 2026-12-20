// src/prosemirror/tableResize.ts
import { panic } from "better-result";
import {
  expectTableAttrs,
  expectTableCellAttrs,
  mergeTableAttrs,
  mergeTableCellAttrs
} from "./attrs/index.js";
import { withCanonicalTableAttributeCommand } from "./canonicalTableCommands.js";
var TWIPS_PER_PIXEL = 15;
var MIN_CELL_WIDTH_TWIPS = 300;
var MIN_ROW_HEIGHT_TWIPS = 200;
function clampRowResizeDelta({
  currentHeight,
  delta,
  minimumHeight
}) {
  return Math.max(minimumHeight - currentHeight, delta);
}
function findTableAt(doc, pmStart) {
  try {
    const $pos = doc.resolve(pmStart + 1);
    for (let d = $pos.depth;d >= 0; d--) {
      const node = $pos.node(d);
      if (node.type.name === "table") {
        return { node, tablePos: $pos.before(d) };
      }
    }
  } catch {}
  return null;
}
function readColumnWidths(view, pmStart, colIndex) {
  const found = findTableAt(view.state.doc, pmStart);
  if (!found)
    return null;
  const widths = found.node.attrs["columnWidths"];
  if (!widths)
    return null;
  const left = widths[colIndex];
  const right = widths[colIndex + 1];
  if (left === undefined || right === undefined)
    return null;
  return { left, right };
}
function readRowHeight(view, pmStart, rowIndex) {
  const found = findTableAt(view.state.doc, pmStart);
  if (!found)
    return null;
  let rowHeight = null;
  let idx = 0;
  found.node.forEach((child) => {
    if (idx === rowIndex) {
      const h = child.attrs["height"];
      if (h)
        rowHeight = h;
    }
    idx++;
  });
  return rowHeight;
}
function readColumnWidthAt(view, pmStart, colIndex) {
  const found = findTableAt(view.state.doc, pmStart);
  if (!found)
    return null;
  const widths = found.node.attrs["columnWidths"];
  if (!widths)
    return null;
  const width = widths[colIndex];
  if (width === undefined)
    return null;
  return width;
}
var gridResize = ({
  state,
  table: { node, tablePos },
  widths,
  firstColumn,
  lastColumn
}) => {
  const tr = state.tr;
  tr.setNodeMarkup(tablePos, undefined, mergeTableAttrs(node, {
    columnWidths: widths,
    _originalFormatting: {
      ...expectTableAttrs(node)._originalFormatting,
      layout: "fixed"
    }
  }));
  let rowOffset = tablePos + 1;
  node.forEach((row) => {
    let cellOffset = rowOffset + 1;
    let cellColumn = 0;
    row.forEach((cell) => {
      const { colspan } = expectTableCellAttrs(cell);
      if (!Number.isInteger(colspan) || colspan < 1) {
        panic("A resized table cell must span a positive number of columns.");
      }
      const endColumn = cellColumn + colspan;
      if (cellColumn <= lastColumn && endColumn > firstColumn) {
        let width = 0;
        for (let column = cellColumn;column < endColumn; column++) {
          const coveredWidth = widths[column];
          if (coveredWidth === undefined || !Number.isFinite(coveredWidth) || coveredWidth <= 0) {
            panic("A resized table cell must cover valid grid columns.");
          }
          width += coveredWidth;
        }
        tr.setNodeMarkup(cellOffset, undefined, mergeTableCellAttrs(cell, {
          width,
          widthType: "dxa",
          colwidth: null
        }));
      }
      cellOffset += cell.nodeSize;
      cellColumn = endColumn;
    });
    rowOffset += row.nodeSize;
  });
  return tr;
};
var resizeCommand = (pmStart, resize) => withCanonicalTableAttributeCommand((state, dispatch) => {
  const found = findTableAt(state.doc, pmStart);
  if (!found)
    return false;
  const tr = resize(state, found);
  if (tr === null)
    return false;
  dispatch?.(tr);
  return true;
});
var columnResizeCommand = (opts) => resizeCommand(opts.pmStart, (state, table) => {
  const { colIdx, newLeft, newRight } = opts;
  const sourceWidths = expectTableAttrs(table.node).columnWidths;
  if (!sourceWidths || sourceWidths[colIdx] === undefined || sourceWidths[colIdx + 1] === undefined)
    return null;
  const widths = [...sourceWidths];
  widths[colIdx] = newLeft;
  widths[colIdx + 1] = newRight;
  return gridResize({
    state,
    table,
    widths,
    firstColumn: colIdx,
    lastColumn: colIdx + 1
  });
});
var rowResizeCommand = (opts) => resizeCommand(opts.pmStart, (state, { node, tablePos }) => {
  const tr = state.tr;
  let rowOffset = tablePos + 1;
  let idx = 0;
  let found = false;
  node.forEach((row) => {
    if (idx === opts.rowIdx) {
      found = true;
      tr.setNodeMarkup(tr.mapping.map(rowOffset), undefined, {
        ...row.attrs,
        height: opts.newHeight,
        heightRule: "atLeast"
      });
    }
    rowOffset += row.nodeSize;
    idx++;
  });
  return found ? tr : null;
});
var rightEdgeResizeCommand = (opts) => resizeCommand(opts.pmStart, (state, table) => {
  const { colIdx, newWidth } = opts;
  const sourceWidths = expectTableAttrs(table.node).columnWidths;
  if (!sourceWidths || sourceWidths[colIdx] === undefined)
    return null;
  const widths = [...sourceWidths];
  widths[colIdx] = newWidth;
  return gridResize({
    state,
    table,
    widths,
    firstColumn: colIdx,
    lastColumn: colIdx
  });
});
export {
  MIN_CELL_WIDTH_TWIPS,
  MIN_ROW_HEIGHT_TWIPS,
  TWIPS_PER_PIXEL,
  clampRowResizeDelta,
  columnResizeCommand,
  readColumnWidthAt,
  readColumnWidths,
  readRowHeight,
  rightEdgeResizeCommand,
  rowResizeCommand
};
