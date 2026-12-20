// src/layout-bridge/convert/tableConversion.ts
import { statesNoShading } from "../../docx/shadingParser.js";
import {
  getTableGridColumnCount,
  tableRowsShowingHiddenMergeStarts
} from "../../layout-engine/measure/tableCellGrid.js";
import { recordTextBoxAnchorBlockId } from "../../layout-engine/measure/textBoxAnchor.js";
import { setTextBoxGroupId } from "../../layout-engine/textBoxGroup.js";
import {
  DEFAULT_TEXTBOX_MARGINS,
  DEFAULT_TEXTBOX_WIDTH
} from "../../layout-engine/types.js";
import {
  expectParagraphAttrs,
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs,
  expectTextBoxAttrs
} from "../../prosemirror/attrs/index.js";
import {
  renderedCellMargins,
  rowExceptionCellMargins
} from "../../prosemirror/conversion/effectiveTableCellFormatting.js";
import { getResolvedVMergeRowBorders } from "../../prosemirror/conversion/vMergeRowBorders.js";
import { rowGridOmissions } from "../../prosemirror/rowGridOmissions.js";
import { textBoxHostParagraph } from "../../prosemirror/textBoxHostParagraph.js";
import { normalizeShapeTextAnchor } from "../../types/documentEnumValues.js";
import { resolveShadingFill } from "../../utils/formatToStyle.js";
import { convertAltChunkPlaceholder } from "./altChunkPlaceholder.js";
import { fixedTableColumnWidths } from "./fixedTableColumnWidths.js";
import {
  convertBorderSpecToLayout,
  convertCellBorderSpecToLayout
} from "./flowBorders.js";
import { nextBlockId, twipsToPixels } from "./flowConversionShared.js";
import { convertParagraphAttrs } from "./paragraphAttrs.js";
import { convertParagraph } from "./paragraphConversion.js";
import { groupParagraphFrames } from "./paragraphFrames.js";
import { resolveParagraphMarkFormatting } from "./paragraphMarkFormatting.js";
import { inlineEffectExtentPx, resolveLinearGradientFill } from "./textBoxFill.js";
function extractCellBorders(borders, theme) {
  if (!borders) {
    return;
  }
  const result = {};
  const sides = ["top", "bottom", "left", "right"];
  for (const side of sides) {
    const border = borders[side];
    const converted = border ? convertCellBorderSpecToLayout(border, theme) : undefined;
    if (!converted) {
      result[side] = { width: 0, style: "none" };
      continue;
    }
    result[side] = border?.size === 0 ? { ...converted, width: 0 } : converted;
  }
  const diagonalSides = [
    "topLeftToBottomRight",
    "topRightToBottomLeft"
  ];
  for (const side of diagonalSides) {
    const border = borders[side];
    const converted = border ? convertBorderSpecToLayout(border, theme) : undefined;
    if (converted) {
      result[side] = converted;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
function convertTableCell(node, startPos, options, { cellMargins, preserveSoleHiddenMark }) {
  const blocks = [];
  let offset = startPos + 1;
  const paragraphOptions = {
    ...options,
    paragraphContext: "tableCell"
  };
  const convertCellChild = (child, childStart) => {
    if (child.type.name === "paragraph") {
      blocks.push(convertParagraph(child, childStart, paragraphOptions));
    } else if (child.type.name === "table") {
      blocks.push(convertTable({ node: child, startPos: childStart, options }));
    } else if (child.type.name === "textBox") {
      blocks.push(convertTextBoxNode(child, childStart, options));
    } else if (child.type.name === "preservedBlock") {
      blocks.push(...convertAltChunkPlaceholder(child, childStart, options));
    } else if (child.type.name === "blockSdt" || child.type.name === "blockCustomXml") {
      let sdtChildStart = childStart + 1;
      child.forEach((sdtChild) => {
        convertCellChild(sdtChild, sdtChildStart);
        sdtChildStart += sdtChild.nodeSize;
      });
    }
  };
  node.forEach((child) => {
    convertCellChild(child, offset);
    offset += child.nodeSize;
  });
  const trailingBlock = blocks.at(-1);
  const precedingBlock = blocks.at(-2);
  if (precedingBlock?.kind === "table" && trailingBlock?.kind === "paragraph" && trailingBlock.runs.every((run) => run.kind === "text" && run.text.length === 0)) {
    trailingBlock.attrs = {
      ...trailingBlock.attrs,
      suppressEmptyParagraphHeight: true
    };
  }
  const attrs = expectTableCellAttrs(node);
  if (attrs.hideMark && (blocks.length > 1 || !preserveSoleHiddenMark) && trailingBlock?.kind === "paragraph" && trailingBlock.runs.every((run) => run.kind === "text" && run.text.length === 0)) {
    trailingBlock.attrs = {
      ...trailingBlock.attrs,
      suppressEmptyParagraphHeight: true
    };
  }
  const margins = renderedCellMargins({
    cell: attrs.margins,
    table: cellMargins
  });
  const padding = {
    top: twipsToPixels(margins.top),
    right: twipsToPixels(margins.right),
    bottom: twipsToPixels(margins.bottom),
    left: twipsToPixels(margins.left)
  };
  const cell = {
    id: nextBlockId(),
    blocks: groupParagraphFrames(blocks),
    colSpan: attrs.colspan,
    rowSpan: attrs.rowspan,
    padding
  };
  if (attrs.width) {
    cell.width = twipsToPixels(attrs.width);
  }
  if (attrs._authoredWidth !== undefined) {
    cell.preferredWidth = attrs._authoredWidth;
  }
  if (attrs.verticalAlign) {
    cell.verticalAlign = attrs.verticalAlign;
  }
  if (attrs.textDirection) {
    cell.textDirection = attrs.textDirection;
  }
  if (attrs.backgroundColor) {
    cell.background = `#${attrs.backgroundColor}`;
  }
  const cellBorders = extractCellBorders(attrs.borders, options.theme);
  const rawRowBorders = getResolvedVMergeRowBorders(node);
  if (rawRowBorders && rawRowBorders.length > 1) {
    const rowBorders = rawRowBorders.map((memberBorders) => extractCellBorders(memberBorders, options.theme));
    cell.rowBorders = rowBorders;
    const lastBottom = rowBorders.at(-1)?.bottom;
    if (cellBorders || lastBottom) {
      cell.borders = {
        ...cellBorders,
        ...lastBottom !== undefined ? { bottom: lastBottom } : {}
      };
    }
  } else if (cellBorders) {
    cell.borders = cellBorders;
  }
  if (attrs.noWrap) {
    cell.noWrap = true;
  }
  return cell;
}
var resolveTablePlacement = (placement) => {
  switch (placement) {
    case "start":
      return "left";
    case "end":
      return "right";
    case "left":
    case "center":
    case "right":
      return placement;
    default:
      return placement;
  }
};
function convertTableRow(node, startPos, options, context) {
  const cells = [];
  let offset = startPos + 1;
  node.forEach((child) => {
    if (child.type.name === "tableCell" || child.type.name === "tableHeader") {
      const attrs = expectTableCellAttrs(child);
      if (!attrs._omittedGridSlot) {
        cells.push(convertTableCell(child, offset, options, context));
      }
    }
    offset += child.nodeSize;
  });
  const attrs = expectTableRowAttrs(node);
  const row = {
    id: nextBlockId(),
    cells
  };
  const { gridBefore, gridAfter } = rowGridOmissions(node, attrs._originalFormatting?.gridAfter ?? 0);
  if (gridBefore > 0) {
    row.gridBefore = gridBefore;
  }
  if (gridAfter > 0) {
    row.gridAfter = gridAfter;
  }
  if (attrs.height) {
    row.height = twipsToPixels(attrs.height);
  }
  if (attrs.heightRule) {
    row.heightRule = attrs.heightRule;
  }
  if (attrs.isHeader) {
    row.isHeader = attrs.isHeader;
  }
  if (attrs._originalFormatting?.cantSplit) {
    row.cantSplit = true;
  }
  if (attrs.hidden) {
    row.hidden = attrs.hidden;
  }
  const effectiveJustification = attrs._originalFormatting?.justification ?? attrs._tablePropertyExceptions?.justification ?? attrs._resolvedJustification;
  if (effectiveJustification) {
    row.justification = resolveTablePlacement(effectiveJustification);
  }
  return row;
}
function applyRowGapFills({
  rows,
  tableShading,
  rowExceptionShadings,
  theme
}) {
  const tableFill = resolveShadingFill(tableShading, theme);
  for (const [index, row] of rows.entries()) {
    const exception = rowExceptionShadings[index];
    const fill = exception === undefined || statesNoShading(exception) ? tableFill : resolveShadingFill(exception, theme);
    if (fill) {
      row.gapFill = fill;
    }
  }
}
function convertTable({
  node,
  startPos,
  options,
  opensStory = false
}) {
  const rows = [];
  let offset = startPos + 1;
  const attrs = expectTableAttrs(node);
  const rightToLeft = (attrs._resolvedBidi ?? attrs._originalFormatting?.bidi) === true;
  const rowContext = {
    ...attrs.cellMargins === undefined ? {} : { cellMargins: attrs.cellMargins }
  };
  const firstRowContext = opensStory ? { ...rowContext, preserveSoleHiddenMark: true } : rowContext;
  const rowExceptionShadings = [];
  node.forEach((child) => {
    if (child.type.name === "tableRow") {
      rowExceptionShadings.push(expectTableRowAttrs(child)._tablePropertyExceptions?.shading);
      const tableContext = rows.length === 0 ? firstRowContext : rowContext;
      const exceptionMargins = expectTableRowAttrs(child)._tablePropertyExceptions?.cellMargins;
      const cellMargins = exceptionMargins === undefined ? undefined : rowExceptionCellMargins(attrs.cellMargins, exceptionMargins);
      const context = cellMargins === undefined ? tableContext : { ...tableContext, cellMargins };
      rows.push(convertTableRow(child, offset, options, context));
    }
    offset += child.nodeSize;
  });
  const columnWidthsTwips = attrs.columnWidths;
  const hasTableWidth = (attrs.widthType === "dxa" || attrs.widthType === "pct") && (attrs.width ?? 0) > 0;
  const effectiveColumns = columnWidthsTwips && attrs._originalFormatting?.layout === "fixed" && !hasTableWidth ? fixedTableColumnWidths(node, columnWidthsTwips) : columnWidthsTwips;
  let columnWidths = effectiveColumns?.map(twipsToPixels);
  const width = attrs.width;
  const widthType = attrs.widthType;
  if (!columnWidths && rows.length > 0) {
    const firstRow = rows[0];
    const cellWidths = firstRow.cells.map((cell) => cell.width);
    if (cellWidths.every((w) => w !== undefined && w > 0)) {
      columnWidths = cellWidths;
    }
  }
  const authoredJustification = attrs.justification ?? attrs._resolvedJustification;
  const justification = authoredJustification === undefined ? undefined : resolveTablePlacement(authoredJustification);
  const originalFormatting = attrs._originalFormatting;
  const resolvedIndent = attrs._resolvedIndent;
  const effectiveIndent = resolvedIndent ?? originalFormatting?.indent;
  const indentPx = effectiveIndent?.value !== undefined && effectiveIndent?.type === "dxa" ? twipsToPixels(effectiveIndent.value) : undefined;
  const dropsAuthoredIndent = effectiveIndent?.value !== undefined && indentPx === undefined;
  const floating = attrs.floating;
  let floatingPx;
  if (floating) {
    const fp = {};
    if (floating.horzAnchor) {
      fp.horzAnchor = floating.horzAnchor;
    }
    if (floating.vertAnchor) {
      fp.vertAnchor = floating.vertAnchor;
    }
    if (floating.tblpX !== undefined) {
      fp.tblpX = twipsToPixels(floating.tblpX);
    }
    if (floating.tblpXSpec) {
      fp.tblpXSpec = floating.tblpXSpec;
    }
    if (floating.tblpY !== undefined) {
      fp.tblpY = twipsToPixels(floating.tblpY);
    }
    if (floating.tblpYSpec) {
      fp.tblpYSpec = floating.tblpYSpec;
    }
    if (floating.topFromText !== undefined) {
      fp.topFromText = twipsToPixels(floating.topFromText);
    }
    if (floating.bottomFromText !== undefined) {
      fp.bottomFromText = twipsToPixels(floating.bottomFromText);
    }
    if (floating.leftFromText !== undefined) {
      fp.leftFromText = twipsToPixels(floating.leftFromText);
    }
    if (floating.rightFromText !== undefined) {
      fp.rightFromText = twipsToPixels(floating.rightFromText);
    }
    floatingPx = fp;
  }
  const tableBlock = {
    kind: "table",
    id: nextBlockId(),
    rows,
    pmStart: startPos,
    pmEnd: startPos + node.nodeSize
  };
  if (columnWidths) {
    tableBlock.columnWidths = columnWidths;
  }
  if (width !== undefined) {
    tableBlock.width = width;
  }
  if (widthType !== undefined) {
    tableBlock.widthType = widthType;
  }
  if (originalFormatting?.layout !== undefined) {
    tableBlock.layout = originalFormatting.layout;
  }
  if (justification) {
    tableBlock.justification = justification;
  }
  if (indentPx !== undefined) {
    tableBlock.indent = indentPx;
  }
  const cellSpacing = originalFormatting?.cellSpacing;
  if (cellSpacing?.type === "dxa" && cellSpacing.value > 0) {
    tableBlock.cellSpacing = twipsToPixels(cellSpacing.value);
    applyRowGapFills({
      rows,
      tableShading: originalFormatting?.shading,
      rowExceptionShadings,
      theme: options.theme
    });
  }
  if (options.tableIndentCompatibility && !dropsAuthoredIndent) {
    tableBlock.indentCompatibility = options.tableIndentCompatibility;
  }
  if (options.tableSideBorderAlignment === "gridCenter" && (widthType === undefined || widthType === "dxa" || widthType === "auto") && !tableBlock.cellSpacing) {
    tableBlock.sideBorderAlignment = "gridCenter";
  }
  if (floatingPx) {
    tableBlock.floating = floatingPx;
  }
  if (rightToLeft) {
    tableBlock.bidi = true;
  }
  tableBlock.rows = tableRowsShowingHiddenMergeStarts(tableBlock.rows, getTableGridColumnCount(tableBlock));
  return tableBlock;
}
function convertTextBoxNode(node, startPos, opts) {
  const attrs = expectTextBoxAttrs(node);
  const contentBlocks = [];
  const convertBoxChildren = (container, containerStart) => {
    container.forEach((child, offset) => {
      const childPos = containerStart + offset;
      switch (child.type.name) {
        case "paragraph":
          contentBlocks.push(convertParagraph(child, childPos, opts));
          break;
        case "table":
          contentBlocks.push(convertTable({ node: child, startPos: childPos, options: opts }));
          break;
        case "preservedBlock":
          contentBlocks.push(...convertAltChunkPlaceholder(child, childPos, opts));
          break;
        case "blockSdt":
        case "blockCustomXml":
          convertBoxChildren(child, childPos + 1);
          break;
        default:
          break;
      }
    });
  };
  convertBoxChildren(node, startPos + 1);
  const textBox = {
    kind: "textBox",
    id: nextBlockId(),
    width: attrs.width ?? DEFAULT_TEXTBOX_WIDTH,
    margins: {
      top: attrs.marginTop ?? DEFAULT_TEXTBOX_MARGINS.top,
      bottom: attrs.marginBottom ?? DEFAULT_TEXTBOX_MARGINS.bottom,
      left: attrs.marginLeft ?? DEFAULT_TEXTBOX_MARGINS.left,
      right: attrs.marginRight ?? DEFAULT_TEXTBOX_MARGINS.right
    },
    content: contentBlocks,
    pmStart: startPos,
    pmEnd: startPos + node.nodeSize
  };
  const verticalAlign = normalizeShapeTextAnchor(attrs.verticalAlign);
  if (verticalAlign !== undefined) {
    textBox.verticalAlign = verticalAlign;
  }
  if (attrs.height !== undefined) {
    textBox.height = attrs.height;
  }
  if (attrs.autoFit !== undefined) {
    textBox.autoFit = attrs.autoFit;
  }
  if (attrs.textWrap !== undefined) {
    textBox.textWrap = attrs.textWrap;
  }
  if (attrs.fillColor !== undefined) {
    textBox.fillColor = attrs.fillColor;
  } else {
    const fillGradient = resolveLinearGradientFill(attrs.gradientFill, opts.theme);
    if (fillGradient !== undefined) {
      textBox.fillGradient = fillGradient;
    }
  }
  if (attrs.outlineWidth !== undefined) {
    textBox.outlineWidth = attrs.outlineWidth;
  }
  if (attrs.outlineColor !== undefined) {
    textBox.outlineColor = attrs.outlineColor;
  }
  if (attrs.outlineStyle !== undefined) {
    textBox.outlineStyle = attrs.outlineStyle;
  }
  if (attrs.transform !== undefined) {
    textBox.transform = attrs.transform;
  }
  if (attrs.displayMode !== undefined) {
    textBox.displayMode = attrs.displayMode;
  }
  if (attrs.cssFloat !== undefined) {
    textBox.cssFloat = attrs.cssFloat;
  }
  if (attrs.wrapType !== undefined) {
    textBox.wrapType = attrs.wrapType;
  }
  if (attrs.wrapText !== undefined) {
    textBox.wrapText = attrs.wrapText;
  }
  if (attrs.distTop !== undefined) {
    textBox.distTop = attrs.distTop;
  }
  if (attrs.distBottom !== undefined) {
    textBox.distBottom = attrs.distBottom;
  }
  if (attrs.distLeft !== undefined) {
    textBox.distLeft = attrs.distLeft;
  }
  if (attrs.distRight !== undefined) {
    textBox.distRight = attrs.distRight;
  }
  if (attrs.position !== undefined) {
    textBox.position = attrs.position;
  }
  const effectExtent = inlineEffectExtentPx(attrs.wrapType, attrs.wrapEffectExtentSlots?.drawing);
  if (effectExtent !== undefined) {
    textBox.effectExtent = effectExtent;
  }
  const host = textBoxHostParagraph(node);
  if (host && attrs.position === undefined && (attrs.wrapType ?? "inline") === "inline") {
    const hostAttrs = expectParagraphAttrs(host);
    textBox.hostParagraph = convertParagraphAttrs(hostAttrs, {
      theme: opts.theme,
      fontAlternates: opts.fontAlternates,
      listCounterStreams: opts.listCounterStreams,
      defaultTabStopTwips: opts.defaultTabStopTwips,
      doNotUseHTMLParagraphAutoSpacing: opts.doNotUseHTMLParagraphAutoSpacing === true,
      paragraphMarkFormatting: () => resolveParagraphMarkFormatting(hostAttrs, opts.styleResolver)
    });
  }
  if (attrs._docxGroupId !== undefined) {
    setTextBoxGroupId(textBox, attrs._docxGroupId);
  }
  const anchorBlockId = attrs._docxAnchorId ? opts.textBoxAnchorBlockIds.get(attrs._docxAnchorId) : undefined;
  if (anchorBlockId !== undefined) {
    recordTextBoxAnchorBlockId(textBox, anchorBlockId);
  }
  return textBox;
}
export {
  convertTable,
  convertTextBoxNode
};
