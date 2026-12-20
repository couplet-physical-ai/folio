// src/prosemirror/tableCellPaste.ts
import {
  Fragment,
  Slice
} from "prosemirror-model";
import {
  cellAround,
  CellSelection,
  TableMap,
  tableNodeTypes
} from "prosemirror-tables";
import { Transform } from "prosemirror-transform";
import {
  decodeTableCellParagraphSourcePayload,
  transportTableCellsWithParagraphPropertySources
} from "../docx/paragraphPropertySource.js";
import { maxOf } from "../utils/extremes.js";
import { expectTableAttrs, mergeTableAttrs } from "./attrs/index.js";
import { setPastedRepeats } from "./pastePlacement.js";
var fitSlice = (nodeType, slice) => {
  const node = nodeType.createAndFill();
  if (!node) {
    throw new RangeError(`Cannot create an empty ${nodeType.name}`);
  }
  return new Transform(node).replace(0, node.content.size, slice).doc;
};
var withoutColumns = (attrs, from, count) => {
  const colwidth = attrs["colwidth"];
  const widths = Array.isArray(colwidth) ? colwidth.toSpliced(from, count) : null;
  return {
    ...attrs,
    colspan: Math.max(1, Number(attrs["colspan"]) || 1) - count,
    colwidth: widths?.some((width) => Number(width) > 0) ? widths : null
  };
};
var spanOf = (cell, name) => Math.max(1, Number(cell.attrs[name]) || 1);
var ensureRectangular = (schema, rows) => {
  const widths = [];
  for (const [index, row] of rows.entries()) {
    for (let child = row.childCount - 1;child >= 0; child--) {
      const cell = row.child(child);
      for (let covered = index;covered < index + spanOf(cell, "rowspan"); covered++) {
        widths[covered] = (widths[covered] ?? 0) + spanOf(cell, "colspan");
      }
    }
  }
  const width = maxOf(widths.map((value) => value ?? 0), 0);
  for (let index = 0;index < widths.length; index++) {
    if (index >= rows.length) {
      rows.push(Fragment.empty);
    }
    const rowWidth = widths[index] ?? 0;
    if (rowWidth < width) {
      const cells = [];
      for (let column = rowWidth;column < width; column++) {
        const empty = tableNodeTypes(schema).cell.createAndFill();
        if (empty) {
          cells.push(empty);
        }
      }
      rows[index] = (rows[index] ?? Fragment.empty).append(Fragment.from(cells));
    }
  }
  return { height: rows.length, width, rows };
};
var newCellAttrs = (attrs) => ({
  ...attrs,
  _docxCellId: null,
  cellMarker: null,
  tcPrChange: null,
  _preserveVMergeRestart: null,
  _docxVMergeContinuationCells: null
});
var withNewTableCells = (node) => {
  if (node.isTextblock || node.isLeaf) {
    return node;
  }
  const content = withNewTableCellsIn(node.content);
  const role = node.type.spec["tableRole"];
  const isCell = role === "cell" || role === "header_cell";
  return content === node.content && !isCell ? node : node.type.create(isCell ? newCellAttrs(node.attrs) : node.attrs, content, node.marks);
};
var withNewTableCellsIn = (fragment) => {
  let changed = false;
  const nodes = [];
  fragment.forEach((node) => {
    const next = withNewTableCells(node);
    changed ||= next !== node;
    nodes.push(next);
  });
  return changed ? Fragment.from(nodes) : fragment;
};
var pastedSliceWithNewTableCells = (slice) => {
  const content = withNewTableCellsIn(slice.content);
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
};
var pastedCells = (slice) => {
  if (slice.size === 0) {
    return null;
  }
  let { content, openStart, openEnd } = slice;
  while (content.childCount === 1 && (openStart > 0 && openEnd > 0 || content.child(0).type.spec["tableRole"] === "table")) {
    openStart--;
    openEnd--;
    content = content.child(0).content;
  }
  const first = content.firstChild;
  if (!first) {
    return null;
  }
  const role = first.type.spec["tableRole"];
  const { schema } = first.type;
  const rows = [];
  if (role === "row") {
    for (let index = 0;index < content.childCount; index++) {
      let cells = content.child(index).content;
      const left = index ? 0 : Math.max(0, openStart - 1);
      const right = index < content.childCount - 1 ? 0 : Math.max(0, openEnd - 1);
      if (left || right) {
        cells = fitSlice(tableNodeTypes(schema).row, new Slice(cells, left, right)).content;
      }
      rows.push(cells);
    }
  } else if (role === "cell" || role === "header_cell") {
    rows.push(openStart || openEnd ? fitSlice(tableNodeTypes(schema).row, new Slice(content, openStart, openEnd)).content : content);
  } else {
    return null;
  }
  const newCells = rows.map((row) => {
    const cells = [];
    row.forEach((cell) => {
      cells.push(cell.type.create(newCellAttrs(cell.attrs), cell.content, cell.marks));
    });
    return Fragment.from(cells);
  });
  return ensureRectangular(schema, newCells);
};
var readTable = (tr, tableStart) => {
  const table = tr.doc.nodeAt(tableStart - 1);
  if (!table || table.type.spec["tableRole"] !== "table") {
    throw new RangeError("The pasted-into table is gone");
  }
  return {
    table,
    map: TableMap.get(table),
    tableStart,
    mapFrom: tr.mapping.maps.length
  };
};
var mapPosition = (tr, context, pos) => tr.mapping.slice(context.mapFrom).map(pos);
var emptyCellLike = (like, schema) => {
  const types = tableNodeTypes(schema);
  const type = like?.type === types.header_cell ? types.header_cell : types.cell;
  const cell = type.createAndFill();
  if (!cell) {
    throw new RangeError("Cannot create an empty table cell");
  }
  return cell;
};
var isOmittedGridSlot = (cell) => cell.attrs["_omittedGridSlot"] != null;
var hasOmittedGridSlots = (table) => {
  let found = false;
  table.forEach((row) => {
    row.forEach((cell) => {
      found ||= isOmittedGridSlot(cell);
    });
  });
  return found;
};
var continuationCells = (cell, rowspan) => {
  const stored = cell.attrs["_docxVMergeContinuationCells"];
  const cells = stored === undefined || stored === null ? [] : [...decodeTableCellParagraphSourcePayload(stored).cells];
  while (cells.length < rowspan - 1) {
    cells.push({
      type: "tableCell",
      formatting: { vMerge: "continue" },
      content: [{ type: "paragraph", content: [] }]
    });
  }
  return cells;
};
var continuationAttr = (cells) => cells.length > 0 ? transportTableCellsWithParagraphPropertySources(cells) : null;
var growTable = (tr, context, width, height, revision) => {
  const { table, map, tableStart } = context;
  const { schema } = tr.doc.type;
  let grown = false;
  if (width > map.width) {
    let rowEnd = 0;
    for (let row = 0;row < map.height; row++) {
      const rowNode = table.child(row);
      rowEnd += rowNode.nodeSize;
      const cells = [];
      for (let column = map.width;column < width; column++) {
        const cell = emptyCellLike(rowNode.lastChild, schema);
        cells.push(revision ? cell.type.create({
          ...cell.attrs,
          cellMarker: { kind: "ins", info: { ...revision } }
        }, cell.content) : cell);
      }
      tr.insert(mapPosition(tr, context, rowEnd - 1 + tableStart), cells);
    }
    const widths = expectTableAttrs(table).columnWidths;
    const lastWidth = widths?.at(-1);
    tr.setNodeMarkup(mapPosition(tr, context, tableStart - 1), undefined, mergeTableAttrs(table, {
      columnWidths: widths?.length === map.width && lastWidth !== undefined ? [
        ...widths,
        ...Array.from({ length: width - map.width }, () => lastWidth)
      ] : undefined
    }));
    grown = true;
  }
  if (height > map.height) {
    const lastRowStart = (map.height - 1) * map.width;
    const cells = [];
    for (let column = 0;column < Math.max(map.width, width); column++) {
      const above = column < map.width ? table.nodeAt(map.map[lastRowStart + column] ?? -1) : null;
      cells.push(emptyCellLike(above ?? null, schema));
    }
    const rowType = tableNodeTypes(schema).row;
    const rows = [];
    for (let row = map.height;row < height; row++) {
      rows.push(rowType.create(revision ? { trIns: { ...revision } } : null, cells));
    }
    tr.insert(mapPosition(tr, context, tableStart + table.nodeSize - 2), rows);
    grown = true;
  }
  return grown;
};
var isolateHorizontal = (tr, context, left, right, top, revision) => {
  const { table, map, tableStart } = context;
  if (top === 0 || top === map.height) {
    return false;
  }
  let found = false;
  for (let column = left;column < right; column++) {
    const index = top * map.width + column;
    const pos = map.map[index];
    if (pos === undefined || map.map[index - map.width] !== pos) {
      continue;
    }
    found = true;
    const cell = table.nodeAt(pos);
    if (!cell) {
      continue;
    }
    const { top: cellTop, left: cellLeft } = map.findCell(pos);
    const rowspan = spanOf(cell, "rowspan");
    const upperRows = top - cellTop;
    const lowerRows = rowspan - upperRows;
    const continuations = continuationCells(cell, rowspan);
    tr.setNodeMarkup(mapPosition(tr, context, tableStart + pos), null, {
      ...cell.attrs,
      rowspan: upperRows,
      _docxVMergeContinuationCells: continuationAttr(continuations.slice(0, upperRows - 1))
    });
    const lower = cell.type.createAndFill({
      ...newCellAttrs(cell.attrs),
      rowspan: lowerRows,
      _docxVMergeContinuationCells: continuationAttr(continuations.slice(upperRows)),
      cellMarker: revision ? {
        kind: "merge",
        info: { ...revision },
        verticalMergeOriginal: "continue"
      } : null
    });
    if (!lower) {
      throw new RangeError("Cannot split a merged table cell");
    }
    tr.insert(mapPosition(tr, context, tableStart + map.positionAt(top, cellLeft, table)), lower);
    column += spanOf(cell, "colspan") - 1;
  }
  return found;
};
var isolateVertical = (tr, context, top, bottom, left) => {
  const { table, map, tableStart } = context;
  if (left === 0 || left === map.width) {
    return false;
  }
  let found = false;
  for (let row = top;row < bottom; row++) {
    const index = row * map.width + left;
    const pos = map.map[index];
    if (pos === undefined || map.map[index - 1] !== pos) {
      continue;
    }
    found = true;
    const cell = table.nodeAt(pos);
    if (!cell) {
      continue;
    }
    const cellLeft = map.colCount(pos);
    const colspan = spanOf(cell, "colspan");
    const updatePos = mapPosition(tr, context, tableStart + pos);
    tr.setNodeMarkup(updatePos, null, withoutColumns(cell.attrs, left - cellLeft, colspan - (left - cellLeft)));
    const right = cell.type.createAndFill(withoutColumns(newCellAttrs(cell.attrs), 0, left - cellLeft));
    if (!right) {
      throw new RangeError("Cannot split a merged table cell");
    }
    tr.insert(updatePos + cell.nodeSize, right);
    row += spanOf(cell, "rowspan") - 1;
  }
  return found;
};
var cellPasteRange = (cell, cellPos, slice) => {
  const from = cellPos + 1;
  const to = cellPos + cell.nodeSize - 1;
  if (slice.openStart === 0 && slice.openEnd === 0 && slice.content.firstChild?.isBlock) {
    return { from, to };
  }
  return {
    from: cell.firstChild?.isTextblock ? from + 1 : from,
    to: cell.lastChild?.isTextblock ? to - 1 : to
  };
};
var replaceCellContentDirectly = (tr, cellPos, slice) => {
  const cell = tr.doc.nodeAt(cellPos);
  if (!cell) {
    throw new RangeError("The pasted-into table cell is gone");
  }
  const { from, to } = cellPasteRange(cell, cellPos, slice);
  tr.replace(from, to, slice);
};
var verticalPasteTargets = ({
  context: { map, table, tableStart },
  cells,
  placement: { top, left }
}) => {
  const targets = [];
  const covered = new Set;
  for (const [offset, fragment] of cells.rows.entries()) {
    const row = top + offset;
    let column = left;
    for (let child = 0;child < fragment.childCount; child++) {
      const pasted = fragment.child(child);
      while (covered.has(row * map.width + column))
        column++;
      const right = column + spanOf(pasted, "colspan");
      const bottom = row + spanOf(pasted, "rowspan");
      for (let nextRow = row;nextRow < bottom; ) {
        const pos = map.map[nextRow * map.width + column];
        const cell = pos === undefined ? null : table.nodeAt(pos);
        if (pos === undefined || !cell || cell.attrs["cellMarker"] != null)
          return null;
        const rect = map.findCell(pos);
        if (rect.top !== nextRow || rect.left !== column || rect.right !== right || rect.bottom > bottom)
          return null;
        const anchor = nextRow === row;
        targets.push({
          pos: tableStart + pos,
          slice: anchor ? new Slice(pasted.content, 0, 0) : new Slice(Fragment.from(table.type.schema.node("paragraph")), 0, 0),
          merge: anchor ? "anchor" : "continuation"
        });
        nextRow = rect.bottom;
      }
      for (let r = row;r < bottom; r++) {
        for (let c = column;c < right; c++)
          covered.add(r * map.width + c);
      }
      column = right;
    }
  }
  return targets;
};
var matchingCells = ({ map, tableStart }, cells, top, left) => {
  const matches = [];
  const covered = new Set;
  for (const [offset, fragment] of cells.rows.entries()) {
    const row = top + offset;
    let column = left;
    for (let child = 0;child < fragment.childCount; child++) {
      const pasted = fragment.child(child);
      while (covered.has(row * map.width + column)) {
        column++;
      }
      const pos = map.map[row * map.width + column];
      if (pos === undefined) {
        return null;
      }
      const rect = map.findCell(pos);
      if (rect.top !== row || rect.left !== column || rect.right - rect.left !== spanOf(pasted, "colspan") || rect.bottom - rect.top !== spanOf(pasted, "rowspan")) {
        return null;
      }
      for (let r = rect.top;r < rect.bottom; r++) {
        for (let c = rect.left;c < rect.right; c++) {
          covered.add(r * map.width + c);
        }
      }
      matches.push({
        pos: tableStart + pos,
        slice: new Slice(pasted.content, 0, 0)
      });
      column = rect.right;
    }
  }
  return matches;
};
var pastedCellAt = (cells, row, column) => {
  const wantedRow = row % cells.height;
  const wantedColumn = column % cells.width;
  const covered = [];
  for (const [index, fragment] of cells.rows.entries()) {
    let at = 0;
    for (let child = 0;child < fragment.childCount; child++) {
      const cell = fragment.child(child);
      while (covered[index]?.[at]) {
        at++;
      }
      for (let r = index;r < index + spanOf(cell, "rowspan"); r++) {
        for (let c = at;c < at + spanOf(cell, "colspan"); c++) {
          (covered[r] ??= [])[c] = 1;
        }
      }
      if (wantedRow >= index && wantedRow < index + spanOf(cell, "rowspan") && wantedColumn >= at && wantedColumn < at + spanOf(cell, "colspan")) {
        return cell;
      }
      at += spanOf(cell, "colspan");
    }
  }
  return null;
};
var fillTargets = ({ map, table, tableStart }, rect, cells, slice) => {
  const targets = [];
  const uses = new Map;
  const places = new Map;
  for (const pos of map.cellsInRect(rect)) {
    const cellRect = map.findCell(pos);
    const row = Math.max(cellRect.top, rect.top) - rect.top;
    const column = Math.max(cellRect.left, rect.left) - rect.left;
    const pasted = cells ? pastedCellAt(cells, row, column) : null;
    const cell = table.nodeAt(pos);
    if (cells && !pasted || !cell || isOmittedGridSlot(cell)) {
      continue;
    }
    let repeat = targets.length;
    if (cells && pasted) {
      const block = `${Math.floor(row / cells.height)}:${Math.floor(column / cells.width)}`;
      const used = uses.get(block) ?? new Map;
      uses.set(block, used);
      const use = used.get(pasted) ?? 0;
      used.set(pasted, use + 1);
      const place = `${block}:${use}`;
      repeat = places.get(place) ?? places.size;
      places.set(place, repeat);
    }
    targets.push({
      pos: tableStart + pos,
      slice: pasted ? new Slice(pasted.content, 0, 0) : slice,
      repeat
    });
  }
  return targets;
};
var replaceTargets = (tr, targets, replaceCellContent) => {
  const replaced = tr.mapping.maps.length;
  for (const { pos, slice } of targets.toSorted((a, b) => b.pos - a.pos)) {
    replaceCellContent(tr, pos, slice);
  }
  const mapping = tr.mapping.slice(replaced);
  const repeats = [];
  for (const { pos, repeat = 0 } of targets) {
    if (repeat === 0)
      continue;
    const from = mapping.map(pos);
    const cell = tr.doc.nodeAt(from);
    if (!cell) {
      throw new RangeError("The pasted-into table cell is gone");
    }
    (repeats[repeat - 1] ??= []).push({ from, to: from + cell.nodeSize });
  }
  setPastedRepeats(tr, repeats);
};
var selectBlock = (tr, tableStart, rect) => {
  const { map, table } = readTable(tr, tableStart);
  tr.setSelection(new CellSelection(tr.doc.resolve(tableStart + map.positionAt(rect.top, rect.left, table)), tr.doc.resolve(tableStart + map.positionAt(rect.bottom - 1, rect.right - 1, table))));
};
var insertTableCells = (tr, tableStart, { top, left }, cells, {
  revision,
  replaceCellContent = replaceCellContentDirectly
} = {}) => {
  let rect = {
    top,
    left,
    right: left + cells.width,
    bottom: top + cells.height
  };
  let context = readTable(tr, tableStart);
  if (hasOmittedGridSlots(context.table)) {
    rect = {
      ...rect,
      right: Math.min(rect.right, context.map.width),
      bottom: Math.min(rect.bottom, context.map.height)
    };
    replaceTargets(tr, fillTargets(context, rect, cells, Slice.empty), replaceCellContent);
    selectBlock(tr, tableStart, rect);
    return tr;
  }
  const recompute = (changed) => {
    if (changed) {
      context = readTable(tr, tableStart);
    }
  };
  recompute(growTable(tr, context, rect.right, rect.bottom, revision));
  recompute(isolateHorizontal(tr, context, rect.left, rect.right, rect.top, revision));
  recompute(isolateHorizontal(tr, context, rect.left, rect.right, rect.bottom, revision));
  recompute(isolateVertical(tr, context, rect.top, rect.bottom, rect.left));
  recompute(isolateVertical(tr, context, rect.top, rect.bottom, rect.right));
  const matches = matchingCells(context, cells, rect.top, rect.left);
  if (matches) {
    replaceTargets(tr, matches, replaceCellContent);
  } else if (revision) {
    const vertical = verticalPasteTargets({ context, cells, placement: rect });
    if (vertical) {
      for (const { pos, slice, merge } of vertical.toSorted((a, b) => b.pos - a.pos)) {
        replaceCellContent(tr, pos, slice);
        if (merge === "continuation") {
          tr.setNodeAttribute(pos, "cellMarker", {
            kind: "merge",
            info: { ...revision },
            verticalMerge: "continue",
            verticalMergeOriginal: "rest"
          });
        }
      }
    } else {
      replaceTargets(tr, fillTargets(context, rect, cells, Slice.empty), replaceCellContent);
    }
  } else {
    for (let row = rect.top;row < rect.bottom; row++) {
      const from = context.map.positionAt(row, rect.left, context.table);
      const to = context.map.positionAt(row, rect.right, context.table);
      tr.replace(mapPosition(tr, context, from + tableStart), mapPosition(tr, context, to + tableStart), new Slice(cells.rows[row - rect.top] ?? Fragment.empty, 0, 0));
    }
  }
  selectBlock(tr, tableStart, rect);
  return tr;
};
var fillSelectedCells = (tr, selection, slice, { replaceCellContent = replaceCellContentDirectly } = {}) => {
  const tableStart = selection.$anchorCell.start(-1);
  const context = readTable(tr, tableStart);
  const rect = context.map.rectBetween(selection.$anchorCell.pos - tableStart, selection.$headCell.pos - tableStart);
  replaceTargets(tr, fillTargets(context, rect, pastedCells(slice), slice), replaceCellContent);
  const after = readTable(tr, tableStart);
  tr.setSelection(new CellSelection(tr.doc.resolve(tableStart + after.map.positionAt(rect.top, rect.left, after.table)), tr.doc.resolve(tableStart + after.map.positionAt(rect.bottom - 1, rect.right - 1, after.table))));
  return tr;
};
var pasteTableCells = (state, slice, dispatch, hooks) => {
  const { selection } = state;
  let run = null;
  if (selection instanceof CellSelection) {
    run = (tr) => fillSelectedCells(tr, selection, slice, hooks);
  } else {
    const cells = pastedCells(slice);
    const $cell = cells ? cellAround(selection.$head) : null;
    if (cells && $cell) {
      const tableStart = $cell.start(-1);
      const rect = TableMap.get($cell.node(-1)).findCell($cell.pos - tableStart);
      run = (tr) => insertTableCells(tr, tableStart, rect, cells, hooks);
    }
  }
  if (!run) {
    return false;
  }
  if (dispatch) {
    const tr = run(state.tr);
    dispatch(tr.scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"));
  }
  return true;
};
export {
  cellPasteRange,
  fillSelectedCells,
  insertTableCells,
  pasteTableCells,
  pastedCells,
  pastedSliceWithNewTableCells
};
