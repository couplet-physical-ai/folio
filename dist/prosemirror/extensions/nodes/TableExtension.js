// src/prosemirror/extensions/nodes/TableExtension.ts
import { panic } from "better-result";
import { Plugin, Selection, TextSelection } from "prosemirror-state";
import {
  CellSelection,
  mergeCells as pmMergeCells,
  selectedRect,
  splitCell as pmSplitCell,
  TableMap,
  tableNodeTypes
} from "prosemirror-tables";
import { statesNoBorder } from "@stll/docx-core/model";
import {
  applyTableColumnDeletion,
  applyTableColumnInsertion,
  applyTableRowDeletion
} from "../../../ai-edits/table-row-column-mutations.js";
import { setTableLookFlags } from "../../../docx/tableLook.js";
import {
  TABLE_JUSTIFICATION_VALUES,
  TABLE_WIDTH_TYPE_VALUES,
  TEXT_DIRECTION_VALUES
} from "../../../types/documentEnumValues.js";
import { cssBorderStyle } from "../../../utils/borderCss.js";
import { isValidHexColor, resolveColor } from "../../../utils/colorResolver.js";
import { resolveTablePlacementAlignment } from "../../../utils/tablePlacement.js";
import { textFlowCss } from "../../../utils/textDirectionFlow.js";
import {
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs,
  mergeTableAttrs,
  mergeTableCellAttrs,
  mergeTableRowAttrs
} from "../../attrs/index.js";
import {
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
} from "../../canonicalTableCommands.js";
import { mintRevisionId } from "../../plugins/revisionIds.js";
import { makeRevisionInfo } from "../../suggestionCommands.js";
import {
  pastedSliceWithNewTableCells,
  pasteTableCells
} from "../../tableCellPaste.js";
import {
  insertTableColumn,
  removeTableColumns,
  removeTableRow
} from "../../tableGridMutation.js";
import { createExtension, createNodeExtension } from "../create.js";
var isOmittedGridSlot = (value) => value === "before" || value === "after";
var isEmptyOmittedGridSlotNode = (node) => {
  if (node.childCount !== 1) {
    return false;
  }
  const paragraph = node.child(0);
  return paragraph.type.name === "paragraph" && paragraph.content.size === 0;
};
var hasOmittedGridSlots = (table) => {
  let found = false;
  table.forEach((row) => {
    if (row.type.name !== "tableRow") {
      return;
    }
    row.forEach((cell) => {
      if ((cell.type.name === "tableCell" || cell.type.name === "tableHeader") && isOmittedGridSlot(expectTableCellAttrs(cell)._omittedGridSlot)) {
        found = true;
      }
    });
  });
  return found;
};
var trackedTableRevision = (state, count) => {
  const info = makeRevisionInfo(state);
  if (!info)
    return null;
  for (let reserved = 1;reserved < count; reserved += 1)
    mintRevisionId();
  return { revisionId: info.id, author: info.author, date: info.date };
};
var preserveOmittedGridSlots = (command) => (state, dispatch, view) => {
  const { table } = getTableContext(state);
  if (table && hasOmittedGridSlots(table)) {
    const rect = selectedRect(state);
    const touched = rect.map.cellsInRect(rect);
    if (touched.some((position) => isOmittedGridSlot(expectTableCellAttrs(rect.table.nodeAt(position) ?? table)._omittedGridSlot))) {
      return false;
    }
  }
  return command(state, dispatch, view);
};
var preserveSourceCellIdentity = (command) => (state, dispatch, view) => {
  if (!command(state, undefined, view)) {
    return false;
  }
  if (!dispatch) {
    return true;
  }
  const rect = selectedRect(state);
  const sourceRelativePosition = rect.map.map.at(rect.top * rect.map.width + rect.left);
  if (sourceRelativePosition === undefined) {
    return panic("The selected table cell is absent from its table map");
  }
  const sourceCell = rect.table.nodeAt(sourceRelativePosition);
  if (!sourceCell) {
    return panic("The selected table cell is absent from its table map");
  }
  const sourceId = expectTableCellAttrs(sourceCell)._docxCellId;
  return command(state, (tr) => {
    if (sourceId === undefined || sourceId === null) {
      dispatch(tr);
      return;
    }
    const mappedTablePosition = tr.mapping.map(rect.tableStart - 1, -1);
    const table = tr.doc.nodeAt(mappedTablePosition);
    if (!table) {
      return panic("The split-cell transaction lost its table");
    }
    const tableStart = mappedTablePosition + 1;
    const map = TableMap.get(table);
    const survivingRelativePosition = map.map.at(rect.top * map.width + rect.left);
    if (survivingRelativePosition === undefined) {
      return panic("The surviving table cell is absent from its table map");
    }
    const cleared = new Set;
    for (let row = rect.top;row < rect.bottom; row++) {
      for (let column = rect.left;column < rect.right; column++) {
        const relativePosition = map.map.at(row * map.width + column);
        if (relativePosition === undefined) {
          return panic("A split table cell is absent from its table map");
        }
        if (relativePosition === survivingRelativePosition || cleared.has(relativePosition)) {
          continue;
        }
        cleared.add(relativePosition);
        const cell = table.nodeAt(relativePosition);
        if (!cell) {
          return panic("A split table cell is absent from its table map");
        }
        tr.setNodeMarkup(tableStart + relativePosition, null, {
          ...cell.attrs,
          _docxCellId: null
        });
      }
    }
    dispatch(tr);
  }, view);
};
var isOneOf = (value, values) => value !== null && value !== undefined && values.some((allowed) => allowed === value);
function cssBorderStyleToOoxml(cssStyle) {
  switch (cssStyle.toLowerCase()) {
    case "solid":
      return "single";
    case "double":
      return "double";
    case "dotted":
      return "dotted";
    case "dashed":
      return "dashed";
    case "groove":
      return "threeDEngrave";
    case "ridge":
      return "threeDEmboss";
    case "inset":
      return "inset";
    case "outset":
      return "outset";
    default:
      return "single";
  }
}
function cssBorderWidthToEighths(cssWidth) {
  if (!cssWidth) {
    return 8;
  }
  const trimmed = cssWidth.trim().toLowerCase();
  if (trimmed === "thin") {
    return 4;
  }
  if (trimmed === "medium") {
    return 8;
  }
  if (trimmed === "thick") {
    return 16;
  }
  const num = Number.parseFloat(trimmed);
  if (Number.isNaN(num)) {
    return 8;
  }
  if (trimmed.endsWith("pt")) {
    return Math.round(num * 8);
  }
  if (trimmed.endsWith("px")) {
    return Math.round(num * 6);
  }
  return Math.round(num * 6);
}
function parseCssColorToColorValue(cssColor) {
  if (!cssColor || cssColor === "transparent" || cssColor === "inherit") {
    return null;
  }
  const hexMatch = /#(?<hex>[0-9a-fA-F]{6})/u.exec(cssColor);
  if (hexMatch) {
    return { rgb: (hexMatch.groups?.["hex"] ?? "").toUpperCase() };
  }
  const shortHex = /#(?<hex>[0-9a-fA-F]{3})$/u.exec(cssColor);
  if (shortHex) {
    const hex3 = shortHex.groups?.["hex"] ?? "";
    const r = hex3[0] ?? "";
    const g = hex3[1] ?? "";
    const b = hex3[2] ?? "";
    return { rgb: (r + r + g + g + b + b).toUpperCase() };
  }
  const rgbMatch = /rgb\(\s*(?<r>\d+)\s*,\s*(?<g>\d+)\s*,\s*(?<b>\d+)\s*\)/u.exec(cssColor);
  if (rgbMatch) {
    const hex = [
      rgbMatch.groups?.["r"] ?? "0",
      rgbMatch.groups?.["g"] ?? "0",
      rgbMatch.groups?.["b"] ?? "0"
    ].map((v) => Number.parseInt(v, 10).toString(16).padStart(2, "0")).join("").toUpperCase();
    return { rgb: hex };
  }
  return null;
}
function extractCellBordersFromCSS(style) {
  const parseSide = (cssStyle, cssColor, cssWidth) => {
    if (!cssStyle || cssStyle === "none" || cssStyle === "hidden") {
      return;
    }
    const color = parseCssColorToColorValue(cssColor);
    return {
      style: cssBorderStyleToOoxml(cssStyle),
      ...color ? { color } : {},
      size: cssBorderWidthToEighths(cssWidth)
    };
  };
  const top = parseSide(style.borderTopStyle, style.borderTopColor, style.borderTopWidth);
  const bottom = parseSide(style.borderBottomStyle, style.borderBottomColor, style.borderBottomWidth);
  const left = parseSide(style.borderLeftStyle, style.borderLeftColor, style.borderLeftWidth);
  const right = parseSide(style.borderRightStyle, style.borderRightColor, style.borderRightWidth);
  if (!top && !bottom && !left && !right) {
    return null;
  }
  return {
    ...top !== undefined ? { top } : {},
    ...bottom !== undefined ? { bottom } : {},
    ...left !== undefined ? { left } : {},
    ...right !== undefined ? { right } : {}
  };
}
function extractCellMarginsFromCSS(style) {
  const toTwips = (cssValue) => {
    if (!cssValue || cssValue === "0px") {
      return;
    }
    const num = Number.parseFloat(cssValue);
    if (Number.isNaN(num) || num === 0) {
      return;
    }
    if (cssValue.endsWith("pt")) {
      return Math.round(num * 20);
    }
    return Math.round(num * 15);
  };
  const top = toTwips(style.paddingTop);
  const right = toTwips(style.paddingRight);
  const bottom = toTwips(style.paddingBottom);
  const left = toTwips(style.paddingLeft);
  if (top === undefined && right === undefined && bottom === undefined && left === undefined) {
    return null;
  }
  return {
    ...top !== undefined ? { top } : {},
    ...right !== undefined ? { right } : {},
    ...bottom !== undefined ? { bottom } : {},
    ...left !== undefined ? { left } : {}
  };
}
function mapCssVerticalAlign(cssValue) {
  if (!cssValue) {
    return;
  }
  switch (cssValue.toLowerCase()) {
    case "top":
      return "top";
    case "middle":
      return "center";
    case "bottom":
      return "bottom";
    default:
      return;
  }
}
function parseCssColorToHex(cssColor) {
  return parseCssColorToColorValue(cssColor)?.rgb;
}
var isEmptyOmittedGridSlotDOM = (element) => {
  if (!element.children || element.children.length !== 1) {
    return false;
  }
  const paragraph = element.children[0];
  if (paragraph?.localName !== "p" || paragraph.textContent !== "") {
    return false;
  }
  return Array.from(paragraph.children).every((child) => child.localName === "br");
};
function parseCellAttrsFromDOM(element) {
  const style = element.style;
  const borders = extractCellBordersFromCSS(style);
  const margins = extractCellMarginsFromCSS(style);
  const rawValign = element.dataset["valign"];
  const valignFromData = rawValign === "top" || rawValign === "center" || rawValign === "bottom" ? rawValign : undefined;
  const verticalAlign = valignFromData ?? mapCssVerticalAlign(style.verticalAlign) ?? undefined;
  const rawBgColor = element.dataset["bgcolor"];
  const backgroundColor = (isValidHexColor(rawBgColor) ? rawBgColor : undefined) || parseCssColorToHex(style.backgroundColor) || undefined;
  const rawOmittedGridSlot = element.dataset["omittedGridSlot"];
  const omittedGridSlot = isEmptyOmittedGridSlotDOM(element) && isOmittedGridSlot(rawOmittedGridSlot) ? rawOmittedGridSlot : undefined;
  const colspan = Number(element.getAttribute("colspan") ?? "1") || 1;
  const rowspan = Number(element.getAttribute("rowspan") ?? "1") || 1;
  return {
    colspan,
    rowspan,
    ...verticalAlign !== undefined ? { verticalAlign } : {},
    ...backgroundColor !== undefined ? { backgroundColor } : {},
    ...borders ? { borders } : {},
    ...margins ? { margins } : {},
    ...omittedGridSlot !== undefined ? { _omittedGridSlot: omittedGridSlot } : {}
  };
}
var tableSpec = {
  content: "tableRow+",
  group: "block",
  tableRole: "table",
  isolating: true,
  attrs: {
    styleId: { default: null },
    width: { default: null },
    widthType: { default: null },
    justification: { default: null },
    columnWidths: { default: null },
    _omittedColumnWidths: { default: undefined },
    floating: { default: null },
    cellMargins: { default: null },
    _resolvedCellMargins: { default: null },
    look: { default: null },
    borders: { default: null },
    _resolvedIndent: { default: null },
    _resolvedJustification: { default: null },
    _resolvedBidi: { default: null },
    _originalFormatting: { default: null },
    tblPrChange: { default: null },
    _bookmarks: { default: null },
    _preserved: { default: null },
    carrierStack: { default: null },
    _suggestedInsert: { default: null }
  },
  parseDOM: [
    {
      tag: "table",
      getAttrs(dom) {
        const styleId = dom.dataset["styleId"];
        const rawJustification = dom.dataset["justification"];
        const justification = rawJustification !== undefined && isOneOf(rawJustification, TABLE_JUSTIFICATION_VALUES) ? rawJustification : undefined;
        return {
          ...styleId ? { styleId } : {},
          ...justification !== undefined ? { justification } : {}
        };
      }
    }
  ],
  toDOM(node) {
    const attrs = expectTableAttrs(node);
    const domAttrs = { class: "docx-table" };
    if (attrs.styleId) {
      domAttrs["data-style-id"] = attrs.styleId;
    }
    const styles = ["border-collapse: collapse"];
    if (attrs.width !== undefined && attrs.widthType === "pct") {
      styles.push(`width: ${attrs.width / 50}%`);
    } else if (attrs.width !== undefined && attrs.widthType === "dxa") {
      const widthPx = Math.round(attrs.width / 20 * 1.333);
      styles.push(`width: ${widthPx}px`);
    } else {
      styles.push("width: 100%");
    }
    styles.push("table-layout: fixed");
    styles.push(...tablePlacementStyles(attrs));
    domAttrs["style"] = styles.join("; ");
    return ["table", domAttrs, ["tbody", 0]];
  }
};
var tableRowSpec = {
  content: "(tableCell | tableHeader)*",
  tableRole: "row",
  attrs: {
    height: { default: null },
    heightRule: { default: null },
    isHeader: { default: false },
    _resolvedHeader: { default: null },
    hidden: { default: null },
    _batchRowCleanup: { default: null },
    _resolvedJustification: { default: null },
    _originalFormatting: { default: null },
    _tablePropertyExceptions: { default: null },
    trPrChange: { default: null },
    tblPrExChange: { default: null },
    _preservedAttributes: { default: null },
    _bookmarks: { default: null },
    _moveRangeMarkers: { default: undefined },
    contentControls: { default: null },
    carrierStack: { default: null },
    _preserved: { default: null },
    trIns: { default: null },
    trDel: { default: null }
  },
  parseDOM: [{ tag: "tr" }],
  toDOM(node) {
    const attrs = expectTableRowAttrs(node);
    const domAttrs = {};
    if (typeof attrs.height === "number") {
      const heightPx = Math.round(attrs.height / 20 * 1.333);
      domAttrs["style"] = `height: ${heightPx}px`;
    }
    if (attrs.hidden) {
      domAttrs["style"] = `${domAttrs["style"] ? `${domAttrs["style"]}; ` : ""}display: none`;
    }
    return ["tr", domAttrs, 0];
  }
};
function buildCellBorderStyles(attrs) {
  const styles = [];
  const borders = attrs.borders;
  if (!borders) {
    return styles;
  }
  const borderToCss = (border) => {
    if (!border || border.style === undefined || statesNoBorder(border.style)) {
      return "none";
    }
    const widthPx = border.size !== undefined && border.size > 0 ? Math.max(1, Math.round(border.size / 8 * 1.333)) : 1;
    const color = resolveColor(border.color, undefined);
    return `${widthPx}px ${cssBorderStyle(border.style)} ${color}`;
  };
  styles.push(`border-top: ${borderToCss(borders.top)}`);
  styles.push(`border-bottom: ${borderToCss(borders.bottom)}`);
  styles.push(`border-left: ${borderToCss(borders.left)}`);
  styles.push(`border-right: ${borderToCss(borders.right)}`);
  return styles;
}
function buildCellPaddingStyles(attrs) {
  const margins = attrs.margins;
  if (!margins) {
    const px = Math.round(108 / 20 * 1.333);
    return [`padding: ${px}px ${px}px`];
  }
  const toPixels = (twips) => twips !== undefined && twips > 0 ? Math.round(twips / 20 * 1.333) : 0;
  const top = toPixels(margins.top);
  const right = toPixels(margins.right);
  const bottom = toPixels(margins.bottom);
  const left = toPixels(margins.left);
  return [`padding: ${top}px ${right}px ${bottom}px ${left}px`];
}
var tablePlacementStyles = (attrs) => {
  if (attrs.justification === undefined) {
    return [];
  }
  const alignment = resolveTablePlacementAlignment(attrs.justification, attrs._resolvedBidi === true);
  if (alignment === "center") {
    return ["margin-left: auto", "margin-right: auto"];
  }
  return alignment === "right" ? ["margin-left: auto"] : [];
};
function buildTextDirectionStyles(textDirection) {
  if (!textDirection) {
    return [];
  }
  const flow = textFlowCss(textDirection);
  const styles = [];
  if (flow.writingMode !== "horizontal-tb") {
    styles.push(`writing-mode: ${flow.writingMode}`);
  }
  if (flow.rotateDegrees !== undefined) {
    styles.push(`transform: rotate(${String(flow.rotateDegrees)}deg)`);
  }
  return styles;
}
function buildCellWidthStyles(attrs) {
  const styles = [];
  if (attrs.colwidth && attrs.colwidth.length > 0) {
    const totalWidth = attrs.colwidth.reduce((sum, w) => sum + w, 0);
    styles.push(`width: ${totalWidth}px`);
  } else if (attrs.width !== undefined && attrs.widthType === "pct") {
    styles.push(`width: ${attrs.width}%`);
  } else if (attrs.width !== undefined) {
    const widthPx = Math.round(attrs.width / 20 * 1.333);
    styles.push(`width: ${widthPx}px`);
  }
  return styles;
}
var statedCellWidth = (value, type) => ({
  width: value,
  widthType: type,
  _authoredWidth: { value, type }
});
var tableCellSpec = {
  content: "(paragraph | table | textBox | blockSdt | blockCustomXml | preservedBlock | blockBookmarkBoundary | blockMoveRangeBoundary | blockCommentRangeBoundary)+",
  tableRole: "cell",
  isolating: true,
  attrs: {
    _docxCellId: { default: null },
    colspan: { default: 1 },
    rowspan: { default: 1 },
    _omittedGridSlot: { default: null },
    colwidth: { default: null },
    width: { default: null },
    widthType: { default: null },
    _authoredWidth: { default: null },
    verticalAlign: { default: null },
    _resolvedVerticalAlign: { default: null },
    backgroundColor: { default: null },
    _resolvedBackgroundColor: { default: null },
    borders: { default: null },
    _resolvedBorders: { default: null },
    margins: { default: null },
    _resolvedMargins: { default: null },
    textDirection: { default: null },
    noWrap: { default: false },
    hideMark: { default: false },
    _originalFormatting: { default: null },
    tcPrChange: { default: null },
    cellMarker: { default: null },
    contentControls: { default: null },
    carrierStack: { default: null },
    _preserveVMergeRestart: { default: null },
    _docxVMergeContinuationCells: { default: null }
  },
  parseDOM: [
    {
      tag: "td",
      getAttrs: (dom) => parseCellAttrsFromDOM(dom)
    }
  ],
  toDOM(node) {
    const attrs = expectTableCellAttrs(node);
    const domAttrs = { class: "docx-table-cell" };
    const omittedGridSlot = isEmptyOmittedGridSlotNode(node) && isOmittedGridSlot(attrs._omittedGridSlot) ? attrs._omittedGridSlot : undefined;
    if (attrs.colspan > 1) {
      domAttrs["colspan"] = String(attrs.colspan);
    }
    if (attrs.rowspan > 1) {
      domAttrs["rowspan"] = String(attrs.rowspan);
    }
    const styles = [];
    if (omittedGridSlot !== undefined) {
      domAttrs["aria-hidden"] = "true";
      domAttrs["class"] = "docx-table-omitted-grid-slot";
      domAttrs["contenteditable"] = "false";
      domAttrs["data-omitted-grid-slot"] = omittedGridSlot;
      styles.push("visibility: hidden", "pointer-events: none", "padding: 0", "border: none");
    } else {
      styles.push(...buildCellPaddingStyles(attrs));
    }
    if (attrs.noWrap) {
      styles.push("white-space: nowrap");
    } else {
      styles.push("word-wrap: break-word", "overflow-wrap: break-word", "overflow: hidden");
    }
    styles.push(...buildCellWidthStyles(attrs));
    styles.push(...buildCellBorderStyles(attrs));
    styles.push(...buildTextDirectionStyles(attrs.textDirection));
    if (attrs.verticalAlign) {
      domAttrs["data-valign"] = attrs.verticalAlign;
      styles.push(`vertical-align: ${attrs.verticalAlign}`);
    }
    if (attrs.backgroundColor) {
      domAttrs["data-bgcolor"] = attrs.backgroundColor;
      styles.push(`background-color: #${attrs.backgroundColor}`);
    }
    domAttrs["style"] = styles.join("; ");
    return ["td", domAttrs, 0];
  }
};
var tableHeaderSpec = {
  content: "(paragraph | table | textBox | blockSdt | blockCustomXml | preservedBlock | blockBookmarkBoundary | blockMoveRangeBoundary | blockCommentRangeBoundary)+",
  tableRole: "header_cell",
  isolating: true,
  attrs: {
    _docxCellId: { default: null },
    colspan: { default: 1 },
    rowspan: { default: 1 },
    _omittedGridSlot: { default: null },
    colwidth: { default: null },
    width: { default: null },
    widthType: { default: null },
    _authoredWidth: { default: null },
    verticalAlign: { default: null },
    _resolvedVerticalAlign: { default: null },
    backgroundColor: { default: null },
    _resolvedBackgroundColor: { default: null },
    borders: { default: null },
    _resolvedBorders: { default: null },
    margins: { default: null },
    _resolvedMargins: { default: null },
    textDirection: { default: null },
    noWrap: { default: false },
    hideMark: { default: false },
    _originalFormatting: { default: null },
    tcPrChange: { default: null },
    cellMarker: { default: null },
    contentControls: { default: null },
    carrierStack: { default: null },
    _preserveVMergeRestart: { default: null },
    _docxVMergeContinuationCells: { default: null }
  },
  parseDOM: [
    {
      tag: "th",
      getAttrs: (dom) => parseCellAttrsFromDOM(dom)
    }
  ],
  toDOM(node) {
    const attrs = expectTableCellAttrs(node);
    const domAttrs = { class: "docx-table-header" };
    const omittedGridSlot = isEmptyOmittedGridSlotNode(node) && isOmittedGridSlot(attrs._omittedGridSlot) ? attrs._omittedGridSlot : undefined;
    if (attrs.colspan > 1) {
      domAttrs["colspan"] = String(attrs.colspan);
    }
    if (attrs.rowspan > 1) {
      domAttrs["rowspan"] = String(attrs.rowspan);
    }
    const styles = ["font-weight: bold"];
    if (omittedGridSlot !== undefined) {
      domAttrs["aria-hidden"] = "true";
      domAttrs["class"] = "docx-table-omitted-grid-slot";
      domAttrs["contenteditable"] = "false";
      domAttrs["data-omitted-grid-slot"] = omittedGridSlot;
      styles.push("visibility: hidden", "pointer-events: none", "padding: 0", "border: none");
    } else {
      styles.push(...buildCellPaddingStyles(attrs));
    }
    if (attrs.noWrap) {
      styles.push("white-space: nowrap");
    } else {
      styles.push("word-wrap: break-word", "overflow-wrap: break-word", "overflow: hidden");
    }
    styles.push(...buildCellWidthStyles(attrs));
    styles.push(...buildCellBorderStyles(attrs));
    styles.push(...buildTextDirectionStyles(attrs.textDirection));
    if (attrs.verticalAlign) {
      domAttrs["data-valign"] = attrs.verticalAlign;
      styles.push(`vertical-align: ${attrs.verticalAlign}`);
    }
    if (attrs.backgroundColor) {
      domAttrs["data-bgcolor"] = attrs.backgroundColor;
      styles.push(`background-color: #${attrs.backgroundColor}`);
    }
    domAttrs["style"] = styles.join("; ");
    return ["th", domAttrs, 0];
  }
};
function getTableContext(state) {
  const { selection } = state;
  const { $from } = selection;
  const isCellSel = selection instanceof CellSelection;
  let table;
  let tablePos;
  let rowIndex;
  let columnIndex;
  let cellNode;
  let cellPos;
  for (let d = $from.depth;d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      cellNode = node;
      cellPos = $from.before(d);
    } else if (node.type.name === "tableRow") {
      const tableNode = $from.node(d - 1);
      if (tableNode.type.name === "table") {
        rowIndex = $from.index(d - 1);
      }
    } else if (node.type.name === "table") {
      table = node;
      tablePos = $from.before(d);
      break;
    }
  }
  if (!table) {
    return { isInTable: false };
  }
  const map = TableMap.get(table);
  const rowCount = table.childCount;
  const columnCount = map.width;
  if (cellPos !== undefined && tablePos !== undefined) {
    columnIndex = map.findCell(cellPos - tablePos - 1).left;
  }
  const canSplitCell = cellNode !== undefined && ((Number(cellNode.attrs["colspan"]) || 1) > 1 || (Number(cellNode.attrs["rowspan"]) || 1) > 1);
  let cellBorderColor;
  let cellBackgroundColor;
  if (cellNode) {
    const attrs = cellNode.attrs;
    if (typeof attrs["backgroundColor"] === "string" && attrs["backgroundColor"]) {
      cellBackgroundColor = attrs["backgroundColor"];
    }
    const { borders } = expectTableCellAttrs(cellNode);
    if (borders) {
      for (const side of ["top", "right", "bottom", "left"]) {
        const border = borders[side];
        if (border?.color && border.style !== undefined && !statesNoBorder(border.style)) {
          cellBorderColor = border.color;
          break;
        }
      }
    }
  }
  return {
    isInTable: true,
    table,
    ...tablePos !== undefined ? { tablePos } : {},
    ...rowIndex !== undefined ? { rowIndex } : {},
    ...columnIndex !== undefined ? { columnIndex } : {},
    rowCount,
    columnCount,
    hasMultiCellSelection: isCellSel,
    canSplitCell,
    ...cellBorderColor !== undefined ? { cellBorderColor } : {},
    ...cellBackgroundColor !== undefined ? { cellBackgroundColor } : {}
  };
}
function isInTableCell(state) {
  const { $from } = state.selection;
  for (let d = $from.depth;d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      return true;
    }
  }
  return false;
}
function findCellInfo(state) {
  const { $from } = state.selection;
  let cellDepth = -1;
  let rowDepth = -1;
  let tableDepth = -1;
  for (let d = $from.depth;d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      cellDepth = d;
    } else if (node.type.name === "tableRow") {
      rowDepth = d;
    } else if (node.type.name === "table") {
      tableDepth = d;
      break;
    }
  }
  if (cellDepth === -1 || rowDepth === -1 || tableDepth === -1) {
    return null;
  }
  return { cellDepth, cellPos: $from.before(cellDepth), rowDepth, tableDepth };
}
var authoredCells = (table, tablePos) => {
  const cells = [];
  table.forEach((row, rowOffset) => {
    const rowPos = tablePos + 1 + rowOffset;
    row.forEach((cell, cellOffset) => {
      const omittedGridSlot = expectTableCellAttrs(cell)._omittedGridSlot;
      if (omittedGridSlot === undefined || omittedGridSlot === null) {
        cells.push({ node: cell, pos: rowPos + 1 + cellOffset });
      }
    });
  });
  return cells;
};
var goToAdjacentAuthoredCell = (direction) => {
  return (state, dispatch) => {
    if (!isInTableCell(state)) {
      return false;
    }
    const info = findCellInfo(state);
    if (!info) {
      return false;
    }
    const { $from } = state.selection;
    const table = $from.node(info.tableDepth);
    const cells = authoredCells(table, $from.before(info.tableDepth));
    const currentIndex = cells.findIndex(({ pos }) => pos === info.cellPos);
    const targetIndex = currentIndex + direction;
    const target = currentIndex === -1 || targetIndex < 0 || targetIndex >= cells.length ? undefined : cells[targetIndex];
    if (!target)
      return false;
    if (dispatch) {
      const textPos = direction === 1 ? target.pos + 2 : target.pos + target.node.nodeSize - 2;
      const tr = state.tr.setSelection(Selection.near(state.doc.resolve(textPos), direction));
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
};
function goToNextCell() {
  return goToAdjacentAuthoredCell(1);
}
function goToPrevCell() {
  return goToAdjacentAuthoredCell(-1);
}
var addedRowTarget = (state) => {
  const { isInTable, tablePos } = getTableContext(state);
  if (!isInTable || tablePos === undefined)
    return;
  return { tablePos, rowIndex: selectedRect(state).bottom };
};
var goToRowStart = ({ tablePos, rowIndex }) => (state, dispatch) => {
  const table = state.doc.nodeAt(tablePos);
  if (table?.type.name !== "table" || rowIndex >= table.childCount)
    return false;
  let rowPos = tablePos + 1;
  for (let index = 0;index < rowIndex; index += 1)
    rowPos += table.child(index).nodeSize;
  const row = table.child(rowIndex);
  let cellPos = rowPos + 1;
  let target;
  for (let index = 0;index < row.childCount; index += 1) {
    const cell = row.child(index);
    if (expectTableCellAttrs(cell)._omittedGridSlot == null) {
      target = cellPos;
      break;
    }
    cellPos += cell.nodeSize;
  }
  if (target === undefined)
    return false;
  if (dispatch) {
    const tr = state.tr.setSelection(Selection.near(state.doc.resolve(target + 2), 1));
    dispatch(tr.scrollIntoView());
  }
  return true;
};
var TableNodeExtension = createNodeExtension({
  name: "table",
  schemaNodeName: "table",
  nodeSpec: tableSpec
});
var TableRowExtension = createNodeExtension({
  name: "tableRow",
  schemaNodeName: "tableRow",
  nodeSpec: tableRowSpec
});
var TableCellExtension = createNodeExtension({
  name: "tableCell",
  schemaNodeName: "tableCell",
  nodeSpec: tableCellSpec
});
var TableHeaderExtension = createNodeExtension({
  name: "tableHeader",
  schemaNodeName: "tableHeader",
  nodeSpec: tableHeaderSpec
});
var TablePluginExtension = createExtension({
  name: "tablePlugin",
  onSchemaReady(ctx) {
    const { schema } = ctx;
    if (!schema.nodes["paragraph"]) {
      panic("Missing node type: paragraph");
    }
    if (!schema.nodes["tableCell"]) {
      panic("Missing node type: tableCell");
    }
    if (!schema.nodes["tableRow"]) {
      panic("Missing node type: tableRow");
    }
    if (!schema.nodes["table"]) {
      panic("Missing node type: table");
    }
    const documentTableTypes = (documentSchema) => ({
      paragraph: documentSchema.nodes["paragraph"] ?? panic("Missing node type: paragraph"),
      tableCell: documentSchema.nodes["tableCell"] ?? panic("Missing node type: tableCell"),
      tableRow: documentSchema.nodes["tableRow"] ?? panic("Missing node type: tableRow"),
      table: documentSchema.nodes["table"] ?? panic("Missing node type: table")
    });
    function chainCommands(...commands) {
      return (state, dispatch, view) => {
        for (const cmd of commands) {
          if (cmd(state, dispatch, view)) {
            return true;
          }
        }
        return false;
      };
    }
    function buildCellAttrsFromTemplate(templateCell, overrides = {}) {
      const baseAttrs = templateCell?.attrs ?? {};
      return {
        colspan: Number(baseAttrs["colspan"]) || 1,
        rowspan: 1,
        colwidth: baseAttrs["colwidth"],
        width: baseAttrs["width"],
        widthType: baseAttrs["widthType"],
        _authoredWidth: baseAttrs["_authoredWidth"],
        verticalAlign: baseAttrs["verticalAlign"],
        backgroundColor: baseAttrs["backgroundColor"],
        borders: baseAttrs["borders"],
        margins: baseAttrs["margins"],
        textDirection: baseAttrs["textDirection"],
        noWrap: baseAttrs["noWrap"],
        ...overrides
      };
    }
    function createTable(documentSchema, rows, cols, borderColor = "000000", contentWidthTwips = 9360) {
      const types = documentTableTypes(documentSchema);
      const tableRows = [];
      const colWidthTwips = Math.floor(contentWidthTwips / cols);
      const defaultRowHeightTwips = 360;
      const defaultRowHeightRule = "atLeast";
      const defaultBorder = {
        style: "single",
        size: 4,
        color: { rgb: borderColor }
      };
      const defaultBorders = {
        top: defaultBorder,
        bottom: defaultBorder,
        left: defaultBorder,
        right: defaultBorder
      };
      for (let r = 0;r < rows; r++) {
        const cells = [];
        for (let c = 0;c < cols; c++) {
          const paragraph = types.paragraph.create();
          const cellAttrs = {
            colspan: 1,
            rowspan: 1,
            borders: defaultBorders,
            ...statedCellWidth(colWidthTwips, "dxa")
          };
          cells.push(types.tableCell.create(cellAttrs, paragraph));
        }
        tableRows.push(types.tableRow.create({ height: defaultRowHeightTwips, heightRule: defaultRowHeightRule }, cells));
      }
      const columnWidths = Array.from({ length: cols }, () => colWidthTwips);
      return types.table.create({
        columnWidths,
        width: contentWidthTwips,
        widthType: "dxa"
      }, tableRows);
    }
    function insertTable(rows, cols) {
      return (state, dispatch) => {
        const { $from } = state.selection;
        let borderColor = "000000";
        const marks = state.storedMarks ?? $from.marks();
        for (const mark of marks) {
          if (mark.type.name === "textColor" && typeof mark.attrs["rgb"] === "string") {
            borderColor = mark.attrs["rgb"];
            break;
          }
        }
        let insertPos = $from.pos;
        for (let d = $from.depth;d > 0; d--) {
          const node = $from.node(d);
          if (node.type.name === "paragraph" || node.type.name === "table") {
            insertPos = $from.after(d);
            break;
          }
        }
        if (dispatch) {
          let contentWidthTwips = 9360;
          for (let d = $from.depth;d > 0; d--) {
            const node = $from.node(d);
            if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
              const cellWidth = Number(node.attrs["width"]);
              if (cellWidth > 0) {
                contentWidthTwips = Math.max(cellWidth - 216, 360);
              }
              break;
            }
          }
          let table = createTable(state.schema, rows, cols, borderColor, contentWidthTwips);
          let emptyParagraph = documentTableTypes(state.schema).paragraph.create();
          const revision = makeRevisionInfo(state);
          if (revision) {
            const rowRevision = {
              revisionId: revision.id,
              author: revision.author,
              date: revision.date
            };
            const rowsWithRevision = [];
            table.forEach((row) => {
              rowsWithRevision.push(row.type.create({ ...row.attrs, trIns: rowRevision }, row.content));
            });
            table = table.type.create(table.attrs, rowsWithRevision);
            emptyParagraph = emptyParagraph.type.create({
              ...emptyParagraph.attrs,
              pPrMark: { kind: "ins", info: revision }
            });
          }
          const $insert = state.doc.resolve(insertPos);
          const needsLeadingParagraph = $insert.nodeBefore?.type.name === "table";
          const insertContent = needsLeadingParagraph ? [emptyParagraph, table, emptyParagraph] : [table, emptyParagraph];
          const tr = state.tr.insert(insertPos, insertContent);
          let tableStartPos = insertPos + 1;
          if (needsLeadingParagraph) {
            tableStartPos += emptyParagraph.nodeSize;
          }
          const firstCellPos = tableStartPos + 1;
          const firstCellContentPos = firstCellPos + 1;
          tr.setSelection(TextSelection.create(tr.doc, firstCellContentPos));
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function insertTableRow(state, dispatch, boundaryOffset) {
      const context = getTableContext(state);
      if (!context.isInTable || context.rowIndex === undefined || !context.table || context.tablePos === undefined) {
        return false;
      }
      if (!dispatch) {
        return true;
      }
      const { table, tablePos } = context;
      const rect = selectedRect(state);
      const boundaryRow = boundaryOffset === 0 ? rect.top : rect.bottom;
      const { map } = rect;
      const tableStart = tablePos + 1;
      const tr = state.tr;
      const paragraphType = state.schema.nodes["paragraph"];
      const cells = [];
      const extended = new Set;
      let lastTemplatePos = -1;
      for (let column = 0;column < map.width; column += 1) {
        const below = boundaryRow < map.height ? map.map[boundaryRow * map.width + column] : undefined;
        const above = boundaryRow > 0 ? map.map[(boundaryRow - 1) * map.width + column] : undefined;
        if (below !== undefined && below === above) {
          if (!extended.has(below)) {
            extended.add(below);
            const merged = table.nodeAt(below);
            if (merged) {
              tr.setNodeMarkup(tableStart + below, undefined, {
                ...merged.attrs,
                rowspan: (Number(merged.attrs["rowspan"]) || 1) + 1
              });
            }
          }
          continue;
        }
        const templatePos = below ?? above;
        const templateCell = templatePos === undefined ? null : table.nodeAt(templatePos);
        const omitted = templateCell?.attrs["_omittedGridSlot"] != null;
        if (templatePos === undefined || !omitted && templatePos === lastTemplatePos) {
          continue;
        }
        lastTemplatePos = templatePos;
        const template = omitted ? null : templateCell;
        cells.push((template?.type ?? tableNodeTypes(state.schema).cell).create(buildCellAttrsFromTemplate(template), paragraphType?.create() ?? null));
      }
      const rowNode = table.child(boundaryOffset === 0 ? rect.top : rect.bottom - 1);
      const newRow = rowNode.type.create({
        height: rowNode.attrs["height"] ?? 360,
        heightRule: rowNode.attrs["heightRule"] ?? "atLeast"
      }, cells);
      let rowPos = tableStart;
      for (let i = 0;i < boundaryRow; i += 1) {
        rowPos += table.child(i).nodeSize;
      }
      tr.insert(rowPos, newRow);
      dispatch(tr.scrollIntoView());
      return true;
    }
    function addRowAbove(state, dispatch) {
      return insertTableRow(state, dispatch, 0);
    }
    function addRowBelow(state, dispatch) {
      return insertTableRow(state, dispatch, 1);
    }
    function deleteRow(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.rowIndex === undefined || !context.table || context.tablePos === undefined) {
        return false;
      }
      const tablePos = context.tablePos;
      const table = context.table;
      const rowCount = context.rowCount ?? 0;
      if (rowCount <= 0) {
        return false;
      }
      let firstRow;
      let lastRow;
      if (state.selection instanceof CellSelection) {
        const rect = selectedRect(state);
        firstRow = Math.max(0, Math.min(rect.top, rowCount - 1));
        lastRow = Math.min(Math.max(rect.bottom - 1, firstRow), rowCount - 1);
      } else {
        firstRow = context.rowIndex;
        lastRow = context.rowIndex;
      }
      const coversAllRows = firstRow === 0 && lastRow >= rowCount - 1;
      if (dispatch) {
        const tr = state.tr;
        const revision = trackedTableRevision(state, lastRow - firstRow + 1);
        if (revision) {
          const rows = [];
          table.forEach((_row, offset, rowIndex) => {
            if (rowIndex >= firstRow && rowIndex <= lastRow) {
              rows.push({ rowIndex, rowPosition: tablePos + 1 + offset });
            }
          });
          for (const [index, row] of rows.entries()) {
            applyTableRowDeletion({
              tr,
              deletion: {
                ...row,
                tablePosition: tablePos,
                tableStart: tablePos + 1
              },
              revision: {
                ...revision,
                revisionId: revision.revisionId + index
              }
            });
          }
          dispatch(tr.scrollIntoView());
          return true;
        }
        if (coversAllRows) {
          const tableEnd = tablePos + table.nodeSize;
          const parent = state.doc.resolve(tablePos).parent;
          const emptyParagraph = parent.childCount === 1 ? state.schema.nodes["paragraph"]?.createAndFill() : null;
          if (emptyParagraph) {
            tr.replaceWith(tablePos, tableEnd, emptyParagraph);
            tr.setSelection(TextSelection.near(tr.doc.resolve(tablePos + 1)));
          } else {
            tr.delete(tablePos, tableEnd);
          }
          dispatch(tr.scrollIntoView());
          return true;
        }
        const rect = selectedRect(state);
        for (let row = lastRow;row >= firstRow; row--) {
          removeTableRow(tr, rect, row);
          if (row > firstRow) {
            const updated = tr.doc.nodeAt(rect.tableStart - 1);
            if (updated) {
              rect.table = updated;
              rect.map = TableMap.get(updated);
            }
          }
        }
        dispatch(tr.scrollIntoView());
      }
      return true;
    }
    function insertColumnBeside(state, dispatch, side) {
      const context = getTableContext(state);
      if (!context.isInTable || context.columnIndex === undefined || !context.table || context.tablePos === undefined) {
        return false;
      }
      const tracking = makeRevisionInfo(state) !== null;
      if (tracking) {
        const rect = selectedRect(state);
        const tr = state.tr;
        const inserted = applyTableColumnInsertion({
          tr,
          insertion: {
            tablePosition: rect.tableStart - 1,
            columnIndex: side === "left" ? rect.left : rect.right
          },
          cellTexts: undefined,
          revision: trackedTableRevision(state, rect.map.height)
        });
        if (inserted.type !== "applied")
          return false;
        if (dispatch)
          dispatch(tr.scrollIntoView());
        return true;
      }
      if (dispatch) {
        const rect = selectedRect(state);
        const tr = state.tr;
        const paragraphType = state.schema.nodes["paragraph"];
        insertTableColumn({
          tr,
          tablePosition: rect.tableStart - 1,
          column: side === "left" ? rect.left : rect.right,
          templateColumn: side === "left" ? rect.left : rect.right - 1,
          createCell: (template) => {
            const cellType = template?.type ?? tableNodeTypes(state.schema).cell;
            const attrs = buildCellAttrsFromTemplate(template && (Number(template.attrs["colspan"]) || 1) === 1 ? template : null, { colspan: 1, rowspan: 1 });
            return cellType.create(attrs, paragraphType?.create() ?? null);
          }
        });
        dispatch(tr.scrollIntoView());
      }
      return true;
    }
    function addColumnLeft(state, dispatch) {
      return insertColumnBeside(state, dispatch, "left");
    }
    function addColumnRight(state, dispatch) {
      return insertColumnBeside(state, dispatch, "right");
    }
    function deleteColumn(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.columnIndex === undefined || !context.table || context.tablePos === undefined || (context.columnCount ?? 0) <= 1) {
        return false;
      }
      const rect = selectedRect(state);
      if (rect.right - rect.left >= rect.map.width) {
        return false;
      }
      if (makeRevisionInfo(state) !== null) {
        const tr = state.tr;
        for (let column = rect.left;column < rect.right; column += 1) {
          const deleted = applyTableColumnDeletion({
            tr,
            deletion: {
              tablePosition: rect.tableStart - 1,
              columnIndex: column
            },
            insertedColumnCount: 0,
            revision: trackedTableRevision(state, rect.map.height)
          });
          if (deleted.type !== "applied")
            return false;
        }
        if (dispatch)
          dispatch(tr.scrollIntoView());
        return true;
      }
      if (dispatch) {
        const tr = state.tr;
        removeTableColumns(tr, rect.tableStart - 1, rect.left, rect.right);
        dispatch(tr.scrollIntoView());
      }
      return true;
    }
    function deleteTable(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.tablePos === undefined || !context.table) {
        return false;
      }
      if (dispatch) {
        const tr = state.tr;
        tr.delete(context.tablePos, context.tablePos + context.table.nodeSize);
        dispatch(tr.scrollIntoView());
      }
      return true;
    }
    function selectTable(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.tablePos === undefined || !context.table) {
        return false;
      }
      if (dispatch) {
        const tableStart = context.tablePos + 1;
        const { map } = TableMap.get(context.table);
        const first = map.at(0);
        const last = map.at(-1);
        if (first === undefined || last === undefined) {
          return false;
        }
        dispatch(state.tr.setSelection(CellSelection.create(state.doc, tableStart + first, tableStart + last)));
      }
      return true;
    }
    function selectRow(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.tablePos === undefined || !context.table || context.rowIndex === undefined) {
        return false;
      }
      if (dispatch) {
        const tableStart = context.tablePos + 1;
        const tableMap = TableMap.get(context.table);
        const firstCell = tableMap.map[context.rowIndex * tableMap.width];
        if (firstCell === undefined) {
          return false;
        }
        dispatch(state.tr.setSelection(CellSelection.rowSelection(state.doc.resolve(tableStart + firstCell))));
      }
      return true;
    }
    function selectColumn(state, dispatch) {
      const context = getTableContext(state);
      if (!context.isInTable || context.tablePos === undefined || !context.table || context.columnIndex === undefined) {
        return false;
      }
      if (dispatch) {
        const tableStart = context.tablePos + 1;
        const tableMap = TableMap.get(context.table);
        const firstCell = tableMap.map[context.columnIndex];
        if (firstCell === undefined) {
          return false;
        }
        dispatch(state.tr.setSelection(CellSelection.colSelection(state.doc.resolve(tableStart + firstCell))));
      }
      return true;
    }
    function getTargetCellPositions(state) {
      const sel = state.selection;
      const cells = [];
      if (sel instanceof CellSelection) {
        sel.forEachCell((node, pos) => {
          cells.push({ pos, node });
        });
        return cells;
      }
      const { $from } = sel;
      for (let d = $from.depth;d > 0; d--) {
        const node = $from.node(d);
        if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
          cells.push({ pos: $from.before(d), node });
          break;
        }
      }
      return cells;
    }
    function buildTableGrid(table, tableStart) {
      const cellByPos = new Map;
      const cellByRC = new Map;
      const totalRows = table.childCount;
      let totalCols = 0;
      table.forEach((row, rowOffset, rowIdx) => {
        if (row.type.name !== "tableRow") {
          return;
        }
        let colIdx = 0;
        row.forEach((cell, cellOffset) => {
          const pos = tableStart + rowOffset + cellOffset + 2;
          const colspan = expectTableCellAttrs(cell).colspan || 1;
          cellByPos.set(pos, { rowIdx, colIdx, colspan, pos, node: cell });
          cellByRC.set(`${rowIdx},${colIdx}`, pos);
          colIdx += colspan;
        });
        totalCols = Math.max(totalCols, colIdx);
      });
      return { cellByPos, cellByRC, totalRows, totalCols };
    }
    function setTableBorders(preset, borderSpec) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const table = context.table;
          const tableStart = context.tablePos;
          const solidBorder = borderSpec ?? {
            style: "single",
            size: 4,
            color: { rgb: "000000" }
          };
          const noBorder = { style: "none" };
          const { cellByPos, cellByRC } = buildTableGrid(table, tableStart);
          const targetCells = getTargetCellPositions(state);
          let maxCol = -1, maxRow = -1, minCol = Infinity, minRow = Infinity;
          for (const { pos } of targetCells) {
            const info = cellByPos.get(pos);
            if (info) {
              minRow = Math.min(minRow, info.rowIdx);
              maxRow = Math.max(maxRow, info.rowIdx);
              minCol = Math.min(minCol, info.colIdx);
              maxCol = Math.max(maxCol, info.colIdx + info.colspan - 1);
            }
          }
          const modified = new Map;
          const getAttrs = (pos, node) => modified.get(pos) ?? expectTableCellAttrs(node);
          const setAttrs = (pos, attrs) => {
            modified.set(pos, attrs);
          };
          for (const { pos } of targetCells) {
            const info = cellByPos.get(pos);
            if (!info) {
              continue;
            }
            const isTopEdge = info.rowIdx === minRow;
            const isBottomEdge = info.rowIdx === maxRow;
            const isLeftEdge = info.colIdx === minCol;
            const isRightEdge = info.colIdx + info.colspan - 1 === maxCol;
            let cellBorders = {};
            switch (preset) {
              case "all":
                cellBorders = {
                  top: solidBorder,
                  bottom: solidBorder,
                  left: solidBorder,
                  right: solidBorder
                };
                break;
              case "outside":
                cellBorders = {
                  top: isTopEdge ? solidBorder : noBorder,
                  bottom: isBottomEdge ? solidBorder : noBorder,
                  left: isLeftEdge ? solidBorder : noBorder,
                  right: isRightEdge ? solidBorder : noBorder
                };
                break;
              case "inside":
                cellBorders = {
                  top: isTopEdge ? noBorder : solidBorder,
                  bottom: isBottomEdge ? noBorder : solidBorder,
                  left: isLeftEdge ? noBorder : solidBorder,
                  right: isRightEdge ? noBorder : solidBorder
                };
                break;
              case "none":
                cellBorders = {
                  top: noBorder,
                  bottom: noBorder,
                  left: noBorder,
                  right: noBorder
                };
                break;
              default:
                break;
            }
            const attrs = getAttrs(pos, info.node);
            const existingBorders = attrs.borders ?? {};
            setAttrs(pos, {
              ...attrs,
              borders: { ...existingBorders, ...cellBorders }
            });
            if (cellBorders.top) {
              const adjPos = cellByRC.get(`${info.rowIdx - 1},${info.colIdx}`);
              if (adjPos !== undefined) {
                const adj = cellByPos.get(adjPos);
                if (!adj) {
                  continue;
                }
                const adjAttrs = getAttrs(adjPos, adj.node);
                const adjBorders = adjAttrs.borders ?? {};
                setAttrs(adjPos, {
                  ...adjAttrs,
                  borders: { ...adjBorders, bottom: cellBorders.top }
                });
              }
            }
            if (cellBorders.bottom) {
              const adjPos = cellByRC.get(`${info.rowIdx + 1},${info.colIdx}`);
              if (adjPos !== undefined) {
                const adj = cellByPos.get(adjPos);
                if (!adj) {
                  continue;
                }
                const adjAttrs = getAttrs(adjPos, adj.node);
                const adjBorders = adjAttrs.borders ?? {};
                setAttrs(adjPos, {
                  ...adjAttrs,
                  borders: { ...adjBorders, top: cellBorders.bottom }
                });
              }
            }
            if (cellBorders.left) {
              const adjPos = cellByRC.get(`${info.rowIdx},${info.colIdx - 1}`);
              if (adjPos !== undefined) {
                const adj = cellByPos.get(adjPos);
                if (!adj) {
                  continue;
                }
                const adjAttrs = getAttrs(adjPos, adj.node);
                const adjBorders = adjAttrs.borders ?? {};
                setAttrs(adjPos, {
                  ...adjAttrs,
                  borders: { ...adjBorders, right: cellBorders.left }
                });
              }
            }
            if (cellBorders.right) {
              const adjPos = cellByRC.get(`${info.rowIdx},${info.colIdx + info.colspan}`);
              if (adjPos !== undefined) {
                const adj = cellByPos.get(adjPos);
                if (!adj) {
                  continue;
                }
                const adjAttrs = getAttrs(adjPos, adj.node);
                const adjBorders = adjAttrs.borders ?? {};
                setAttrs(adjPos, {
                  ...adjAttrs,
                  borders: { ...adjBorders, left: cellBorders.right }
                });
              }
            }
          }
          for (const [pos, attrs] of modified) {
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, attrs);
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setTableBorderPreset(preset) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const table = context.table;
          const tableStart = context.tablePos;
          const spec = preset === "all" ? { style: "single", size: 4, space: 0, color: { auto: true } } : { style: "none" };
          const tableBorders = {
            top: spec,
            bottom: spec,
            left: spec,
            right: spec,
            insideH: spec,
            insideV: spec
          };
          tr.setNodeMarkup(tableStart, undefined, {
            ...expectTableAttrs(table),
            borders: tableBorders
          });
          table.forEach((row, rowOffset) => {
            if (row.type.name !== "tableRow") {
              return;
            }
            row.forEach((cell, cellOffset) => {
              const pos = tableStart + rowOffset + cellOffset + 2;
              tr.setNodeMarkup(pos, undefined, {
                ...expectTableCellAttrs(cell),
                borders: { top: spec, bottom: spec, left: spec, right: spec }
              });
            });
          });
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setCellFillColor(color) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          const bgColor = color ? color.replace(/^#/u, "") : undefined;
          for (const { pos, node } of cells) {
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, mergeTableCellAttrs(node, { backgroundColor: bgColor }));
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setCellBorder(side, spec, clearOthers) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          const borderValue = spec ?? { style: "none" };
          const noBorder = { style: "none" };
          const allSides = ["top", "bottom", "left", "right"];
          const { cellByPos, cellByRC } = buildTableGrid(context.table, context.tablePos);
          const modified = new Map;
          const getAttrs = (p, n) => modified.get(p) ?? expectTableCellAttrs(n);
          const setAttrs = (p, a) => modified.set(p, a);
          const adjacentMap = {
            top: { adjSide: "bottom", dRow: -1, dCol: 0 },
            bottom: { adjSide: "top", dRow: 1, dCol: 0 },
            left: { adjSide: "right", dRow: 0, dCol: -1 },
            right: { adjSide: "left", dRow: 0, dCol: 1 }
          };
          for (const { pos, node } of cells) {
            const info = cellByPos.get(pos);
            const attrs = getAttrs(pos, node);
            const currentBorders = attrs.borders ?? {};
            const sides = side === "all" ? allSides : [side];
            const newBorders = clearOthers ? {
              top: noBorder,
              bottom: noBorder,
              left: noBorder,
              right: noBorder
            } : { ...currentBorders };
            for (const s of sides) {
              newBorders[s] = borderValue;
            }
            if (info) {
              const sidesToSync = clearOthers ? allSides : sides;
              for (const s of sidesToSync) {
                const syncValue = newBorders[s];
                const adj = adjacentMap[s];
                const adjColIdx = s === "right" ? info.colIdx + info.colspan : info.colIdx + adj.dCol;
                const adjPos = cellByRC.get(`${info.rowIdx + adj.dRow},${adjColIdx}`);
                if (adjPos !== undefined) {
                  const adjInfo = cellByPos.get(adjPos);
                  if (!adjInfo) {
                    continue;
                  }
                  const adjAttrs = getAttrs(adjPos, adjInfo.node);
                  const adjBorders = adjAttrs.borders ?? {};
                  setAttrs(adjPos, {
                    ...adjAttrs,
                    borders: { ...adjBorders, [adj.adjSide]: syncValue }
                  });
                }
              }
            }
            setAttrs(pos, { ...attrs, borders: newBorders });
          }
          for (const [p, a] of modified) {
            tr.setNodeMarkup(tr.mapping.map(p), undefined, a);
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setCellVerticalAlign(align) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          for (const { pos, node } of cells) {
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, mergeTableCellAttrs(node, { verticalAlign: align }));
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setCellMargins(margins) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          for (const { pos, node } of cells) {
            const currentMargins = expectTableCellAttrs(node).margins ?? {};
            const newMargins = { ...currentMargins, ...margins };
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, mergeTableCellAttrs(node, { margins: newMargins }));
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setCellTextDirection(direction) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          if (direction !== null && !isOneOf(direction, TEXT_DIRECTION_VALUES)) {
            return false;
          }
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          for (const { pos, node } of cells) {
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, mergeTableCellAttrs(node, {
              textDirection: direction ?? undefined
            }));
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function toggleNoWrap() {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          for (const { pos, node } of cells) {
            const attrs = expectTableCellAttrs(node);
            tr.setNodeMarkup(tr.mapping.map(pos), undefined, mergeTableCellAttrs(node, { noWrap: attrs.noWrap !== true }));
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setRowHeight(height, rule) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const { $from } = state.selection;
          for (let d = $from.depth;d > 0; d--) {
            const node = $from.node(d);
            if (node.type.name === "tableRow") {
              const pos = $from.before(d);
              tr.setNodeMarkup(pos, undefined, mergeTableRowAttrs(node, {
                height: height ?? undefined,
                heightRule: height !== null ? rule ?? "atLeast" : undefined
              }));
              dispatch(tr.scrollIntoView());
              return true;
            }
          }
        }
        return true;
      };
    }
    function distributeColumns() {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table || context.columnCount === undefined || context.columnCount === 0) {
          return false;
        }
        if (dispatch) {
          let tr = state.tr;
          const table = context.table;
          const colCount = context.columnCount;
          const existingWidths = expectTableAttrs(table).columnWidths;
          const totalWidthTwips = existingWidths ? existingWidths.reduce((sum, w) => sum + w, 0) : 9360;
          const equalWidth = Math.floor(totalWidthTwips / colCount);
          let rowPos = context.tablePos + 1;
          table.forEach((row) => {
            if (row.type.name === "tableRow") {
              let cellPos = rowPos + 1;
              row.forEach((cell) => {
                if (cell.type.name === "tableCell" || cell.type.name === "tableHeader") {
                  tr = tr.setNodeMarkup(cellPos, undefined, mergeTableCellAttrs(cell, {
                    width: equalWidth,
                    widthType: "dxa",
                    colwidth: null
                  }));
                }
                cellPos += cell.nodeSize;
              });
            }
            rowPos += row.nodeSize;
          });
          const newColumnWidths = Array.from({ length: colCount }, () => equalWidth);
          tr = tr.setNodeMarkup(context.tablePos, undefined, mergeTableAttrs(table, { columnWidths: newColumnWidths }));
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function autoFitContents() {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          let tr = state.tr;
          const table = context.table;
          let rowPos = context.tablePos + 1;
          table.forEach((row) => {
            if (row.type.name === "tableRow") {
              let cellPos = rowPos + 1;
              row.forEach((cell) => {
                if (cell.type.name === "tableCell" || cell.type.name === "tableHeader") {
                  tr = tr.setNodeMarkup(cellPos, undefined, mergeTableCellAttrs(cell, {
                    width: undefined,
                    widthType: undefined,
                    colwidth: null
                  }));
                }
                cellPos += cell.nodeSize;
              });
            }
            rowPos += row.nodeSize;
          });
          tr = tr.setNodeMarkup(context.tablePos, undefined, mergeTableAttrs(table, {
            columnWidths: undefined,
            width: undefined,
            widthType: "auto"
          }));
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function applyTableStyle(styleData) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          let tr = state.tr;
          const table = context.table;
          const tablePos = context.tablePos;
          const totalRows = table.childCount;
          const look = styleData.look ?? {
            firstRow: true,
            lastRow: false,
            noHBand: false,
            noVBand: true
          };
          const conditionals = styleData.conditionals ?? {};
          const tableBorders = styleData.tableBorders;
          tr = tr.setNodeMarkup(tablePos, undefined, mergeTableAttrs(table, {
            styleId: styleData.styleId,
            look: setTableLookFlags({
              look: expectTableAttrs(table).look,
              flags: {
                firstRow: look.firstRow === true,
                lastRow: look.lastRow === true,
                firstColumn: look.firstCol === true,
                lastColumn: look.lastCol === true,
                noHBand: look.noHBand === true,
                noVBand: look.noVBand === true
              }
            })
          }));
          let dataRowIndex = 0;
          let rowOffset = tablePos + 1;
          for (let rowIdx = 0;rowIdx < totalRows; rowIdx++) {
            const row = table.child(rowIdx);
            const isFirstRow = rowIdx === 0 && !!look.firstRow;
            const isLastRow = rowIdx === totalRows - 1 && !!look.lastRow;
            const bandingEnabled = look.noHBand !== true;
            const totalCols = row.childCount;
            let condType;
            if (isFirstRow) {
              condType = "firstRow";
            } else if (isLastRow) {
              condType = "lastRow";
            } else if (bandingEnabled) {
              condType = dataRowIndex % 2 === 0 ? "band1Horz" : "band2Horz";
              dataRowIndex++;
            } else {
              dataRowIndex++;
            }
            let cellOffset = rowOffset + 1;
            for (let colIdx = 0;colIdx < totalCols; colIdx++) {
              const cell = row.child(colIdx);
              const cellPos = tr.mapping.map(cellOffset);
              let cellCondType = condType;
              const isFirstCol = colIdx === 0 && !!look.firstCol;
              const isLastCol = colIdx === totalCols - 1 && !!look.lastCol;
              if (isFirstRow && isFirstCol && conditionals["nwCell"]) {
                cellCondType = "nwCell";
              } else if (isFirstRow && isLastCol && conditionals["neCell"]) {
                cellCondType = "neCell";
              } else if (isLastRow && isFirstCol && conditionals["swCell"]) {
                cellCondType = "swCell";
              } else if (isLastRow && isLastCol && conditionals["seCell"]) {
                cellCondType = "seCell";
              } else if (isFirstCol) {
                cellCondType = "firstCol";
              } else if (isLastCol) {
                cellCondType = "lastCol";
              }
              const cond = cellCondType ? conditionals[cellCondType] : undefined;
              const cellBorders = {};
              const sides = ["top", "bottom", "left", "right"];
              for (const side of sides) {
                if (cond?.borders && cond.borders[side] !== undefined) {
                  const border = cond.borders[side];
                  if (border) {
                    cellBorders[side] = border;
                  }
                } else if (tableBorders) {
                  let border;
                  if (side === "top" && rowIdx > 0 || side === "bottom" && rowIdx < totalRows - 1) {
                    border = tableBorders.insideH ?? tableBorders[side];
                  } else if (side === "left" && colIdx > 0 || side === "right" && colIdx < totalCols - 1) {
                    border = tableBorders.insideV ?? tableBorders[side];
                  } else {
                    border = tableBorders[side];
                  }
                  if (border) {
                    cellBorders[side] = border;
                  }
                }
              }
              tr = tr.setNodeMarkup(cellPos, undefined, mergeTableCellAttrs(cell, {
                backgroundColor: cond?.backgroundColor,
                borders: Object.keys(cellBorders).length > 0 ? cellBorders : undefined
              }));
              cellOffset += cell.nodeSize;
            }
            rowOffset += row.nodeSize;
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setTableProperties(props) {
      return (state, dispatch) => {
        if (props.widthType !== undefined && props.widthType !== null && !isOneOf(props.widthType, TABLE_WIDTH_TYPE_VALUES)) {
          return false;
        }
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          tr.setNodeMarkup(context.tablePos, undefined, mergeTableAttrs(context.table, {
            ..."width" in props ? { width: props.width ?? undefined } : {},
            ..."widthType" in props ? { widthType: props.widthType ?? undefined } : {},
            ..."justification" in props ? { justification: props.justification ?? undefined } : {}
          }));
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function toggleHeaderRow() {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const { $from } = state.selection;
          for (let d = $from.depth;d > 0; d--) {
            const node = $from.node(d);
            if (node.type.name === "tableRow") {
              const pos = $from.before(d);
              const attrs = expectTableRowAttrs(node);
              tr.setNodeMarkup(pos, undefined, mergeTableRowAttrs(node, { isHeader: attrs.isHeader !== true }));
              dispatch(tr.scrollIntoView());
              return true;
            }
          }
        }
        return true;
      };
    }
    function setTableBorderColor(color) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          const rgb = color.replace(/^#/u, "");
          const defaultBorder = { style: "single", size: 4 };
          const { cellByPos, cellByRC } = buildTableGrid(context.table, context.tablePos);
          const modified = new Map;
          const getAttrs = (p, n) => modified.get(p) ?? expectTableCellAttrs(n);
          const setAttrs = (p, a) => modified.set(p, a);
          const adjacentMap = {
            top: { adjSide: "bottom", dRow: -1, dCol: 0 },
            bottom: { adjSide: "top", dRow: 1, dCol: 0 },
            left: { adjSide: "right", dRow: 0, dCol: -1 },
            right: { adjSide: "left", dRow: 0, dCol: 1 }
          };
          for (const { pos, node } of cells) {
            const info = cellByPos.get(pos);
            const attrs = getAttrs(pos, node);
            const currentBorders = attrs.borders ?? {};
            const newBorders = {};
            for (const side of ["top", "bottom", "left", "right"]) {
              const borderVal = {
                ...defaultBorder,
                ...currentBorders[side],
                color: { rgb }
              };
              newBorders[side] = borderVal;
              if (info) {
                const adj = adjacentMap[side];
                const adjColIdx = side === "right" ? info.colIdx + info.colspan : info.colIdx + adj.dCol;
                const adjPos = cellByRC.get(`${info.rowIdx + adj.dRow},${adjColIdx}`);
                if (adjPos !== undefined) {
                  const adjInfo = cellByPos.get(adjPos);
                  if (!adjInfo) {
                    continue;
                  }
                  const adjAttrs = getAttrs(adjPos, adjInfo.node);
                  const adjBorders = adjAttrs.borders ?? {};
                  setAttrs(adjPos, {
                    ...adjAttrs,
                    borders: { ...adjBorders, [adj.adjSide]: borderVal }
                  });
                }
              }
            }
            setAttrs(pos, {
              ...attrs,
              borders: { ...currentBorders, ...newBorders }
            });
          }
          for (const [p, a] of modified) {
            tr.setNodeMarkup(tr.mapping.map(p), undefined, a);
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function setTableBorderWidth(size) {
      return (state, dispatch) => {
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr;
          const cells = getTargetCellPositions(state);
          const defaultBorder = {
            style: "single",
            color: { rgb: "000000" }
          };
          const { cellByPos, cellByRC } = buildTableGrid(context.table, context.tablePos);
          const modified = new Map;
          const getAttrs = (p, n) => modified.get(p) ?? expectTableCellAttrs(n);
          const setAttrs = (p, a) => modified.set(p, a);
          const adjacentMap = {
            top: { adjSide: "bottom", dRow: -1, dCol: 0 },
            bottom: { adjSide: "top", dRow: 1, dCol: 0 },
            left: { adjSide: "right", dRow: 0, dCol: -1 },
            right: { adjSide: "left", dRow: 0, dCol: 1 }
          };
          for (const { pos, node } of cells) {
            const info = cellByPos.get(pos);
            const attrs = getAttrs(pos, node);
            const currentBorders = attrs.borders ?? {};
            const newBorders = {};
            for (const side of ["top", "bottom", "left", "right"]) {
              const borderVal = {
                ...defaultBorder,
                ...currentBorders[side],
                size
              };
              newBorders[side] = borderVal;
              if (info) {
                const adj = adjacentMap[side];
                const adjColIdx = side === "right" ? info.colIdx + info.colspan : info.colIdx + adj.dCol;
                const adjPos = cellByRC.get(`${info.rowIdx + adj.dRow},${adjColIdx}`);
                if (adjPos !== undefined) {
                  const adjInfo = cellByPos.get(adjPos);
                  if (!adjInfo) {
                    continue;
                  }
                  const adjAttrs = getAttrs(adjPos, adjInfo.node);
                  const adjBorders = adjAttrs.borders ?? {};
                  setAttrs(adjPos, {
                    ...adjAttrs,
                    borders: { ...adjBorders, [adj.adjSide]: borderVal }
                  });
                }
              }
            }
            setAttrs(pos, {
              ...attrs,
              borders: { ...currentBorders, ...newBorders }
            });
          }
          for (const [p, a] of modified) {
            tr.setNodeMarkup(tr.mapping.map(p), undefined, a);
          }
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function deleteTableIfSelected() {
      return (state, dispatch) => {
        const selection = state.selection;
        const isCellSel = "$anchorCell" in selection && typeof selection.forEachCell === "function";
        if (!isCellSel) {
          return false;
        }
        const context = getTableContext(state);
        if (!context.isInTable || context.tablePos === undefined || !context.table) {
          return false;
        }
        let totalCells = 0;
        context.table.descendants((node) => {
          if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
            totalCells += 1;
          }
        });
        let selectedCells = 0;
        selection.forEachCell(() => {
          selectedCells += 1;
        });
        const isFullTable = totalCells > 0 && selectedCells >= totalCells;
        if (!isFullTable) {
          return false;
        }
        if (dispatch) {
          const tr = state.tr.delete(context.tablePos, context.tablePos + context.table.nodeSize);
          dispatch(tr.scrollIntoView());
        }
        return true;
      };
    }
    function preventTableMergeAtGap() {
      return (state) => {
        const { $from, empty } = state.selection;
        if (!empty) {
          return false;
        }
        const parent = $from.parent;
        if (parent.type.name !== "paragraph") {
          return false;
        }
        if (parent.textContent.length > 0) {
          return false;
        }
        const depth = $from.depth;
        if (depth < 1) {
          return false;
        }
        const container = $from.node(depth - 1);
        const index = $from.index(depth - 1);
        const before = index > 0 ? container.child(index - 1) : null;
        const after = index + 1 < container.childCount ? container.child(index + 1) : null;
        const beforeIsTable = before?.type.name === "table";
        const afterIsTable = after?.type.name === "table";
        if (beforeIsTable || afterIsTable) {
          return true;
        }
        return false;
      };
    }
    return {
      plugins: [
        new Plugin({
          props: {
            transformPasted: pastedSliceWithNewTableCells,
            handlePaste: (view, _event, slice) => pasteTableCells(view.state, slice, view.dispatch)
          }
        })
      ],
      keyboardShortcuts: {
        Backspace: chainCommands(deleteTableIfSelected(), preventTableMergeAtGap()),
        Delete: chainCommands(deleteTableIfSelected(), preventTableMergeAtGap())
      },
      commands: {
        insertTable: (rows, cols) => withCanonicalTableInsertion(insertTable(rows, cols)),
        addRowAbove: () => withCanonicalRowInsertion(addRowAbove, "above"),
        addRowBelow: () => withCanonicalRowInsertion(addRowBelow, "below"),
        deleteRow: () => withCanonicalRowDeletion(deleteRow),
        addColumnLeft: () => withCanonicalColumnInsertion(addColumnLeft, "left"),
        addColumnRight: () => withCanonicalColumnInsertion(addColumnRight, "right"),
        deleteColumn: () => withCanonicalColumnDeletion(deleteColumn),
        deleteTable: () => withCanonicalTableDeletion(deleteTable),
        selectTable: () => withCanonicalSelectionCommand(selectTable),
        selectRow: () => withCanonicalSelectionCommand(selectRow),
        selectColumn: () => withCanonicalSelectionCommand(selectColumn),
        mergeCells: () => withCanonicalCellMerge(preserveOmittedGridSlots(pmMergeCells)),
        splitCell: () => withCanonicalCellSplit(preserveOmittedGridSlots(preserveSourceCellIdentity(pmSplitCell))),
        setCellBorder: (side, spec, clearOthers) => withCanonicalTableAttributeCommand(setCellBorder(side, spec, clearOthers)),
        setTableBorders: (preset, borderSpec) => withCanonicalTableAttributeCommand(setTableBorders(preset, borderSpec)),
        setTableBorderPreset: (preset) => withCanonicalTableAttributeCommand(setTableBorderPreset(preset)),
        setCellVerticalAlign: (align) => withCanonicalTableAttributeCommand(setCellVerticalAlign(align)),
        setCellMargins: (margins) => withCanonicalTableAttributeCommand(setCellMargins(margins)),
        setCellTextDirection: (direction) => withCanonicalTableAttributeCommand(setCellTextDirection(direction)),
        toggleNoWrap: () => withCanonicalTableAttributeCommand(toggleNoWrap()),
        setRowHeight: (height, rule) => withCanonicalTableAttributeCommand(setRowHeight(height, rule)),
        toggleHeaderRow: () => withCanonicalTableAttributeCommand(toggleHeaderRow()),
        distributeColumns: () => withCanonicalTableAttributeCommand(distributeColumns()),
        autoFitContents: () => withCanonicalTableAttributeCommand(autoFitContents()),
        setTableProperties: (props) => withCanonicalTableAttributeCommand(setTableProperties(props)),
        applyTableStyle: (styleData) => withCanonicalTableAttributeCommand(applyTableStyle(styleData)),
        setCellFillColor: (color) => withCanonicalTableAttributeCommand(setCellFillColor(color)),
        setTableBorderColor: (color) => withCanonicalTableAttributeCommand(setTableBorderColor(color)),
        setTableBorderWidth: (size) => withCanonicalTableAttributeCommand(setTableBorderWidth(size)),
        removeTableBorders: () => withCanonicalTableAttributeCommand(setTableBorders("none")),
        setAllTableBorders: (borderSpec) => withCanonicalTableAttributeCommand(setTableBorders("all", borderSpec)),
        setOutsideTableBorders: (borderSpec) => withCanonicalTableAttributeCommand(setTableBorders("outside", borderSpec)),
        setInsideTableBorders: (borderSpec) => withCanonicalTableAttributeCommand(setTableBorders("inside", borderSpec))
      }
    };
  }
});
function createTableExtensions() {
  return [
    TableNodeExtension(),
    TableRowExtension(),
    TableCellExtension(),
    TableHeaderExtension(),
    TablePluginExtension()
  ];
}
export {
  TableCellExtension,
  TableHeaderExtension,
  TableNodeExtension,
  TablePluginExtension,
  TableRowExtension,
  addedRowTarget,
  createTableExtensions,
  getTableContext,
  goToNextCell,
  goToPrevCell,
  goToRowStart,
  isInTableCell as isInTable
};
