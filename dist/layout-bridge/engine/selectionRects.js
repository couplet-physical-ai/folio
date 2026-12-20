// src/layout-bridge/engine/selectionRects.ts
import { getHeaderRowsHeight } from "../../layout-engine/index.js";
import { measuredLineContentOffset } from "../../layout-engine/lineFlow.js";
import { automaticRunGap } from "../../layout-engine/measure/automaticTextSpacing.js";
import { measureMathRun } from "../../layout-engine/measure/mathRunMetrics.js";
import {
  buildRunFontStyle,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE
} from "../../layout-engine/measure/measureHelpers.js";
import { measurePositionedRun } from "../../layout-engine/measure/measureProvider.js";
import {
  buildTableCellFloatingZones,
  getTableCellContentWidth,
  getTableCellFloatingImages
} from "../../layout-engine/measure/tableCellFloating.js";
import { walkTableCellFlow } from "../../layout-engine/measure/tableCellFlow.js";
import {
  buildTableCellGrid,
  buildTableCellPlacements,
  getTableCellSpacingInsetsY
} from "../../layout-engine/measure/tableCellGrid.js";
import {
  tableFragmentMeasure,
  tableFragmentRowClips,
  tablePlacedCellContentBox,
  tableRowsHeight
} from "../../layout-engine/measure/tableFragmentRows.js";
import { resolveTableCellPadding } from "../../layout-engine/types.js";
import {
  resolveParagraphLineGeometryForBlock,
  resolvePhysicalParagraphInlineLayout
} from "../../utils/paragraphInlineLayout.js";
import { inlineImageBoundingBox } from "../../utils/rotationBoundingBox.js";
import { indexBlocksById } from "./blockIndex.js";
import { getPageTop } from "./hitTest.js";
import { computeLinePmRange } from "./linePmRange.js";
var EMPTY_PARAGRAPH_SLIVER_WIDTH = 4;
function runToFontStyle(run) {
  return buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE);
}
function getCellContentOffsetX(cell) {
  return resolveTableCellPadding(cell).left;
}
function clampToRunPmEnd(run, position) {
  return run.pmEnd === undefined ? position : Math.min(position, run.pmEnd);
}
function findLinesInRange(block, measure, from, to) {
  const result = [];
  for (let i = 0;i < measure.lines.length; i++) {
    const line = measure.lines[i];
    const range = computeLinePmRange(block, line);
    if (range.pmStart === undefined || range.pmEnd === undefined) {
      continue;
    }
    const overlaps = range.pmStart === range.pmEnd ? from < to && range.pmStart >= from && range.pmStart <= to : range.pmEnd > from && range.pmStart < to;
    if (overlaps) {
      result.push({ line, index: i });
    }
  }
  return result;
}
function pmPosToCharOffset(block, line, pmPos) {
  let charOffset = 0;
  for (let runIndex = line.fromRun;runIndex <= line.toRun && runIndex < block.runs.length; runIndex++) {
    const run = block.runs[runIndex];
    if (!run) {
      continue;
    }
    if (run.pmStart === undefined) {
      const range = computeLinePmRange(block, line);
      if (range.pmStart === undefined) {
        return 0;
      }
      return Math.max(0, pmPos - range.pmStart);
    }
    if (run.kind === "text") {
      const startChar = runIndex === line.fromRun ? line.fromChar : 0;
      const endChar = runIndex === line.toRun ? line.toChar : run.text.length;
      const sliceLength = Math.max(0, endChar - startChar);
      const slicePmStart = clampToRunPmEnd(run, run.pmStart + startChar);
      const slicePmEnd = clampToRunPmEnd(run, run.pmStart + endChar);
      if (pmPos <= slicePmStart) {
        return charOffset;
      }
      if (pmPos < slicePmEnd) {
        return charOffset + Math.min(pmPos - slicePmStart, sliceLength);
      }
      charOffset += sliceLength;
      continue;
    }
    if (pmPos <= run.pmStart) {
      return charOffset;
    }
    charOffset += 1;
  }
  return charOffset;
}
function charOffsetToX(block, line, charOffset, _availableWidth) {
  let x = 0;
  let charsProcessed = 0;
  for (let runIndex = line.fromRun;runIndex <= line.toRun && runIndex < block.runs.length; runIndex++) {
    const run = block.runs[runIndex];
    if (!run) {
      continue;
    }
    if (run.kind === "tab") {
      const tabWidth = run.width ?? 48;
      if (charsProcessed + 1 >= charOffset) {
        if (charOffset <= charsProcessed) {
          return x;
        }
        return x + tabWidth;
      }
      x += tabWidth;
      charsProcessed += 1;
      continue;
    }
    if (run.kind === "image") {
      const imageWidth = inlineImageBoundingBox(run).width;
      if (charsProcessed + 1 >= charOffset) {
        if (charOffset <= charsProcessed) {
          return x;
        }
        return x + imageWidth;
      }
      x += imageWidth;
      charsProcessed += 1;
      continue;
    }
    if (run.kind === "lineBreak") {
      if (charOffset <= charsProcessed) {
        return x;
      }
      charsProcessed += 1;
      continue;
    }
    if (run.kind === "math") {
      const mathWidth = measureMathRun(run).width;
      if (charsProcessed + 1 >= charOffset) {
        if (charOffset <= charsProcessed) {
          return x;
        }
        return x + mathWidth;
      }
      x += mathWidth;
      charsProcessed += 1;
      continue;
    }
    if (run.kind === "text") {
      const text = run.text;
      const isFirstRun = runIndex === line.fromRun;
      const isLastRun = runIndex === line.toRun;
      const start = isFirstRun ? line.fromChar : 0;
      const end = isLastRun ? line.toChar : text.length;
      const lineText = text.slice(start, end);
      const next = runIndex < line.toRun && !(runIndex + 1 === line.toRun && line.toChar === 0) ? block.runs[runIndex + 1] : undefined;
      const measurement = measurePositionedRun({
        text: lineText,
        style: runToFontStyle(run),
        trailingAutomaticSpacingPx: automaticRunGap(run, next)
      });
      if (charsProcessed + lineText.length >= charOffset) {
        const charInRun = charOffset - charsProcessed;
        let prefix = 0;
        for (let index = 0;index < charInRun; index += 1)
          prefix += measurement.charWidths[index] ?? 0;
        return x + prefix;
      }
      x += measurement.width;
      charsProcessed += lineText.length;
    }
  }
  return x;
}
var CLIP_EDGE_TOLERANCE_PX = 0.01;
function selectionToRects(layout, blocks, measures, from, to, pageIndices) {
  if (from === to) {
    return [];
  }
  const selFrom = Math.min(from, to);
  const selTo = Math.max(from, to);
  const rects = [];
  const tableCellGrids = new WeakMap;
  const blockIndices = indexBlocksById(blocks);
  for (const pageIndex of pageIndices ?? layout.pages.keys()) {
    const page = layout.pages[pageIndex];
    if (!page)
      continue;
    const pageTopY = getPageTop(layout, pageIndex);
    for (const fragment of page.fragments) {
      if (fragment.kind === "paragraph") {
        const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
        if (blockIndex === -1) {
          continue;
        }
        const block = blocks[blockIndex];
        const measure = measures[blockIndex];
        if (!block || block.kind !== "paragraph") {
          continue;
        }
        if (!measure || measure.kind !== "paragraph") {
          continue;
        }
        const paragraphBlock = block;
        const paragraphMeasure = measure;
        const paragraphFragment = fragment;
        const { indentLeft, indentRight } = resolvePhysicalParagraphInlineLayout(paragraphBlock);
        const availableWidth = Math.max(0, fragment.width - indentLeft - indentRight);
        const intersectingLines = findLinesInRange(paragraphBlock, paragraphMeasure, selFrom, selTo);
        for (const { line, index } of intersectingLines) {
          if (index < paragraphFragment.fromLine || index >= paragraphFragment.toLine) {
            continue;
          }
          const range = computeLinePmRange(paragraphBlock, line);
          if (range.pmStart === undefined || range.pmEnd === undefined) {
            continue;
          }
          const isTrailingBreakRow = paragraphBlock.runs.length > 0 && line.fromRun >= paragraphBlock.runs.length;
          const isEmptyLine = range.pmStart === range.pmEnd && !isTrailingBreakRow;
          const sliceFrom = Math.max(range.pmStart, selFrom);
          const sliceTo = Math.min(range.pmEnd, selTo);
          if (!isEmptyLine && sliceFrom >= sliceTo) {
            continue;
          }
          const charOffsetFrom = pmPosToCharOffset(paragraphBlock, line, sliceFrom);
          const charOffsetTo = pmPosToCharOffset(paragraphBlock, line, sliceTo);
          const startX = charOffsetToX(paragraphBlock, line, charOffsetFrom, availableWidth);
          const endX = charOffsetToX(paragraphBlock, line, charOffsetTo, availableWidth);
          const lineOffset = measuredLineContentOffset(paragraphMeasure.lines, paragraphFragment.fromLine, index);
          const lineGeometry = resolveParagraphLineGeometryForBlock({
            fragment: paragraphFragment,
            block: paragraphBlock,
            line,
            lineTopYPx: fragment.y + lineOffset,
            isFirstLine: index === 0 && !paragraphFragment.continuesFromPrev
          });
          const rectX = lineGeometry.paintStartXPx + Math.min(startX, endX);
          const rectWidth = isEmptyLine ? EMPTY_PARAGRAPH_SLIVER_WIDTH : Math.max(1, Math.abs(endX - startX));
          const rectY = fragment.y + lineOffset;
          rects.push({
            x: rectX,
            y: rectY + pageTopY,
            width: rectWidth,
            height: line.lineHeight,
            pageIndex
          });
        }
      }
      if (fragment.kind === "table") {
        const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
        if (blockIndex === -1) {
          continue;
        }
        const block = blocks[blockIndex];
        const measure = measures[blockIndex];
        if (!block || block.kind !== "table") {
          continue;
        }
        if (!measure || measure.kind !== "table") {
          continue;
        }
        const tableBlock = block;
        const tableFragment = fragment;
        const tableMeasure = tableFragmentMeasure({
          fragment: tableFragment,
          block: tableBlock,
          measure
        });
        let cellGrid = tableCellGrids.get(tableBlock);
        if (!cellGrid) {
          const grid = buildTableCellGrid(tableBlock.rows, tableMeasure.columnWidths.length);
          cellGrid = {
            grid,
            placements: buildTableCellPlacements({
              grid,
              columnWidths: tableMeasure.columnWidths,
              bidi: tableBlock.bidi === true,
              cellSpacing: tableBlock.cellSpacing
            })
          };
          tableCellGrids.set(tableBlock, cellGrid);
        }
        const hdrCount = tableFragment.headerRowCount ?? 0;
        const headerOffset = hdrCount > 0 && tableFragment.continuesFromPrev ? getHeaderRowsHeight(tableMeasure, hdrCount) : 0;
        const bandShift = tableFragment.topClip ?? 0;
        const rowClips = tableFragmentRowClips(tableFragment, tableMeasure);
        let rowY = headerOffset;
        for (let rowIndex = tableFragment.fromRow;rowIndex < tableFragment.toRow && rowIndex < tableBlock.rows.length; rowIndex++) {
          const row = tableBlock.rows[rowIndex];
          const rowMeasure = tableMeasure.rows[rowIndex];
          if (!row || !rowMeasure) {
            continue;
          }
          const rowClip = rowClips?.[rowIndex - tableFragment.fromRow];
          for (let cellIndex = 0;cellIndex < row.cells.length; cellIndex++) {
            const cell = row.cells[cellIndex];
            const cellMeasure = rowMeasure.cells[cellIndex];
            if (!cell || !cellMeasure) {
              continue;
            }
            const placement = cellGrid.placements.get(cell);
            if (!placement) {
              continue;
            }
            const contentWidth = getTableCellContentWidth(cell, cellMeasure);
            const floatingImages = getTableCellFloatingImages(cell, cellMeasure, contentWidth);
            const floatingZones = buildTableCellFloatingZones(floatingImages, contentWidth);
            const contentOffsetX = getCellContentOffsetX(cell);
            const spacing = getTableCellSpacingInsetsY(tableBlock.cellSpacing, rowIndex, cell.rowSpan ?? 1, tableBlock.rows.length);
            const slotHeight = tableRowsHeight(tableMeasure, rowIndex, rowIndex + Math.max(1, cell.rowSpan ?? 1));
            const contentOffsetY = spacing.top + tablePlacedCellContentBox({
              measure: tableMeasure,
              grid: cellGrid.grid,
              cell,
              rowIndex,
              measuredHeight: cellMeasure.height,
              boxHeight: Math.max(0, slotHeight - spacing.top - spacing.bottom),
              bordersSeparated: (tableBlock.cellSpacing ?? 0) > 0
            }).contentTop;
            const cellClip = rowClip?.cells?.[cellIndex] ?? rowClip;
            const clipTop = cellClip?.top ?? 0;
            const clipBottom = Math.min(cellClip?.bottom ?? slotHeight, slotHeight);
            if (clipBottom - clipTop <= CLIP_EDGE_TOLERANCE_PX) {
              continue;
            }
            const rowTop = rowY;
            walkTableCellFlow({
              blocks: cell.blocks,
              measures: cellMeasure.blocks,
              gaps: cellMeasure.gaps,
              wrap: { kind: "measured", width: contentWidth },
              floatingZones
            }, (step) => {
              if (step.kind === "missing" || step.block.kind !== "paragraph" || step.measure.kind !== "paragraph") {
                return;
              }
              const paragraphBlock = step.block;
              const paragraphMeasure = step.measure;
              const blockY = step.placement.contentTop;
              const { indentLeft, indentRight } = resolvePhysicalParagraphInlineLayout(paragraphBlock);
              const availableWidth = Math.max(0, contentWidth - indentLeft - indentRight);
              const intersectingLines = findLinesInRange(paragraphBlock, paragraphMeasure, selFrom, selTo);
              for (const { line, index } of intersectingLines) {
                const range = computeLinePmRange(paragraphBlock, line);
                const isTrailingBreakRow = paragraphBlock.runs.length > 0 && line.fromRun >= paragraphBlock.runs.length;
                const isEmptyLine = range.pmStart === range.pmEnd && !isTrailingBreakRow;
                const sliceFrom = Math.max(range.pmStart, selFrom);
                const sliceTo = Math.min(range.pmEnd, selTo);
                if (!isEmptyLine && sliceFrom >= sliceTo) {
                  continue;
                }
                const charOffsetFrom = pmPosToCharOffset(paragraphBlock, line, sliceFrom);
                const charOffsetTo = pmPosToCharOffset(paragraphBlock, line, sliceTo);
                const startX = charOffsetToX(paragraphBlock, line, charOffsetFrom, availableWidth);
                const endX = charOffsetToX(paragraphBlock, line, charOffsetTo, availableWidth);
                const lineY = measuredLineContentOffset(paragraphMeasure.lines, 0, index);
                const lineGeometry = resolveParagraphLineGeometryForBlock({
                  fragment: {
                    x: tableFragment.x + placement.left + contentOffsetX,
                    width: contentWidth
                  },
                  block: paragraphBlock,
                  line,
                  lineTopYPx: tableFragment.y + rowTop + contentOffsetY + blockY + lineY,
                  isFirstLine: index === 0
                });
                const clippedLineY = contentOffsetY + blockY + lineY;
                if (clippedLineY + line.lineHeight <= clipTop + CLIP_EDGE_TOLERANCE_PX || clippedLineY >= clipBottom - CLIP_EDGE_TOLERANCE_PX) {
                  continue;
                }
                rects.push({
                  x: lineGeometry.paintStartXPx + Math.min(startX, endX),
                  y: tableFragment.y + rowTop + clippedLineY - bandShift + pageTopY,
                  width: isEmptyLine ? EMPTY_PARAGRAPH_SLIVER_WIDTH : Math.max(1, Math.abs(endX - startX)),
                  height: line.lineHeight,
                  pageIndex
                });
              }
            });
          }
          rowY += rowMeasure.height;
        }
      }
      if (fragment.kind === "image") {
        const blockPmStart = fragment.pmStart ?? 0;
        const blockPmEnd = fragment.pmEnd ?? blockPmStart + 1;
        if (blockPmEnd > selFrom && blockPmStart < selTo) {
          rects.push({
            x: fragment.x,
            y: fragment.y + pageTopY,
            width: fragment.width,
            height: fragment.height,
            pageIndex
          });
        }
      }
    }
  }
  return rects;
}
function getCaretPosition(layout, blocks, measures, pmPosition) {
  const blockIndices = indexBlocksById(blocks);
  for (let pageIndex = 0;pageIndex < layout.pages.length; pageIndex++) {
    const page = layout.pages[pageIndex];
    const pageTopY = getPageTop(layout, pageIndex);
    for (const fragment of page.fragments) {
      if (fragment.kind === "paragraph") {
        const blockIndex = blockIndices.get(fragment.blockId) ?? -1;
        if (blockIndex === -1) {
          continue;
        }
        const block = blocks[blockIndex];
        const measure = measures[blockIndex];
        if (!block || block.kind !== "paragraph") {
          continue;
        }
        if (!measure || measure.kind !== "paragraph") {
          continue;
        }
        const paragraphBlock = block;
        const paragraphMeasure = measure;
        const paragraphFragment = fragment;
        const blockPmStart = paragraphBlock.pmStart ?? 0;
        const blockPmEnd = paragraphBlock.pmEnd ?? blockPmStart;
        if (pmPosition < blockPmStart || pmPosition > blockPmEnd) {
          continue;
        }
        for (let lineIndex = paragraphFragment.fromLine;lineIndex < paragraphFragment.toLine; lineIndex++) {
          const line = paragraphMeasure.lines[lineIndex];
          if (!line) {
            continue;
          }
          const range = computeLinePmRange(paragraphBlock, line);
          if (range.pmStart === undefined || range.pmEnd === undefined) {
            continue;
          }
          if (pmPosition >= range.pmStart && pmPosition <= range.pmEnd) {
            const charOffset = pmPosToCharOffset(paragraphBlock, line, pmPosition);
            const { indentLeft, indentRight } = resolvePhysicalParagraphInlineLayout(paragraphBlock);
            const availableWidth = Math.max(0, fragment.width - indentLeft - indentRight);
            const lineOffset = measuredLineContentOffset(paragraphMeasure.lines, paragraphFragment.fromLine, lineIndex);
            const lineGeometry = resolveParagraphLineGeometryForBlock({
              fragment: paragraphFragment,
              block: paragraphBlock,
              line,
              lineTopYPx: fragment.y + lineOffset,
              isFirstLine: lineIndex === 0 && !paragraphFragment.continuesFromPrev
            });
            const x = charOffsetToX(paragraphBlock, line, charOffset, availableWidth);
            return {
              x: lineGeometry.paintStartXPx + x,
              y: fragment.y + lineOffset + pageTopY,
              height: line.lineHeight,
              pageIndex
            };
          }
        }
      }
      if (fragment.kind === "image") {
        const fragPmStart = fragment.pmStart ?? 0;
        const fragPmEnd = fragment.pmEnd ?? fragPmStart + 1;
        if (pmPosition >= fragPmStart && pmPosition <= fragPmEnd) {
          const xOffset = pmPosition === fragPmStart ? 0 : fragment.width;
          return {
            x: fragment.x + xOffset,
            y: fragment.y + pageTopY,
            height: fragment.height,
            pageIndex
          };
        }
      }
    }
  }
  return null;
}
function isMultiPageSelection(rects) {
  if (rects.length <= 1) {
    return false;
  }
  const pageIndices = new Set(rects.map((r) => r.pageIndex));
  return pageIndices.size > 1;
}
function groupRectsByPage(rects) {
  const map = new Map;
  for (const rect of rects) {
    const pageRects = map.get(rect.pageIndex) ?? [];
    pageRects.push(rect);
    map.set(rect.pageIndex, pageRects);
  }
  return map;
}
export {
  getCaretPosition,
  groupRectsByPage,
  isMultiPageSelection,
  selectionToRects
};
