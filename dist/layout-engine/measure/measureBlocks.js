// src/layout-engine/measure/measureBlocks.ts
import { panic } from "better-result";
import { readTableWidthKind } from "../../types/tableWidthKind.js";
import { minOf } from "../../utils/extremes.js";
import { twipsToPixels } from "../../utils/units.js";
import { hasPageBreakBefore } from "../keep-together.js";
import {
  recordMeasureBlockError,
  recordMeasureOutcome
} from "../layoutInstrumentation.js";
import { getParagraphFrame, isParagraphFrameTextBox } from "../paragraphFrame.js";
import {
  getParagraphSpacingBefore,
  isAtFollowingColumnStart,
  resolveFloatingTableAnchorContextualSpacing,
  resolveTableSpacing
} from "../paragraphSpacing.js";
import { sectionStartAdvanceOf } from "../section-breaks.js";
import {
  bandFragmentX,
  bandTopContentY,
  isPageFrameRelativeAnchor
} from "../textBoxFlow.js";
import { getTextBoxGroupId } from "../textBoxGroup.js";
import {
  DEFAULT_TEXTBOX_MARGINS,
  floatingTextBoxReservesBand,
  floatingTextBoxWrapsText,
  resolveTableCellPadding,
  resolveTableWidthPx
} from "../types.js";
import { getCachedParagraphMeasure, setCachedParagraphMeasure } from "./cache.js";
import {
  isTextAnchoredTable,
  resolveFloatingTablePageX,
  resolveFloatingTableWrapMargins,
  resolveFloatingTableY
} from "./floatingTablePosition.js";
import { getFloatingAvailableWidth } from "./floatingZones.js";
import { getHyphenationDictionaryMisses } from "./hyphenationDictionaries.js";
import { getListMarkerInlineWidth } from "./listMarkerWidth.js";
import {
  findClearLineY,
  measureParagraph,
  MIN_WRAP_SEGMENT_WIDTH
} from "./measureParagraph.js";
import {
  isPageAnchoredTable,
  recordAssumedTableAnchorPageY
} from "./pageAnchoredTable.js";
import { getParagraphLineGeometry } from "./paragraphMeasureShared.js";
import {
  buildTableCellFloatingZones,
  getTableCellFloatingImages
} from "./tableCellFloating.js";
import {
  createTableCellFlowState,
  finishTableCellFlow,
  NO_TABLE_CELL_GAPS,
  placeTableCellBlock
} from "./tableCellFlow.js";
import {
  buildTableCellGrid,
  getExactTableRowBottomMargins,
  getFirstAvailableColumn,
  getTableCellBorderInsets,
  getTableCellSpacingInsetsX,
  getTableCellSpacingInsetsY,
  getTableGridColumnCount,
  tableRowsAboveInFlow
} from "./tableCellGrid.js";
import { resolveTableInlineAvailableWidth } from "./tableInlinePlacement.js";
import { recordTableMeasure, takenTableMeasure } from "./tableMeasureMemo.js";
import {
  expandAutoFitColumns,
  tableCellKeepsNoWrap
} from "./tableNoWrapWidths.js";
import { exactTableRowHeight, tableRowBaseHeight } from "./tableRowHeight.js";
import { readTextBoxAnchorBlockId } from "./textBoxAnchor.js";
import {
  markTextBoxClearancePageStart,
  recordTextBoxClearance
} from "./textBoxClearancePages.js";
import { layoutTextBoxContent } from "./textBoxParagraphLayout.js";
var NO_WRAP_MEASURE_WIDTH = 1e6;
function isSideWrappingImageRun(run) {
  const wrapType = run.wrapType;
  const displayMode = run.displayMode;
  if (wrapType === "behind" || wrapType === "inFront") {
    return false;
  }
  if (wrapType && ["square", "tight", "through"].includes(wrapType)) {
    return true;
  }
  if (displayMode === "float") {
    return true;
  }
  return false;
}
function emuToPixels(emu) {
  if (emu === undefined) {
    return 0;
  }
  return Math.round(emu * 96 / 914400);
}
function wrapTableCellParagraphsAroundFloats(cell, cellMeasure, contentWidth, fieldValues) {
  const zones = buildTableCellFloatingZones(getTableCellFloatingImages(cell, { ...cellMeasure, gaps: NO_TABLE_CELL_GAPS }, contentWidth), contentWidth);
  if (zones.length === 0) {
    return;
  }
  const flowState = createTableCellFlowState({
    blocks: cell.blocks,
    gaps: NO_TABLE_CELL_GAPS
  });
  for (let blockIdx = 0;blockIdx < cell.blocks.length; blockIdx++) {
    const block = cell.blocks[blockIdx];
    let blockMeasure = cellMeasure.blocks[blockIdx];
    if (!block || !blockMeasure) {
      continue;
    }
    if (block.kind === "paragraph") {
      const preview = placeTableCellBlock({ ...flowState }, block, blockMeasure);
      blockMeasure = measureBlock(block, contentWidth, fieldValues, zones, preview.contentTop);
      cellMeasure.blocks[blockIdx] = blockMeasure;
    }
    placeTableCellBlock(flowState, block, blockMeasure);
  }
}
var measureTableCellContentWidth = ({
  cell,
  currentContentWidth,
  fieldValues,
  mode
}) => {
  let contentWidth = 0;
  for (const block of cell.blocks) {
    if (mode === "minimum-content" && block.kind !== "paragraph" && (block.kind !== "table" || block.layout !== "fixed")) {
      continue;
    }
    const measure = mode === "minimum-content" && block.kind === "paragraph" ? measureParagraph(block, 1, { widthMode: mode, fieldValues }) : measureBlock(block, block.kind === "paragraph" ? NO_WRAP_MEASURE_WIDTH : currentContentWidth, fieldValues);
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const indent = block.attrs?.indent;
      const markerWidth = getListMarkerInlineWidth(block);
      for (const [index, line] of measure.lines.entries()) {
        const firstLineOffset = index === 0 ? (indent?.firstLine ?? 0) - (indent?.hanging ?? 0) + markerWidth : 0;
        const start = (indent?.left ?? 0) + firstLineOffset;
        const end = start + line.width + (indent?.right ?? 0);
        contentWidth = Math.max(contentWidth, Math.max(0, end) - Math.min(0, start));
      }
    } else if (measure.kind === "table") {
      contentWidth = Math.max(contentWidth, measure.totalWidth);
    } else if (measure.kind === "image" || measure.kind === "textBox") {
      contentWidth = Math.max(contentWidth, measure.width);
    }
  }
  return contentWidth;
};
var FIXED_TABLE_WIDTH_TOLERANCE_PX = twipsToPixels(1) + 1e-9;
var resolveFixedTableColumnWidths = ({
  table,
  columnWidths,
  explicitWidthPx
}) => {
  const row = table.rows.at(0);
  if (table.layout !== "fixed" || !row || row.hidden || row.gridBefore || row.gridAfter) {
    return;
  }
  const widths = [];
  let total = 0;
  for (const cell of row.cells) {
    const preferred = cell.preferredWidth;
    if (!preferred || readTableWidthKind(preferred.type) !== "twips") {
      return;
    }
    const width = resolveTableWidthPx(preferred.value, preferred.type, 0);
    if (width === undefined || !Number.isFinite(width))
      return;
    const span = cell.colSpan ?? 1;
    const end = widths.length + span;
    if (!Number.isInteger(span) || span < 1 || end > columnWidths.length) {
      return;
    }
    if (span === 1) {
      widths.push(width);
    } else {
      const group = columnWidths.slice(widths.length, end);
      if (group.some((w) => !Number.isFinite(w) || w <= 0))
        return;
      const groupWidth = group.reduce((sum, w) => sum + w, 0);
      for (const w of group)
        widths.push(w / groupWidth * width);
    }
    total += width;
  }
  if (widths.length !== columnWidths.length || Math.abs(total - explicitWidthPx) > FIXED_TABLE_WIDTH_TOLERANCE_PX) {
    return;
  }
  return total === explicitWidthPx ? widths : widths.map((w) => w * (explicitWidthPx / total));
};
function measureTableBlock(tableBlock, contentWidth, fieldValues) {
  let columnWidths = tableBlock.columnWidths ?? [];
  const explicitWidthPx = resolveTableWidthPx(tableBlock.width, tableBlock.widthType, contentWidth);
  const availableWidth = tableBlock.layout === "fixed" ? contentWidth : resolveTableInlineAvailableWidth(tableBlock, contentWidth);
  if (columnWidths.length === 0 && tableBlock.rows.length > 0) {
    const colCount = getTableGridColumnCount(tableBlock);
    const totalWidth = explicitWidthPx ?? availableWidth;
    const equalWidth = totalWidth / Math.max(1, colCount);
    columnWidths = Array.from({ length: colCount }, () => equalWidth);
  } else if (columnWidths.length > 0 && explicitWidthPx) {
    const totalWidth = columnWidths.reduce((sum, w) => sum + w, 0);
    const preserveExpandedGrid = tableBlock.layout !== "fixed" && (tableBlock.widthType === undefined || tableBlock.widthType === "dxa") && totalWidth - explicitWidthPx > 1;
    if (!preserveExpandedGrid && totalWidth > 0 && Math.abs(totalWidth - explicitWidthPx) > 1) {
      const scale = explicitWidthPx / totalWidth;
      columnWidths = resolveFixedTableColumnWidths({
        table: tableBlock,
        columnWidths,
        explicitWidthPx
      }) ?? columnWidths.map((w) => w * scale);
    }
  }
  const cellGrid = buildTableCellGrid(tableBlock.rows, columnWidths.length);
  const rowsAboveInFlow = tableRowsAboveInFlow(tableBlock.rows);
  const rowAboveInFlow = (rowIndex) => rowsAboveInFlow[rowIndex] ?? panic(`table row ${String(rowIndex)} is outside its table`);
  const fit = expandAutoFitColumns({
    availableWidth,
    table: tableBlock,
    grid: cellGrid,
    columnWidths,
    measureContentWidth: (options) => measureTableCellContentWidth({ ...options, fieldValues })
  });
  columnWidths = fit.widths;
  const spacingRows = resolveTableSpacing(tableBlock, { grid: cellGrid }).rows;
  const cellSpacing = tableBlock.cellSpacing;
  const bordersSeparated = (cellSpacing ?? 0) > 0;
  const rowCount = tableBlock.rows.length;
  const rows = tableBlock.rows.map((row, rowIdx) => {
    let columnIndex = getFirstAvailableColumn(cellGrid, rowIdx, row.gridBefore ?? 0);
    return {
      cells: row.cells.map((cell, cellIdx) => {
        const colSpan = cell.colSpan ?? 1;
        let cellWidth = 0;
        for (let c = 0;c < colSpan && columnIndex + c < columnWidths.length; c++) {
          cellWidth += columnWidths[columnIndex + c] ?? 0;
        }
        if (cellWidth === 0) {
          cellWidth = cell.width ?? 100;
        }
        const spacingInsets = getTableCellSpacingInsetsX(cellSpacing, columnIndex, colSpan, columnWidths.length);
        cellWidth = Math.max(0, cellWidth - spacingInsets.start - spacingInsets.end);
        columnIndex = getFirstAvailableColumn(cellGrid, rowIdx, columnIndex + colSpan);
        const { left: padLeft, right: padRight } = resolveTableCellPadding(cell);
        const cellContentWidth = Math.max(1, cellWidth - padLeft - padRight);
        const keepSingleLine = tableCellKeepsNoWrap(tableBlock, cell);
        const spacingBlocks = spacingRows[rowIdx]?.cells[cellIdx]?.blocks;
        const cellMeasure = {
          blocks: cell.blocks.map((cellBlock, blockIdx) => {
            const block = cellBlock.kind === "table" ? spacingBlocks?.[blockIdx] ?? cellBlock : cellBlock;
            if (fit.mode === "intrinsic" && !keepSingleLine && block.kind === "paragraph") {
              return measureParagraph(block, cellContentWidth, {
                widthMode: "intrinsic-cell",
                fieldValues
              });
            }
            return measureBlock(block, keepSingleLine && block.kind === "paragraph" ? NO_WRAP_MEASURE_WIDTH : cellContentWidth, fieldValues);
          }),
          width: cellWidth,
          height: 0
        };
        if (!keepSingleLine) {
          wrapTableCellParagraphsAroundFloats(spacingRows[rowIdx]?.cells[cellIdx] ?? cell, cellMeasure, cellContentWidth, fieldValues);
        }
        if (cell.colSpan !== undefined) {
          cellMeasure.colSpan = cell.colSpan;
        }
        if (cell.rowSpan !== undefined) {
          cellMeasure.rowSpan = cell.rowSpan;
        }
        return cellMeasure;
      }),
      height: 0
    };
  });
  const cellSpan = (span) => Math.trunc(span ?? 1);
  const exactRowBottomMargins = getExactTableRowBottomMargins(tableBlock.rows);
  for (let rowIdx = 0;rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    const sourceRow = tableBlock.rows[rowIdx];
    if (sourceRow?.hidden) {
      row.height = 0;
      row.cells = sourceRow.cells.map(() => ({
        blocks: [],
        width: 0,
        height: 0
      }));
      continue;
    }
    const sourceRowCells = spacingRows[rowIdx]?.cells;
    for (let cellIdx = 0;cellIdx < row.cells.length; cellIdx++) {
      const cell = row.cells[cellIdx];
      const sourceCell = sourceRowCells?.[cellIdx];
      const flowState = createTableCellFlowState({
        blocks: sourceCell?.blocks,
        gaps: NO_TABLE_CELL_GAPS
      });
      for (let blockIdx = 0;blockIdx < cell.blocks.length; blockIdx++) {
        const sourceBlock = sourceCell?.blocks[blockIdx];
        const blockMeasure = cell.blocks[blockIdx];
        if (!sourceBlock || !blockMeasure) {
          continue;
        }
        placeTableCellBlock(flowState, sourceBlock, blockMeasure);
      }
      const { top: padTop, bottom: padBottom } = resolveTableCellPadding(sourceCell);
      cell.height = finishTableCellFlow(flowState) + padTop + padBottom;
    }
    const spacing = getTableCellSpacingInsetsY(cellSpacing, rowIdx, 1, rowCount);
    const spacingHeight = spacing.top + spacing.bottom;
    const fixedHeight = exactTableRowHeight(sourceRow);
    if (fixedHeight !== undefined) {
      const exactBoxHeight = bordersSeparated ? Math.max(0, fixedHeight - (cellSpacing ?? 0)) : fixedHeight;
      row.height = exactBoxHeight + (exactRowBottomMargins[rowIdx] ?? 0) + spacingHeight;
      continue;
    }
    const base = tableRowBaseHeight({
      row: sourceRow,
      cells: row.cells,
      sourceCells: sourceRow?.cells ?? [],
      insets: (cell) => getTableCellBorderInsets({
        grid: cellGrid,
        cell,
        rowAbove: rowAboveInFlow(rowIdx),
        bordersSeparated
      })
    });
    row.height = base.height + spacingHeight;
    if (base.source === "minimum") {
      row.heightSource = "minimum";
    }
  }
  let constraintsByTargetRow;
  let lastExpandableRow;
  for (let rowIdx = 0;rowIdx < rows.length; rowIdx++) {
    const sourceRow = tableBlock.rows[rowIdx];
    const measuredRow = rows[rowIdx];
    if (!sourceRow || !measuredRow || sourceRow.hidden) {
      continue;
    }
    for (let cellIdx = 0;cellIdx < sourceRow.cells.length; cellIdx++) {
      const sourceCell = sourceRow.cells[cellIdx];
      const measuredCell = measuredRow.cells[cellIdx];
      const rowSpan = cellSpan(sourceCell?.rowSpan);
      if (!sourceCell || !measuredCell || !(rowSpan > 1)) {
        continue;
      }
      if (!lastExpandableRow) {
        let lastExpandable = -1;
        lastExpandableRow = tableBlock.rows.map((row, idx) => {
          if (!row.hidden && exactTableRowHeight(row) === undefined) {
            lastExpandable = idx;
          }
          return lastExpandable;
        });
      }
      const spanEnd = Math.min(rows.length, rowIdx + rowSpan);
      const targetRowIdx = lastExpandableRow[spanEnd - 1] ?? -1;
      if (targetRowIdx < rowIdx) {
        continue;
      }
      const spanSpacing = getTableCellSpacingInsetsY(cellSpacing, rowIdx, rowSpan, rowCount);
      const insets = getTableCellBorderInsets({
        grid: cellGrid,
        cell: sourceCell,
        rowAbove: rowAboveInFlow(rowIdx),
        bordersSeparated
      });
      const requiredHeight = measuredCell.height + insets.top + insets.bottom + spanSpacing.top + spanSpacing.bottom;
      constraintsByTargetRow ??= rows.map(() => {
        return;
      });
      const bucket = constraintsByTargetRow[targetRowIdx];
      const constraint = {
        spanStart: rowIdx,
        spanEnd,
        requiredHeight
      };
      if (bucket) {
        bucket.push(constraint);
      } else {
        constraintsByTargetRow[targetRowIdx] = [constraint];
      }
    }
  }
  if (constraintsByTargetRow) {
    const basePrefix = [0];
    for (let rowIdx = 0;rowIdx < rows.length; rowIdx++) {
      basePrefix.push((basePrefix[rowIdx] ?? 0) + (rows[rowIdx]?.height ?? 0));
    }
    const finalPrefix = [0];
    for (let targetRowIdx = 0;targetRowIdx < rows.length; targetRowIdx++) {
      const targetRow = rows[targetRowIdx];
      const bucket = constraintsByTargetRow[targetRowIdx];
      if (targetRow && bucket) {
        let maxDeficit = 0;
        const prefixBeforeTarget = finalPrefix[targetRowIdx] ?? 0;
        const baseAtTarget = basePrefix[targetRowIdx] ?? 0;
        for (const constraint of bucket) {
          const combinedHeight = prefixBeforeTarget - (finalPrefix[constraint.spanStart] ?? 0) + ((basePrefix[constraint.spanEnd] ?? 0) - baseAtTarget);
          const deficit = constraint.requiredHeight - combinedHeight;
          if (deficit > maxDeficit) {
            maxDeficit = deficit;
          }
        }
        if (maxDeficit > 0) {
          targetRow.height += maxDeficit;
        }
      }
      finalPrefix.push((finalPrefix[targetRowIdx] ?? 0) + (targetRow?.height ?? 0));
    }
  }
  const totalHeight = rows.reduce((h, r) => h + r.height, 0);
  const totalWidth = columnWidths.reduce((w, cw) => w + cw, 0) || explicitWidthPx || contentWidth;
  return {
    kind: "table",
    rows,
    columnWidths,
    totalWidth,
    totalHeight
  };
}
function perBlockNumberValue(value, blockIndex, fallback) {
  if (Array.isArray(value)) {
    return value[blockIndex] ?? fallback;
  }
  return value;
}
function textBoxWrapSide({
  box,
  contentX,
  boxWidth,
  contentWidth
}) {
  if (box.wrapText === "left") {
    return "left";
  }
  if (box.wrapText === "right") {
    return "right";
  }
  const leftSpace = contentX;
  const rightSpace = contentWidth - contentX - boxWidth;
  if (box.wrapText === "largest") {
    return leftSpace >= rightSpace ? "left" : "right";
  }
  return contentX + boxWidth / 2 < contentWidth / 2 ? "right" : "left";
}
function extractFloatingZones({
  blocks,
  contentWidth,
  marginTop,
  pageGeometry,
  fieldValues
}) {
  const zones = [];
  const tablePageRects = [];
  const defaultContentWidth = Array.isArray(contentWidth) ? contentWidth[0] ?? 0 : contentWidth;
  const textBoxGroupAnchors = new Map;
  const hostIndices = new Map;
  const textBoxAnchorIndex = (tb, blockIndex) => {
    if (tb.position?.vertical?.relativeTo === "paragraph") {
      const hostId = readTextBoxAnchorBlockId(tb);
      const hostIndex = hostId === undefined ? undefined : hostIndices.get(hostId);
      if (typeof hostIndex === "number" && hostIndex <= blockIndex) {
        return hostIndex;
      }
    }
    const groupId = getTextBoxGroupId(tb);
    if (groupId === undefined) {
      return blockIndex;
    }
    const groupAnchor = textBoxGroupAnchors.get(groupId);
    if (groupAnchor !== undefined) {
      return groupAnchor;
    }
    textBoxGroupAnchors.set(groupId, blockIndex);
    return blockIndex;
  };
  const paragraphFrameGroupSizes = new Map;
  for (const block of blocks) {
    if (block.kind !== "textBox")
      continue;
    if (block.position?.vertical?.relativeTo === "paragraph") {
      const hostId = readTextBoxAnchorBlockId(block);
      if (hostId !== undefined)
        hostIndices.set(hostId, null);
    }
    if (!isParagraphFrameTextBox(block)) {
      continue;
    }
    const groupId = getTextBoxGroupId(block);
    if (groupId !== undefined) {
      paragraphFrameGroupSizes.set(groupId, (paragraphFrameGroupSizes.get(groupId) ?? 0) + 1);
    }
  }
  if (hostIndices.size > 0) {
    blocks.forEach(({ id }, index) => {
      if (hostIndices.get(id) === null)
        hostIndices.set(id, index);
    });
  }
  const defaultMarginTop = Array.isArray(marginTop) ? marginTop[0] ?? 0 : marginTop;
  const pageWidthInput = pageGeometry?.pageWidth ?? defaultContentWidth;
  const pageHeightInput = pageGeometry?.pageHeight ?? 0;
  const marginLeftInput = pageGeometry?.marginLeft ?? 0;
  const marginRightInput = pageGeometry?.marginRight ?? 0;
  const marginBottomInput = pageGeometry?.marginBottom ?? 0;
  const contentLeftInput = pageGeometry?.contentLeft ?? marginLeftInput;
  const physicalPageWidthInput = pageGeometry?.physicalPage?.pageWidth ?? pageWidthInput;
  const physicalPageHeightInput = pageGeometry?.physicalPage?.pageHeight ?? pageHeightInput;
  const physicalMarginTopInput = pageGeometry?.physicalPage?.marginTop ?? marginTop;
  const physicalMarginLeftInput = pageGeometry?.physicalPage?.marginLeft ?? marginLeftInput;
  const physicalMarginRightInput = pageGeometry?.physicalPage?.marginRight ?? marginRightInput;
  const physicalMarginBottomInput = pageGeometry?.physicalPage?.marginBottom ?? marginBottomInput;
  const defaultPageWidth = Array.isArray(pageWidthInput) ? pageWidthInput[0] ?? defaultContentWidth : pageWidthInput;
  const defaultPageHeight = Array.isArray(pageHeightInput) ? pageHeightInput[0] ?? 0 : pageHeightInput;
  const defaultMarginLeft = Array.isArray(marginLeftInput) ? marginLeftInput[0] ?? 0 : marginLeftInput;
  const defaultMarginRight = Array.isArray(marginRightInput) ? marginRightInput[0] ?? 0 : marginRightInput;
  const defaultMarginBottom = Array.isArray(marginBottomInput) ? marginBottomInput[0] ?? 0 : marginBottomInput;
  const defaultContentLeft = Array.isArray(contentLeftInput) ? contentLeftInput[0] ?? defaultMarginLeft : contentLeftInput;
  const defaultPhysicalPageWidth = Array.isArray(physicalPageWidthInput) ? physicalPageWidthInput[0] ?? defaultPageWidth : physicalPageWidthInput;
  const defaultPhysicalPageHeight = Array.isArray(physicalPageHeightInput) ? physicalPageHeightInput[0] ?? defaultPageHeight : physicalPageHeightInput;
  const defaultPhysicalMarginTop = Array.isArray(physicalMarginTopInput) ? physicalMarginTopInput[0] ?? defaultMarginTop : physicalMarginTopInput;
  const defaultPhysicalMarginLeft = Array.isArray(physicalMarginLeftInput) ? physicalMarginLeftInput[0] ?? defaultMarginLeft : physicalMarginLeftInput;
  const defaultPhysicalMarginRight = Array.isArray(physicalMarginRightInput) ? physicalMarginRightInput[0] ?? defaultMarginRight : physicalMarginRightInput;
  const defaultPhysicalMarginBottom = Array.isArray(physicalMarginBottomInput) ? physicalMarginBottomInput[0] ?? defaultMarginBottom : physicalMarginBottomInput;
  for (let blockIndex = 0;blockIndex < blocks.length; blockIndex++) {
    const block = blocks[blockIndex];
    if (block.kind !== "paragraph") {
      continue;
    }
    const paragraphBlock = block;
    for (const run of paragraphBlock.runs) {
      if (run.kind !== "image") {
        continue;
      }
      const imgRun = run;
      const positionedBand = imgRun.wrapType === "topAndBottom" && imgRun.position !== undefined;
      if (!isSideWrappingImageRun(imgRun) && !positionedBand) {
        continue;
      }
      let topY = 0;
      const position = imgRun.position;
      const distTop = imgRun.distTop ?? 0;
      const distBottom = imgRun.distBottom ?? 0;
      const distLeft = imgRun.distLeft ?? 12;
      const distRight = imgRun.distRight ?? 12;
      if (positionedBand && position !== undefined) {
        const vertical = position.vertical;
        const blockMarginTop = perBlockNumberValue(marginTop, blockIndex, defaultMarginTop);
        const pageFrameRelative = isPageFrameRelativeAnchor(vertical?.relativeTo);
        const rawTop = pageFrameRelative ? bandTopContentY(vertical, {
          pageHeight: perBlockNumberValue(pageHeightInput, blockIndex, defaultPageHeight),
          marginTop: blockMarginTop,
          marginBottom: perBlockNumberValue(marginBottomInput, blockIndex, defaultMarginBottom),
          boxHeight: imgRun.height
        }) : emuToPixels(vertical?.posOffset ?? 0);
        const bottomY = rawTop + imgRun.height + distBottom;
        if (bottomY > 0) {
          zones.push({
            leftMargin: 0,
            rightMargin: 0,
            topY: Math.max(0, rawTop - distTop),
            bottomY,
            anchorBlockIndex: blockIndex,
            ...pageFrameRelative ? { isMarginRelative: true } : {},
            fullWidthBlock: true
          });
        }
        continue;
      }
      if (position?.vertical) {
        const v = position.vertical;
        if (v.align === "top" && v.relativeTo === "margin") {
          topY = 0;
        } else if (v.posOffset !== undefined) {
          topY = emuToPixels(v.posOffset);
        }
      }
      const bottomY = topY + imgRun.height;
      let leftMargin = 0;
      let rightMargin = 0;
      if (position?.horizontal) {
        const h = position.horizontal;
        if (h.align === "left") {
          leftMargin = imgRun.width + distRight;
        } else if (h.align === "right") {
          rightMargin = imgRun.width + distLeft;
        } else if (h.posOffset !== undefined) {
          const x = emuToPixels(h.posOffset);
          if (x < defaultContentWidth / 2) {
            leftMargin = x + imgRun.width + distRight;
          } else {
            rightMargin = defaultContentWidth - x + distLeft;
          }
        }
      } else if (imgRun.cssFloat === "left") {
        leftMargin = imgRun.width + distRight;
      } else if (imgRun.cssFloat === "right") {
        rightMargin = imgRun.width + distLeft;
      }
      if (leftMargin > 0 || rightMargin > 0) {
        const isMarginRelative = position?.vertical?.relativeTo === "margin" || position?.vertical?.relativeTo === "page";
        zones.push({
          leftMargin,
          rightMargin,
          topY: topY - distTop,
          bottomY: bottomY + distBottom,
          anchorBlockIndex: blockIndex,
          isMarginRelative
        });
      }
    }
  }
  for (let blockIndex = 0;blockIndex < blocks.length; blockIndex++) {
    const block = blocks[blockIndex];
    if (block.kind !== "table") {
      continue;
    }
    const tableBlock = block;
    const floating = tableBlock.floating;
    if (!floating) {
      continue;
    }
    const blockPageWidth = perBlockNumberValue(physicalPageWidthInput, blockIndex, defaultPhysicalPageWidth);
    const blockPageHeight = perBlockNumberValue(physicalPageHeightInput, blockIndex, defaultPhysicalPageHeight);
    const blockContentTop = perBlockNumberValue(physicalMarginTopInput, blockIndex, defaultPhysicalMarginTop);
    const blockMarginLeft = perBlockNumberValue(physicalMarginLeftInput, blockIndex, defaultPhysicalMarginLeft);
    const blockMarginRight = perBlockNumberValue(physicalMarginRightInput, blockIndex, defaultPhysicalMarginRight);
    const blockMarginBottom = perBlockNumberValue(physicalMarginBottomInput, blockIndex, defaultPhysicalMarginBottom);
    const blockContentWidth = perBlockNumberValue(contentWidth, blockIndex, defaultContentWidth);
    const blockContentLeft = perBlockNumberValue(contentLeftInput, blockIndex, defaultContentLeft);
    const tableMeasure = measureTableBlock(tableBlock, blockContentWidth, fieldValues);
    const tableWidth = tableMeasure.totalWidth;
    const tableHeight = tableMeasure.totalHeight;
    const distLeft = floating.leftFromText ?? 12;
    const distRight = floating.rightFromText ?? 12;
    const distTop = floating.topFromText ?? 0;
    const distBottom = floating.bottomFromText ?? 0;
    const facingOffset = pageGeometry?.facingTableOffsets?.get(block.id);
    const pageX = facingOffset === undefined ? resolveFloatingTablePageX({
      anchor: floating,
      table: tableBlock,
      tableWidth,
      marginWidth: blockPageWidth - blockMarginLeft - blockMarginRight,
      pageWidth: blockPageWidth,
      marginLeft: blockMarginLeft,
      textFrameWidth: blockContentWidth,
      textFrameLeft: blockContentLeft
    }) : blockMarginLeft + facingOffset;
    tablePageRects.push({
      pageLeft: pageX - distLeft,
      pageRight: pageX + tableWidth + distRight,
      vertical: resolveFloatingTableY({
        anchor: floating,
        tableHeight,
        pageHeight: blockPageHeight,
        marginTop: blockContentTop,
        marginBottom: blockMarginBottom
      }),
      tableHeight,
      distTop,
      distBottom,
      anchorBlockIndex: blockIndex
    });
  }
  for (let blockIndex = 0;blockIndex < blocks.length; blockIndex++) {
    const block = blocks[blockIndex];
    if (block.kind !== "textBox") {
      continue;
    }
    const tb = block;
    if (!floatingTextBoxWrapsText(tb) || tb.position === undefined) {
      continue;
    }
    const measure = measureTextBoxBlock(tb, fieldValues);
    const blockMarginTop = perBlockNumberValue(marginTop, blockIndex, defaultMarginTop);
    const blockMarginLeft = perBlockNumberValue(marginLeftInput, blockIndex, defaultMarginLeft);
    const blockMarginRight = perBlockNumberValue(marginRightInput, blockIndex, defaultMarginRight);
    const blockPageWidth = perBlockNumberValue(pageWidthInput, blockIndex, defaultPageWidth);
    const blockContentWidth = perBlockNumberValue(contentWidth, blockIndex, defaultContentWidth);
    const blockContentLeft = perBlockNumberValue(contentLeftInput, blockIndex, defaultContentLeft);
    const vertical = tb.position.vertical;
    const pageFrameRelative = isPageFrameRelativeAnchor(vertical?.relativeTo);
    const topY = pageFrameRelative ? bandTopContentY(vertical, {
      pageHeight: perBlockNumberValue(pageHeightInput, blockIndex, defaultPageHeight),
      marginTop: blockMarginTop,
      marginBottom: perBlockNumberValue(marginBottomInput, blockIndex, defaultMarginBottom),
      boxHeight: measure.height
    }) : emuToPixels(vertical?.posOffset ?? 0);
    const groupId = getTextBoxGroupId(tb);
    const anchorBlockIndex = textBoxAnchorIndex(tb, blockIndex);
    if (isParagraphFrameTextBox(tb) && groupId !== undefined && (paragraphFrameGroupSizes.get(groupId) ?? 0) > 1) {
      zones.push({
        leftMargin: 0,
        rightMargin: 0,
        topY: 0,
        bottomY: topY + measure.height + (tb.distBottom ?? 0),
        anchorBlockIndex,
        ...pageFrameRelative ? { isMarginRelative: true } : {},
        fullWidthBlock: true
      });
      continue;
    }
    const pageX = bandFragmentX(tb.position.horizontal, {
      pageWidth: blockPageWidth,
      marginLeft: blockMarginLeft,
      marginRight: blockMarginRight,
      activeColumnLeft: blockContentLeft,
      activeColumnWidth: blockContentWidth,
      boxWidth: measure.width
    });
    const contentX = pageX - blockContentLeft;
    const wrapSide = textBoxWrapSide({
      box: tb,
      contentX,
      boxWidth: measure.width,
      contentWidth: blockContentWidth
    });
    const leftMargin = wrapSide === "right" ? contentX + measure.width + (tb.distRight ?? 12) : 0;
    const rightMargin = wrapSide === "left" ? blockContentWidth - contentX + (tb.distLeft ?? 12) : 0;
    zones.push({
      leftMargin: Math.max(0, leftMargin),
      rightMargin: Math.max(0, rightMargin),
      topY: topY - (tb.distTop ?? 0),
      bottomY: topY + measure.height + (tb.distBottom ?? 0),
      anchorBlockIndex,
      ...pageFrameRelative ? { isMarginRelative: true } : {},
      ...vertical?.relativeTo === "paragraph" ? { paragraphTextBoxId: tb.id } : {}
    });
  }
  for (let blockIndex = 0;blockIndex < blocks.length; blockIndex++) {
    const block = blocks[blockIndex];
    if (block.kind !== "textBox") {
      continue;
    }
    const tb = block;
    if (!floatingTextBoxReservesBand(tb) || tb.position === undefined) {
      continue;
    }
    const v = tb.position?.vertical;
    const height = measureTextBoxBlock(tb, fieldValues).height;
    const distTop = tb.distTop ?? 0;
    const distBottom = tb.distBottom ?? 0;
    const blockMarginTop = perBlockNumberValue(marginTop, blockIndex, defaultMarginTop);
    const pageFrameRelative = isPageFrameRelativeAnchor(v?.relativeTo);
    const rawTop = pageFrameRelative ? bandTopContentY(v, {
      pageHeight: perBlockNumberValue(pageHeightInput, blockIndex, defaultPageHeight),
      marginTop: blockMarginTop,
      marginBottom: perBlockNumberValue(marginBottomInput, blockIndex, defaultMarginBottom),
      boxHeight: height
    }) : emuToPixels(v?.posOffset ?? 0);
    const bottomY = rawTop + height + distBottom;
    if (bottomY <= 0) {
      continue;
    }
    const anchorBlockIndex = textBoxAnchorIndex(tb, blockIndex);
    zones.push({
      leftMargin: 0,
      rightMargin: 0,
      topY: Math.max(0, rawTop - distTop),
      bottomY,
      anchorBlockIndex,
      ...pageFrameRelative ? { isMarginRelative: true } : {},
      fullWidthBlock: true
    });
  }
  return [
    ...zones.map((zone) => ({ type: "contentZone", zone })),
    ...tablePageRects.map((rect) => ({ type: "tablePageRect", rect }))
  ];
}
function projectFloatingTablePageRect({
  rect,
  contentLeft,
  contentTop,
  contentWidth
}) {
  const { leftMargin, rightMargin } = resolveFloatingTableWrapMargins({
    exclusionLeft: rect.pageLeft - contentLeft,
    exclusionRight: rect.pageRight - contentLeft,
    frameWidth: contentWidth
  });
  return {
    source: "floatingTable",
    leftMargin,
    rightMargin,
    topY: rect.pageTop - contentTop,
    bottomY: rect.pageBottom - contentTop
  };
}
function isUndecoratedParagraphMark(block) {
  if (block.kind !== "paragraph")
    return false;
  const attrs = block.attrs;
  return block.runs.every((run) => run.kind === "text" && run.text.length === 0) && attrs?.listMarker === undefined && attrs?.listIsBullet !== true && attrs?.listMarkerHidden !== true && attrs?.numPr === undefined && attrs?.listMarkerFormatting === undefined && attrs?.borders === undefined && attrs?.shading === undefined && attrs?.pageBreakBefore !== true && attrs?.renderedPageBreakBefore !== true && getParagraphFrame(block) === undefined;
}
function activateFloatingTablePageRect(template, anchorPageY) {
  const tableTop = template.vertical?.frame === "page" ? template.vertical.top : anchorPageY + (template.vertical?.top ?? 0);
  return {
    pageLeft: template.pageLeft,
    pageRight: template.pageRight,
    pageTop: tableTop - template.distTop,
    pageBottom: tableTop + template.tableHeight + template.distBottom
  };
}
function measureBlock(block, contentWidth, fieldValues, floatingZones, cumulativeY, options) {
  return measureBlockWithOutcome(block, contentWidth, fieldValues, floatingZones, cumulativeY, options).measure;
}
var measured = (measure) => ({
  measure,
  outcome: "measured"
});
var constant = (measure) => ({
  measure,
  outcome: "constant"
});
function measureBlockWithOutcome(block, contentWidth, fieldValues, floatingZones, cumulativeY, options) {
  switch (block.kind) {
    case "paragraph": {
      const pBlock = block;
      const hasFieldRuns = pBlock.runs.some((run) => run.kind === "field");
      const cacheable = (!floatingZones || floatingZones.length === 0) && (fieldValues.size === 0 || !hasFieldRuns) && options?.allowEndTabOverflow !== true;
      if (cacheable) {
        const cached = getCachedParagraphMeasure(pBlock, contentWidth);
        if (cached) {
          return { measure: cached, outcome: "reused" };
        }
      }
      const measureOpts = {
        paragraphYOffset: cumulativeY ?? 0,
        fieldValues
      };
      if (floatingZones) {
        measureOpts.floatingZones = floatingZones;
      }
      if (options?.allowEndTabOverflow === true) {
        measureOpts.allowEndTabOverflow = true;
      }
      const missesBefore = getHyphenationDictionaryMisses();
      const result = measureParagraph(pBlock, contentWidth, measureOpts);
      if (cacheable && getHyphenationDictionaryMisses() === missesBefore) {
        setCachedParagraphMeasure(pBlock, contentWidth, result);
      }
      return measured(result);
    }
    case "table": {
      const table = block;
      const reusable = (!floatingZones || floatingZones.length === 0) && fieldValues.size === 0;
      if (reusable) {
        const taken = takenTableMeasure(table, contentWidth);
        if (taken)
          return { measure: taken, outcome: "reused" };
      }
      const missesBefore = getHyphenationDictionaryMisses();
      const result = measureTableBlock(table, contentWidth, fieldValues);
      if (reusable && getHyphenationDictionaryMisses() === missesBefore)
        recordTableMeasure(table, contentWidth, result);
      return measured(result);
    }
    case "image": {
      const imageBlock = block;
      return constant({
        kind: "image",
        width: imageBlock.width,
        height: imageBlock.height
      });
    }
    case "textBox": {
      return measured(measureTextBoxBlock(block, fieldValues));
    }
    case "pageBreak":
      return constant({ kind: "pageBreak" });
    case "columnBreak":
      return constant({ kind: "columnBreak" });
    case "sectionBreak":
      return constant({ kind: "sectionBreak" });
    default:
      return constant({
        kind: "paragraph",
        lines: [],
        totalHeight: 0
      });
  }
}
function measureTextBoxBlock(tb, fieldValues) {
  const margins = tb.margins ?? DEFAULT_TEXTBOX_MARGINS;
  const innerWidth = tb.width - margins.left - margins.right;
  const innerMeasures = tb.content.map((block) => {
    if (block.kind === "table") {
      return measureTableBlock(block, innerWidth, fieldValues);
    }
    const measureWidth = tb.textWrap === "none" ? NO_WRAP_MEASURE_WIDTH : innerWidth;
    return measureParagraph(block, measureWidth, { fieldValues });
  });
  let naturalContentWidth = 0;
  for (let index = 0;index < innerMeasures.length; index++) {
    const measure = innerMeasures[index];
    if (measure.kind === "table") {
      naturalContentWidth = Math.max(naturalContentWidth, measure.totalWidth);
      continue;
    }
    const block = tb.content[index];
    if (!block || block.kind !== "paragraph") {
      continue;
    }
    const indent = block.attrs?.indent;
    const left = indent?.left ?? 0;
    const right = indent?.right ?? 0;
    for (let lineIndex = 0;lineIndex < measure.lines.length; lineIndex++) {
      const line = measure.lines[lineIndex];
      const firstLineOffset = lineIndex === 0 ? (indent?.firstLine ?? 0) - (indent?.hanging ?? 0) : 0;
      const start = left + firstLineOffset;
      const end = start + line.width + right;
      naturalContentWidth = Math.max(naturalContentWidth, Math.max(0, end) - Math.min(0, start));
    }
  }
  const fittedWidth = naturalContentWidth + margins.left + margins.right;
  const totalWidth = tb.autoFit === "shape" && tb.textWrap === "none" ? Math.max(tb.width, fittedWidth) : tb.width;
  const contentHeight = layoutTextBoxContent(tb.content, innerMeasures).totalHeight;
  const contentBoxHeight = contentHeight + margins.top + margins.bottom;
  const totalHeight = tb.autoFit === "shape" ? contentBoxHeight : tb.height ?? contentBoxHeight;
  return {
    kind: "textBox",
    width: totalWidth,
    height: totalHeight,
    innerMeasures
  };
}
function measureBlocks(blocks, contentWidth, fieldValues, marginTop = 0, pageGeometry, options) {
  blocks = resolveFloatingTableAnchorContextualSpacing(blocks);
  const defaultWidth = Array.isArray(contentWidth) ? contentWidth[0] ?? 0 : contentWidth;
  const facingTableOffsets = options?.facingTableOffsets;
  const extractedZones = extractFloatingZones({
    blocks,
    contentWidth,
    marginTop,
    pageGeometry: !facingTableOffsets?.size ? pageGeometry : {
      ...pageGeometry ?? { pageHeight: 0, marginBottom: 0 },
      facingTableOffsets
    },
    fieldValues
  });
  const floatingZonesWithAnchors = [];
  const tablePageRects = [];
  for (const extracted of extractedZones) {
    switch (extracted.type) {
      case "contentZone":
        floatingZonesWithAnchors.push(extracted.zone);
        break;
      case "tablePageRect":
        tablePageRects.push(extracted.rect);
        break;
      default:
    }
  }
  const marginRelative = floatingZonesWithAnchors.filter((z) => z.isMarginRelative && !z.fullWidthBlock);
  const ownAnchorZones = floatingZonesWithAnchors.filter((z) => !z.isMarginRelative || z.fullWidthBlock);
  const marginByTopY = new Map;
  for (const z of marginRelative) {
    const group = marginByTopY.get(z.topY) ?? [];
    group.push(z);
    marginByTopY.set(z.topY, group);
  }
  const adjustedZones = [...ownAnchorZones];
  for (const group of marginByTopY.values()) {
    const minAnchor = minOf(group.map((z) => z.anchorBlockIndex));
    for (const z of group) {
      adjustedZones.push({ ...z, anchorBlockIndex: minAnchor });
    }
  }
  const zonesByAnchor = new Map;
  const pagePinnedBandZones = new Set;
  const paragraphTextBoxes = new Map;
  for (const z of adjustedZones) {
    const existing = zonesByAnchor.get(z.anchorBlockIndex) ?? [];
    const {
      anchorBlockIndex: _anchorBlockIndex,
      isMarginRelative: _isMarginRelative,
      paragraphTextBoxId,
      ...zone
    } = z;
    if (paragraphTextBoxId !== undefined) {
      paragraphTextBoxes.set(zone, paragraphTextBoxId);
    }
    if (z.fullWidthBlock && z.isMarginRelative) {
      pagePinnedBandZones.add(zone);
    }
    existing.push(zone);
    zonesByAnchor.set(z.anchorBlockIndex, existing);
  }
  const tableRectsByAnchor = new Map;
  for (const rect of tablePageRects) {
    const existing = tableRectsByAnchor.get(rect.anchorBlockIndex) ?? [];
    existing.push(rect);
    tableRectsByAnchor.set(rect.anchorBlockIndex, existing);
  }
  const anchorIndices = new Set([
    ...zonesByAnchor.keys(),
    ...tableRectsByAnchor.keys()
  ]);
  let cumulativeY = 0;
  let pageRelativeY = 0;
  let columnRegionMaxBottom = 0;
  let activeZones = [];
  let activeTablePageRects = [];
  const contentLeftInput = pageGeometry?.contentLeft ?? pageGeometry?.marginLeft ?? 0;
  const defaultContentLeft = Array.isArray(contentLeftInput) ? contentLeftInput[0] ?? 0 : contentLeftInput;
  const physicalMarginTopInput = pageGeometry?.physicalPage?.marginTop ?? marginTop;
  const defaultPhysicalMarginTop = Array.isArray(physicalMarginTopInput) ? physicalMarginTopInput[0] ?? 0 : physicalMarginTopInput;
  const columnIndexInput = pageGeometry?.columnIndex ?? 0;
  const columnCountInput = pageGeometry?.columnCount ?? 1;
  const sectionAdvances = pageGeometry?.sectionAdvances;
  return blocks.map((block, blockIndex) => {
    const blockWidth = Array.isArray(contentWidth) ? contentWidth[blockIndex] ?? defaultWidth : contentWidth;
    const blockContentLeft = perBlockNumberValue(contentLeftInput, blockIndex, defaultContentLeft);
    const blockContentTop = perBlockNumberValue(physicalMarginTopInput, blockIndex, defaultPhysicalMarginTop);
    const blockColumnIndex = perBlockNumberValue(columnIndexInput, blockIndex, 0);
    const blockColumnCount = perBlockNumberValue(columnCountInput, blockIndex, 1);
    const sectionAdvance = sectionAdvances?.[blockIndex] ?? (block.kind === "sectionBreak" ? sectionStartAdvanceOf(block.type) : undefined);
    const previousPageBoxes = options?.textBoxClearancePageStarts?.get(block.id);
    if (previousPageBoxes !== undefined || block.kind === "pageBreak" || sectionAdvance === "page" || hasPageBreakBefore(block)) {
      activeZones = [];
      activeTablePageRects = [];
      cumulativeY = 0;
      pageRelativeY = 0;
      columnRegionMaxBottom = 0;
    } else if (block.kind === "columnBreak" || sectionAdvance === "column") {
      if (blockColumnIndex + 1 >= blockColumnCount) {
        activeZones = [];
        activeTablePageRects = [];
        columnRegionMaxBottom = 0;
      } else {
        columnRegionMaxBottom = Math.max(columnRegionMaxBottom, pageRelativeY);
      }
      cumulativeY = 0;
      pageRelativeY = 0;
    }
    if (anchorIndices.has(blockIndex)) {
      const anchorPageY = options?.tableAnchorPageYs?.get(block.id);
      if (anchorPageY !== undefined) {
        pageRelativeY = anchorPageY - blockContentTop;
      }
      const anchorZones = zonesByAnchor.get(blockIndex) ?? [];
      activeTablePageRects = (tableRectsByAnchor.get(blockIndex) ?? []).map((template) => activateFloatingTablePageRect(template, blockContentTop + pageRelativeY));
      const bandOnlyAnchor = activeTablePageRects.length === 0 && anchorZones.length > 0 && anchorZones.every((zone) => pagePinnedBandZones.has(zone));
      cumulativeY = bandOnlyAnchor || activeTablePageRects.length > 0 ? pageRelativeY : 0;
      const pageFrameShift = cumulativeY - pageRelativeY;
      activeZones = anchorZones;
      if (pageFrameShift !== 0) {
        activeZones = [];
        for (const zone of anchorZones) {
          activeZones.push(pagePinnedBandZones.has(zone) ? Object.assign({}, zone, {
            topY: zone.topY + pageFrameShift,
            bottomY: zone.bottomY + pageFrameShift
          }) : zone);
        }
      }
    }
    let outcome;
    let measure;
    try {
      const anchorSpaceBefore = activeTablePageRects.length > 0 && block.kind === "paragraph" && isTextAnchoredTable(blocks[blockIndex - 1]) && !isAtFollowingColumnStart(blockColumnIndex, pageRelativeY === 0) ? getParagraphSpacingBefore(block) : 0;
      const firstLineWidth = anchorSpaceBefore !== 0 && block.kind === "paragraph" ? getParagraphLineGeometry(block, blockWidth).baseFirstLineWidth : blockWidth;
      const projectedTableZones = activeTablePageRects.map((rect) => {
        const zone = projectFloatingTablePageRect({
          rect,
          contentLeft: blockContentLeft,
          contentTop: blockContentTop,
          contentWidth: blockWidth
        });
        if (anchorSpaceBefore === 0 || getFloatingAvailableWidth(zone, firstLineWidth) < MIN_WRAP_SEGMENT_WIDTH) {
          return zone;
        }
        zone.topY -= anchorSpaceBefore;
        zone.bottomY -= anchorSpaceBefore;
        return zone;
      });
      const earlierTableZones = options?.raisedTableWrap?.get(block.id);
      if (earlierTableZones) {
        for (const zone of earlierTableZones) {
          projectedTableZones.push({
            ...zone,
            topY: zone.topY + cumulativeY,
            bottomY: zone.bottomY + cumulativeY
          });
        }
      }
      const zones = activeZones.length > 0 || projectedTableZones.length > 0 ? [...activeZones, ...projectedTableZones] : undefined;
      const blockZones = zones && isUndecoratedParagraphMark(block) ? zones.flatMap((zone) => {
        if (zone.source !== "floatingTable") {
          return [zone];
        }
        if (zone.topY < cumulativeY && getFloatingAvailableWidth(zone, blockWidth) < MIN_WRAP_SEGMENT_WIDTH) {
          return [{ ...zone, fullWidthBlock: true }];
        }
        return [];
      }) : zones;
      ({ measure, outcome } = measureBlockWithOutcome(block, blockWidth, fieldValues, blockZones, cumulativeY, options));
      if (measure.kind === "paragraph") {
        if (previousPageBoxes !== undefined) {
          measure = markTextBoxClearancePageStart(measure, previousPageBoxes);
        } else if ((measure.lines.at(0)?.floatSkipBefore ?? 0) > 0) {
          const boxIds = blockZones?.filter((zone) => zone.bottomY > cumulativeY).map((zone) => paragraphTextBoxes.get(zone));
          if (boxIds?.length && boxIds.every((id) => id !== undefined)) {
            recordTextBoxClearance(measure, boxIds);
          }
        }
      }
      const clearingZones = measure.kind === "table" ? zones : zones?.filter((zone) => zone.fullWidthBlock);
      if (clearingZones?.length && (measure.kind === "image" || measure.kind === "table" && !block.floating)) {
        const blockHeight = measure.kind === "image" ? measure.height : measure.totalHeight;
        const requiredWidth = measure.kind === "table" ? Math.min(blockWidth, measure.totalWidth) : MIN_WRAP_SEGMENT_WIDTH;
        const skip = findClearLineY(cumulativeY, blockHeight, clearingZones, blockWidth, Math.max(MIN_WRAP_SEGMENT_WIDTH, requiredWidth)) - cumulativeY;
        if (skip > 0) {
          measure.bandSkipBefore = skip;
          cumulativeY += skip;
          pageRelativeY += skip;
        }
      }
      if (isPageAnchoredTable(block)) {
        recordAssumedTableAnchorPageY(measure, blockContentTop + pageRelativeY);
      }
      if ("totalHeight" in measure && !(block.kind === "table" && block.floating)) {
        cumulativeY += measure.totalHeight;
        pageRelativeY += measure.totalHeight;
      }
      if (sectionAdvance === "region") {
        const nextSectionY = Math.max(pageRelativeY, columnRegionMaxBottom);
        cumulativeY = nextSectionY;
        pageRelativeY = nextSectionY;
        columnRegionMaxBottom = 0;
      }
    } catch (error) {
      recordMeasureBlockError(blockIndex, block, error);
      const fallback = {
        kind: "paragraph",
        lines: [],
        totalHeight: 20
      };
      cumulativeY += fallback.totalHeight;
      pageRelativeY += fallback.totalHeight;
      return fallback;
    }
    recordMeasureOutcome(blockIndex, block, outcome);
    return measure;
  });
}
function measureSingleBlockWithoutFloatingZones({
  block,
  blockWidth,
  blockIndex,
  fieldValues
}) {
  const { measure, outcome } = measureBlockWithOutcome(block, blockWidth, fieldValues);
  recordMeasureOutcome(blockIndex, block, outcome);
  return measure;
}
export {
  isUndecoratedParagraphMark,
  measureBlock,
  measureBlocks,
  measureSingleBlockWithoutFloatingZones,
  measureTableBlock,
  measureTextBoxBlock
};
