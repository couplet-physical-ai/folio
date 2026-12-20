// src/layout-engine/types.ts
import { readTableWidthKind } from "../types/tableWidthKind.js";
import { isFloatingWrapType, isWrapNone } from "../types/wrap.js";
import { MAX_PAGE_DIMENSION_TWIPS, twipsToPixels } from "../utils/units.js";
var isListNumPr = (value) => value !== undefined && value !== null;
var DEFAULT_TABLE_CELL_PADDING = {
  top: 0,
  right: 7,
  bottom: 0,
  left: 7
};
var MAX_TABLE_CELL_MARGIN_PX = twipsToPixels(MAX_PAGE_DIMENSION_TWIPS);
var cellMarginOrDefault = (value, fallback) => value !== undefined && Math.abs(value) <= MAX_TABLE_CELL_MARGIN_PX ? value : fallback;
var resolveTableCellPadding = (cell) => ({
  top: cellMarginOrDefault(cell?.padding?.top, DEFAULT_TABLE_CELL_PADDING.top),
  right: cellMarginOrDefault(cell?.padding?.right, DEFAULT_TABLE_CELL_PADDING.right),
  bottom: cellMarginOrDefault(cell?.padding?.bottom, DEFAULT_TABLE_CELL_PADDING.bottom),
  left: cellMarginOrDefault(cell?.padding?.left, DEFAULT_TABLE_CELL_PADDING.left)
});
var DEFAULT_TEXTBOX_MARGINS = { top: 4, bottom: 4, left: 7, right: 7 };
var DEFAULT_TEXTBOX_WIDTH = 200;
var FOOTNOTE_SEPARATOR_HEIGHT = 12;
var FOOTNOTE_ENTRY_MARGIN_BOTTOM = 0;
var NOTE_SEPARATOR_RULE_THICKNESS = 0.5;
var NOTE_SEPARATOR_WIDTH_FRACTION = 0.33;
var DEFAULT_FOOTNOTE_SEPARATOR_BAND = {
  height: FOOTNOTE_SEPARATOR_HEIGHT,
  ruleTop: (FOOTNOTE_SEPARATOR_HEIGHT - NOTE_SEPARATOR_RULE_THICKNESS) / 2
};
var footnoteSeparatorBandOf = (page) => page.footnoteSeparator ?? DEFAULT_FOOTNOTE_SEPARATOR_BAND;
var FOOTNOTE_FALLBACK_LINE_HEIGHT = 13;
var isFloatingImageRun = (run) => {
  const wrapType = run.wrapType;
  if (wrapType === "topAndBottom" && run.position !== undefined) {
    return true;
  }
  if (wrapType === "square" || wrapType === "tight" || wrapType === "through" || wrapType === "behind" || wrapType === "inFront") {
    return true;
  }
  return run.displayMode === "float";
};
var isTextWrappingFloatingImageRun = (run) => {
  const wrapType = run.wrapType;
  if (wrapType === "behind" || wrapType === "inFront" || wrapType === "topAndBottom") {
    return false;
  }
  if (wrapType === "square" || wrapType === "tight" || wrapType === "through") {
    return true;
  }
  return run.displayMode === "float" && run.cssFloat !== "none";
};
function isFloatingTextBoxBlock(block) {
  return block.displayMode === "float" || isFloatingWrapType(block.wrapType);
}
function floatingTextBoxWrapsText(block) {
  return isFloatingTextBoxBlock(block) && !isWrapNone(block.wrapType) && block.wrapType !== "topAndBottom";
}
function floatingTextBoxReservesBand(block) {
  return isFloatingTextBoxBlock(block) && block.wrapType === "topAndBottom";
}
function tableColumnsArePinned(table) {
  if (table.layout === "fixed") {
    return true;
  }
  const kind = readTableWidthKind(table.widthType);
  return kind === "twips" || kind === "percentage";
}
var TWIPS_PER_INCH = 1440;
var PIXELS_PER_INCH = 96;
var PERCENT_DENOMINATOR = 5000;
function resolveTableWidthPx(width, widthType, containerWidth) {
  if (width === undefined || width <= 0)
    return;
  const kind = readTableWidthKind(widthType);
  if (kind === "percentage") {
    return width / PERCENT_DENOMINATOR * containerWidth;
  }
  return kind === "twips" ? width / TWIPS_PER_INCH * PIXELS_PER_INCH : undefined;
}
var tableRowOwnsNestedGrid = (row) => {
  const cell = row.cells.length === 1 ? row.cells.at(0) : undefined;
  if (!cell?.blocks.some((block) => block.kind === "table")) {
    return false;
  }
  return cell.blocks.every((block) => block.kind === "table" || block.kind === "paragraph" && block.runs.length === 0);
};
var getTableRowLeadingWidth = (row, columnWidths) => {
  if (tableRowOwnsNestedGrid(row)) {
    return 0;
  }
  return columnWidths.slice(0, row.gridBefore ?? 0).reduce((sum, columnWidth) => sum + columnWidth, 0);
};
function shiftFlowBlockPmAnchors(block, delta) {
  switch (block.kind) {
    case "paragraph":
      return shiftParagraphPmAnchors(block, delta);
    case "table":
      return shiftTablePmAnchors(block, delta);
    case "image":
    case "pageBreak":
    case "columnBreak":
      return { ...block, ...shiftedRange(block, delta) };
    case "textBox":
      return {
        ...block,
        ...shiftedRange(block, delta),
        content: block.content.map((contentBlock) => contentBlock.kind === "table" ? shiftTablePmAnchors(contentBlock, delta) : shiftParagraphPmAnchors(contentBlock, delta))
      };
    case "sectionBreak":
      return block;
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
}
var shiftedRange = (anchored, delta) => ({
  ...anchored.pmStart === undefined ? {} : { pmStart: anchored.pmStart + delta },
  ...anchored.pmEnd === undefined ? {} : { pmEnd: anchored.pmEnd + delta }
});
var shiftedSdtGroups = (groups, delta) => groups === undefined ? {} : {
  sdtGroups: groups.map((group) => ({
    ...group,
    pmPos: group.pmPos + delta
  }))
};
function shiftTablePmAnchors(block, delta) {
  return {
    ...block,
    ...shiftedRange(block, delta),
    ...shiftedSdtGroups(block.sdtGroups, delta),
    rows: block.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        blocks: cell.blocks.map((cellBlock) => shiftFlowBlockPmAnchors(cellBlock, delta))
      }))
    }))
  };
}
function shiftParagraphPmAnchors(block, delta) {
  return {
    ...block,
    ...shiftedRange(block, delta),
    ...shiftedSdtGroups(block.sdtGroups, delta),
    ...block.fixedPosition === undefined ? {} : { fixedPosition: block.fixedPosition + delta },
    runs: block.runs.map((run) => ({ ...run, ...shiftedRange(run, delta) }))
  };
}
function stripFlowBlockPmAnchors(block) {
  switch (block.kind) {
    case "paragraph":
      return stripParagraphPmAnchors(block);
    case "table":
      return stripTablePmAnchors(block);
    case "image": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...image } = block;
      return image;
    }
    case "textBox": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...textBox } = block;
      return {
        ...textBox,
        content: textBox.content.map((contentBlock) => contentBlock.kind === "table" ? stripTablePmAnchors(contentBlock) : stripParagraphPmAnchors(contentBlock))
      };
    }
    case "pageBreak":
    case "columnBreak": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...breakBlock } = block;
      return breakBlock;
    }
    case "sectionBreak":
      return block;
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
}
function stripTablePmAnchors(block) {
  const { pmStart: _pmStart, pmEnd: _pmEnd, ...table } = block;
  return {
    ...table,
    rows: table.rows.map(stripTableRowPmAnchors)
  };
}
function stripTableRowPmAnchors(row) {
  return {
    ...row,
    cells: row.cells.map(stripTableCellPmAnchors)
  };
}
function stripTableCellPmAnchors(cell) {
  return {
    ...cell,
    blocks: cell.blocks.map(stripFlowBlockPmAnchors)
  };
}
function stripParagraphPmAnchors(block) {
  const { pmStart: _pmStart, pmEnd: _pmEnd, ...paragraph } = block;
  return {
    ...paragraph,
    runs: paragraph.runs.map(stripRunPmAnchors)
  };
}
function stripRunPmAnchors(run) {
  switch (run.kind) {
    case "text": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...textRun } = run;
      return textRun;
    }
    case "tab": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...tabRun } = run;
      return tabRun;
    }
    case "image": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...imageRun } = run;
      return imageRun;
    }
    case "lineBreak": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...lineBreakRun } = run;
      return lineBreakRun;
    }
    case "field": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...fieldRun } = run;
      return fieldRun;
    }
    case "math": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...mathRun } = run;
      return mathRun;
    }
    case "renderedPageBreak": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...breakRun } = run;
      return breakRun;
    }
    default: {
      const exhaustive = run;
      return exhaustive;
    }
  }
}
export {
  DEFAULT_FOOTNOTE_SEPARATOR_BAND,
  DEFAULT_TEXTBOX_MARGINS,
  DEFAULT_TEXTBOX_WIDTH,
  FOOTNOTE_ENTRY_MARGIN_BOTTOM,
  FOOTNOTE_FALLBACK_LINE_HEIGHT,
  FOOTNOTE_SEPARATOR_HEIGHT,
  NOTE_SEPARATOR_RULE_THICKNESS,
  NOTE_SEPARATOR_WIDTH_FRACTION,
  floatingTextBoxReservesBand,
  floatingTextBoxWrapsText,
  footnoteSeparatorBandOf,
  getTableRowLeadingWidth,
  isFloatingImageRun,
  isFloatingTextBoxBlock,
  isListNumPr,
  isTextWrappingFloatingImageRun,
  resolveTableCellPadding,
  resolveTableWidthPx,
  shiftFlowBlockPmAnchors,
  shiftParagraphPmAnchors,
  stripFlowBlockPmAnchors,
  tableColumnsArePinned
};
