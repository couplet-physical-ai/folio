// src/prosemirror/canonicalTableCommands.ts
import { isInTable, selectedRect } from "prosemirror-tables";
import { DOCUMENT_OP_TYPES } from "@stll/docx-core/ops";
import {
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs
} from "./attrs/index.js";
import {
  withCanonicalCommand
} from "./canonicalCommands.js";
import {
  standaloneTableRowsFromProseMirror,
  tableAttrsToFormatting,
  tableCellAttrsToFormatting,
  tableRowAttrsToFormatting
} from "./conversion/fromProseDoc.js";
var SCOPES = {
  table: "table",
  tableRow: "row",
  tableCell: "cell",
  tableHeader: "cell"
};
var isScoped = (name) => Object.hasOwn(SCOPES, name);
var patchBetween = (before, after) => {
  const patch = {};
  const keys = Object.keys({ ...before, ...after });
  for (const key of keys) {
    const was = before?.[key];
    const is = after?.[key];
    if (JSON.stringify(was) === JSON.stringify(is))
      continue;
    patch[key] = after !== undefined && Object.hasOwn(after, key) ? is : null;
  }
  return patch;
};
var targetBetween = (scope, before, after, at) => {
  switch (scope) {
    case "table":
      return {
        scope,
        at,
        patch: patchBetween(tableAttrsToFormatting(expectTableAttrs(before)), tableAttrsToFormatting(expectTableAttrs(after)))
      };
    case "row":
      return {
        scope,
        at,
        patch: patchBetween(tableRowAttrsToFormatting(expectTableRowAttrs(before)), tableRowAttrsToFormatting(expectTableRowAttrs(after)))
      };
    case "cell":
      return {
        scope,
        at,
        patch: patchBetween(tableCellAttrsToFormatting(expectTableCellAttrs(before)), tableCellAttrsToFormatting(expectTableCellAttrs(after)))
      };
  }
};
var firstParagraphPosition = (node, position) => {
  let found;
  node.descendants((child, offset) => {
    if (found !== undefined || child.type.name === "table" || child.attrs["_originallyEmpty"] === true)
      return false;
    if (child.isTextblock) {
      found = position + 1 + offset + 1;
      return false;
    }
    return true;
  });
  return found;
};
var lowerTableAttributeCommand = (command, state) => {
  let transaction;
  if (!command(state, (dispatched) => {
    transaction = dispatched;
  }) || transaction === undefined)
    return;
  const changed = transaction;
  const targets = [];
  const grids = [];
  const expected = state.tr;
  let lowerable = true;
  state.doc.descendants((node, position) => {
    if (!lowerable)
      return false;
    if (!isScoped(node.type.name))
      return true;
    const after = changed.doc.nodeAt(changed.mapping.map(position, -1));
    if (after === null || after.type !== node.type) {
      lowerable = false;
      return false;
    }
    if (after.attrs["colspan"] !== node.attrs["colspan"] || after.attrs["rowspan"] !== node.attrs["rowspan"]) {
      lowerable = false;
      return false;
    }
    if (JSON.stringify(after.attrs) === JSON.stringify(node.attrs))
      return true;
    expected.setNodeMarkup(position, undefined, after.attrs, node.marks);
    const at = firstParagraphPosition(node, position);
    if (node.type.name === "table") {
      const grid = gridEdit(node, after, at);
      if (grid === null) {
        lowerable = false;
        return false;
      }
      if (grid !== undefined)
        grids.push(grid);
    }
    const target = targetBetween(SCOPES[node.type.name], node, after, at ?? 0);
    if (Object.keys(target.patch).length === 0)
      return true;
    if (at === undefined) {
      lowerable = false;
      return false;
    }
    targets.push(target);
    return true;
  });
  if (!lowerable || !expected.doc.eq(changed.doc))
    return;
  return [
    ...grids,
    ...targets.length === 0 ? [] : [{ type: "formatTable", targets }]
  ];
};
var gridEdit = (before, after, at) => {
  const was = expectTableAttrs(before).columnWidths;
  const is = expectTableAttrs(after).columnWidths;
  if (JSON.stringify(was) === JSON.stringify(is))
    return;
  if (at === undefined)
    return null;
  return {
    type: "editTable",
    at,
    edit: {
      type: DOCUMENT_OP_TYPES.SET_TABLE_GRID,
      columnWidths: [...is ?? []]
    }
  };
};
var withCanonicalTableAttributeCommand = (command) => withCanonicalCommand(command, (state) => lowerTableAttributeCommand(command, state));
var withCanonicalSelectionCommand = (command) => withCanonicalCommand(command, (state) => {
  let transaction;
  if (!command(state, (dispatched) => {
    transaction = dispatched;
  }) || transaction === undefined || transaction.docChanged)
    return;
  return [{ type: "selection" }];
});
var tableAnchor = (rect, avoid = { left: 0, right: 0 }) => {
  const { map, table, tableStart } = rect;
  for (let row = 0;row < map.height; row += 1)
    for (let column = 0;column < map.width; column += 1) {
      if (column >= avoid.left && column < avoid.right)
        continue;
      const offset = map.map[row * map.width + column];
      if (offset === undefined)
        continue;
      const cell = table.nodeAt(offset);
      if (cell === null || cell.attrs["_omittedGridSlot"] != null)
        continue;
      const at = firstParagraphPosition(cell, tableStart + offset);
      if (at !== undefined)
        return at;
    }
  return;
};
var withCanonicalTableStructureCommand = (command, lower) => withCanonicalCommand(command, (state) => {
  if (!isInTable(state))
    return;
  let transaction;
  if (!command(state, (dispatched) => {
    transaction = dispatched;
  }) || transaction === undefined)
    return;
  return lower(selectedRect(state), state, transaction);
});
var insertedWidth = (rect, changed, column) => {
  const after = changed.doc.nodeAt(changed.mapping.map(rect.tableStart - 1, -1));
  if (after === null || after.type.name !== "table")
    return;
  return expectTableAttrs(after).columnWidths?.[column];
};
var insertColumn = (side) => (rect, _state, changed) => {
  const column = side === "left" ? rect.left : rect.right;
  const width = insertedWidth(rect, changed, column);
  const at = tableAnchor(rect);
  if (width === undefined || at === undefined)
    return;
  return [
    {
      type: "editTable",
      at,
      edit: { type: DOCUMENT_OP_TYPES.INSERT_COLUMN, column, width }
    }
  ];
};
var deleteColumns = (rect) => {
  const at = tableAnchor(rect, { left: rect.left, right: rect.right });
  if (at === undefined)
    return;
  const count = rect.right - rect.left;
  return [
    {
      type: "editTable",
      at,
      edit: {
        type: DOCUMENT_OP_TYPES.DELETE_COLUMN,
        column: rect.left,
        ...count > 1 ? { count } : {}
      }
    }
  ];
};
var mergeCells = (rect) => {
  const at = tableAnchor(rect);
  if (at === undefined)
    return;
  return [
    {
      type: "editTable",
      at,
      edit: {
        type: DOCUMENT_OP_TYPES.MERGE_CELLS,
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right
      }
    }
  ];
};
var splitCell = (rect) => {
  const offset = rect.map.map[rect.top * rect.map.width + rect.left];
  const cell = offset === undefined ? null : rect.table.nodeAt(offset);
  if (offset === undefined || cell === null)
    return;
  const at = firstParagraphPosition(cell, rect.tableStart + offset);
  if (at === undefined)
    return;
  return [
    { type: "editTable", at, edit: { type: DOCUMENT_OP_TYPES.SPLIT_CELL } }
  ];
};
var withCanonicalColumnInsertion = (command, side) => withCanonicalTableStructureCommand(command, insertColumn(side));
var withCanonicalColumnDeletion = (command) => withCanonicalTableStructureCommand(command, deleteColumns);
var withCanonicalCellMerge = (command) => withCanonicalTableStructureCommand(command, mergeCells);
var withCanonicalCellSplit = (command) => withCanonicalTableStructureCommand(command, splitCell);
var rowAnchor = (rect, row) => {
  const { map, table, tableStart } = rect;
  for (let column = 0;column < map.width; column += 1) {
    const offset = map.map[row * map.width + column];
    if (offset === undefined)
      continue;
    const cell = table.nodeAt(offset);
    if (cell === null || cell.attrs["_omittedGridSlot"] != null)
      continue;
    if (map.findCell(offset).top !== row)
      continue;
    const at = firstParagraphPosition(cell, tableStart + offset);
    if (at !== undefined)
      return at;
  }
  return;
};
var insertedRow = (rect, changed, index) => {
  const after = changed.doc.nodeAt(changed.mapping.map(rect.tableStart - 1, -1));
  if (after === null || after.type.name !== "table")
    return;
  const row = standaloneTableRowsFromProseMirror(after)[index];
  if (row === undefined)
    return;
  const {
    structuralChange: _structuralChange,
    propertyChanges: _propertyChanges,
    ...plain
  } = row;
  return plain;
};
var insertRow = (side) => (rect, _state, changed) => {
  const index = side === "above" ? rect.top : rect.bottom;
  const row = insertedRow(rect, changed, index);
  const at = rowAnchor(rect, side === "above" ? rect.top : rect.bottom - 1);
  if (row === undefined || at === undefined)
    return;
  return [
    {
      type: "editTableRow",
      at,
      edit: { type: DOCUMENT_OP_TYPES.INSERT_ROW, at: index, row }
    }
  ];
};
var deleteRows = (rect) => {
  const intents = [];
  for (let row = rect.bottom - 1;row >= rect.top; row -= 1) {
    const at = rowAnchor(rect, row);
    if (at === undefined)
      return;
    intents.push({
      type: "editTableRow",
      at,
      edit: { type: DOCUMENT_OP_TYPES.DELETE_ROW }
    });
  }
  return intents;
};
var withCanonicalRowInsertion = (command, side) => withCanonicalTableStructureCommand(command, insertRow(side));
var withCanonicalRowDeletion = (command) => withCanonicalTableStructureCommand(command, deleteRows);
var deleteTable = (rect) => {
  const at = tableAnchor(rect);
  if (at === undefined)
    return;
  return [
    {
      type: "editTableBlock",
      at,
      edit: { type: DOCUMENT_OP_TYPES.DELETE_TABLE }
    }
  ];
};
var withCanonicalTableDeletion = (command) => withCanonicalTableStructureCommand(command, deleteTable);
var withCanonicalTableInsertion = (command) => withCanonicalCommand(command, (state) => {
  const { $from } = state.selection;
  let depth = $from.depth;
  while (depth > 0 && $from.node(depth).type.name !== "paragraph" && $from.node(depth).type.name !== "table")
    depth -= 1;
  const afterTable = depth > 0 && $from.node(depth).type.name === "table";
  const atStart = depth === 0 && $from.pos === 0 && state.doc.firstChild?.type.name === "paragraph";
  if (depth === 0 && !atStart)
    return;
  const following = afterTable ? state.doc.resolve($from.after(depth)).nodeAfter : null;
  if (afterTable && following?.type.name !== "paragraph")
    return;
  let transaction;
  if (!command(state, (dispatched) => {
    transaction = dispatched;
  }) || transaction === undefined)
    return;
  const at = atStart ? 0 : transaction.mapping.map($from.after(depth), -1);
  const leading = afterTable ? transaction.doc.nodeAt(at) : null;
  const inserted = transaction.doc.nodeAt(leading?.type.name === "paragraph" ? at + leading.nodeSize : at);
  const before = atStart || afterTable;
  const anchorPosition = () => {
    if (atStart)
      return 1;
    if (afterTable)
      return $from.after(depth) + 1;
    return $from.start(depth);
  };
  if (inserted === null || inserted.type.name !== "table")
    return;
  const formatting = tableAttrsToFormatting(expectTableAttrs(inserted));
  const columnWidths = expectTableAttrs(inserted).columnWidths;
  const table = {
    type: "table",
    ...formatting === undefined ? {} : { formatting },
    ...columnWidths === undefined ? {} : { columnWidths: [...columnWidths] },
    rows: standaloneTableRowsFromProseMirror(inserted).map(({ structuralChange: _change, propertyChanges: _changes, ...row }) => row)
  };
  return [
    {
      type: "editTableBlock",
      at: anchorPosition(),
      edit: {
        type: DOCUMENT_OP_TYPES.INSERT_TABLE,
        table,
        ...before ? { side: "before" } : {},
        ...afterTable ? { separated: true } : {}
      }
    }
  ];
});
export {
  lowerTableAttributeCommand,
  rowAnchor,
  tableAnchor,
  withCanonicalCellMerge,
  withCanonicalCellSplit,
  withCanonicalColumnDeletion,
  withCanonicalColumnInsertion,
  withCanonicalRowDeletion,
  withCanonicalRowInsertion,
  withCanonicalSelectionCommand,
  withCanonicalTableAttributeCommand,
  withCanonicalTableDeletion,
  withCanonicalTableInsertion
};
