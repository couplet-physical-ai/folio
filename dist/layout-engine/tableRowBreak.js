// src/layout-engine/tableRowBreak.ts
import { panic } from "better-result";
import { TEXT_DIRECTION_FLOW_BY_TOKEN } from "@stll/docx-core/model";
import { minOf } from "../utils/extremes.js";
import { collectFieldRuns } from "./fieldRuns.js";
import { measuredLineAdvance, measuredLineBaseline } from "./lineFlow.js";
import { tableCellContentBox } from "./measure/tableCellContentBox.js";
import {
  buildTableCellFloatingZones,
  getTableCellContentWidth,
  getTableCellFloatingImages
} from "./measure/tableCellFloating.js";
import {
  walkTableCellFlow
} from "./measure/tableCellFlow.js";
import {
  buildTableCellGrid,
  getTableCellBorderInsets,
  getTableCellSpacingInsetsY
} from "./measure/tableCellGrid.js";
import {
  NO_NESTED_OPENINGS,
  openedTableMeasure,
  tablePlacedCellAbove,
  tableRowsHeight
} from "./measure/tableFragmentRows.js";
import {
  isTextOutsideBand
} from "./measure/tableVisibleBand.js";
import { isEmptyParagraph } from "./paragraphSpacing.js";
import {
  isFloatingTextBoxBlock
} from "./types.js";
var BREAK_OFFSET_EPSILON = 0.01;
var mergeBreakRanges = (ranges) => {
  const merged = [];
  for (const range of ranges.toSorted((a, b) => a.top - b.top)) {
    const previous = merged.at(-1);
    if (previous && range.top < previous.bottom) {
      previous.bottom = Math.max(previous.bottom, range.bottom);
      continue;
    }
    merged.push({ ...range });
  }
  return merged;
};
var isInsideMergedRanges = (offset, ranges) => {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = low + high >> 1;
    const range = ranges[middle];
    if (!range) {
      return false;
    }
    if (offset <= range.top + BREAK_OFFSET_EPSILON) {
      high = middle - 1;
    } else if (offset >= range.bottom - BREAK_OFFSET_EPSILON) {
      low = middle + 1;
    } else {
      return true;
    }
  }
  return false;
};
var appendAll = (target, items) => {
  for (const item of items) {
    target.push(item);
  }
};
var shiftRange = (range, offset) => ({
  top: range.top + offset,
  bottom: range.bottom + offset
});
function shiftCellGeometry(geometry, offset) {
  if (offset <= 0) {
    return geometry;
  }
  return {
    bottoms: geometry.bottoms.map((bottom) => bottom + offset),
    renderedBreakHints: geometry.renderedBreakHints.map((hint) => ({
      offset: hint.offset + offset,
      lineAdvance: hint.lineAdvance
    })),
    unsafeRanges: geometry.unsafeRanges.map((range) => shiftRange(range, offset)),
    keepTogetherRanges: geometry.keepTogetherRanges.map((range) => shiftRange(range, offset)),
    suppressibleLeadingRanges: geometry.suppressibleLeadingRanges.map((range) => shiftRange(range, offset))
  };
}
var tableGeometrySource = (block, measure, opening) => ({
  block,
  measure: openedTableMeasure({ block, measure, opening }),
  grid: buildTableCellGrid(block.rows, measure.columnWidths.length)
});
function forEachRowCell({ block, measure, grid }, rowIndex, visit) {
  const sourceCells = block.rows[rowIndex]?.cells ?? [];
  const measuredCells = measure.rows[rowIndex]?.cells ?? [];
  for (const [cellIndex, measuredCell] of measuredCells.entries()) {
    const sourceCell = sourceCells[cellIndex];
    const rowSpan = sourceCell?.rowSpan ?? 1;
    const rowHeight = tableRowsHeight(measure, rowIndex, rowIndex + rowSpan);
    const spacing = getTableCellSpacingInsetsY(block.cellSpacing, rowIndex, rowSpan, block.rows.length);
    const column = sourceCell === undefined ? cellIndex : grid.sourceColumnsByCell.get(sourceCell) ?? panic("table geometry: the cell is not in the grid");
    const placedCell = { measure, rowIndex, column };
    const { contentTop, clip } = tableCellContentBox({
      cell: sourceCell,
      measuredHeight: measuredCell.height,
      boxHeight: Math.max(0, rowHeight - spacing.top - spacing.bottom),
      insets: getTableCellBorderInsets({
        grid,
        cell: sourceCell,
        rowAbove: tablePlacedCellAbove(placedCell),
        bordersSeparated: (block.cellSpacing ?? 0) > 0
      })
    });
    visit({
      cellIndex,
      cell: sourceCell,
      measure: measuredCell,
      clip: shiftBand(clip, spacing.top),
      offset: spacing.top + contentTop,
      nested: measure.opening?.nested ?? NO_NESTED_OPENINGS
    });
  }
}
function rowCellGeometries(table, rowIndex) {
  const geometries = [];
  forEachRowCell(table, rowIndex, (row) => {
    geometries.push(shiftCellGeometry(cellBreakGeometry(row.cell, row.measure, row.nested), row.offset));
  });
  return geometries;
}
function tableRowBandEnds(block) {
  const rowCount = block.rows.length;
  const ends = Array.from({ length: rowCount }, () => rowCount);
  let start = 0;
  let end = 0;
  for (let r = 0;r < rowCount; r++) {
    if (r >= end) {
      ends.fill(end, start, end);
      start = r;
      end = r + 1;
    }
    for (const cell of block.rows[r]?.cells ?? []) {
      end = Math.max(end, Math.min(rowCount, r + Math.max(1, Math.trunc(cell.rowSpan ?? 1))));
    }
  }
  ends.fill(end, start, end);
  return ends;
}
function bandCellGeometries(table, fromRow, toRow) {
  const rows = [];
  let rowTop = 0;
  for (let r = fromRow;r < toRow; r++) {
    const cells = [];
    const top = rowTop;
    forEachRowCell(table, r, (cell) => {
      cells.push(shiftCellGeometry(cellBreakGeometry(cell.cell, cell.measure, cell.nested), top + cell.offset));
    });
    rows.push(cells);
    rowTop += table.measure.rows[r]?.height ?? 0;
  }
  return rows;
}
function bandRowGeometry(block, measure, fromRow, toRow) {
  const geometry = {
    bottoms: [],
    renderedBreakHints: [],
    unsafeRanges: [],
    keepTogetherRanges: [],
    suppressibleLeadingRanges: []
  };
  if (toRow - fromRow <= 1) {
    return geometry;
  }
  let rowTop = 0;
  for (let r = fromRow;r < toRow; r++) {
    const row = block.rows[r];
    const band = {
      top: rowTop,
      bottom: rowTop + (measure.rows[r]?.height ?? 0)
    };
    geometry.bottoms.push(band.bottom);
    if (row?.heightRule === "exact" || row?.isHeader === true) {
      geometry.unsafeRanges.push(band);
    } else if (row?.cantSplit === true) {
      geometry.keepTogetherRanges.push(band);
    }
    rowTop = band.bottom;
  }
  return geometry;
}
var nestedRowKeepsTogether = (row) => row?.cantSplit === true || row?.isHeader === true;
function nestedTableBreakGeometry(table) {
  const { block, measure } = table;
  const nested = {
    bottoms: [],
    renderedBreakHints: [],
    unsafeRanges: [],
    keepTogetherRanges: [],
    suppressibleLeadingRanges: []
  };
  let rowTop = 0;
  for (let r = 0;r < measure.rows.length; r++) {
    const rowHeight = measure.rows[r]?.height ?? 0;
    const sourceRow = block.rows[r];
    if (sourceRow?.hidden !== true && rowHeight > 0) {
      const rowBand = { top: rowTop, bottom: rowTop + rowHeight };
      nested.bottoms.push(rowBand.bottom);
      if (nestedRowKeepsTogether(sourceRow)) {
        nested.keepTogetherRanges.push(rowBand);
      }
      const fixedBox = sourceRow?.heightRule === "exact";
      if (fixedBox) {
        nested.unsafeRanges.push(rowBand);
      }
      const cells = fixedBox ? [] : rowCellGeometries(table, r);
      for (const cell of cells) {
        const geometry = shiftCellGeometry(cell, rowTop);
        appendAll(nested.bottoms, geometry.bottoms);
        appendAll(nested.renderedBreakHints, geometry.renderedBreakHints);
        appendAll(nested.unsafeRanges, geometry.unsafeRanges);
        appendAll(nested.keepTogetherRanges, geometry.keepTogetherRanges);
      }
    }
    rowTop += rowHeight;
  }
  return nested;
}
function forEachPlacedCellBlock(cell, measure, nested, visit) {
  const contentWidth = getTableCellContentWidth(cell, measure);
  const floatingImages = cell !== undefined ? getTableCellFloatingImages(cell, measure, contentWidth) : [];
  const floatingZones = buildTableCellFloatingZones(floatingImages, contentWidth);
  walkTableCellFlow({
    blocks: cell?.blocks ?? [],
    measures: measure.blocks,
    gaps: measure.gaps,
    wrap: { kind: "measured", width: contentWidth },
    floatingZones
  }, (step) => {
    if (step.kind === "missing") {
      return;
    }
    const { index, block, measure: blockMeasure, placement } = step;
    if (block.kind === "paragraph" && blockMeasure.kind === "paragraph") {
      visit({
        kind: "paragraph",
        index,
        block,
        measure: blockMeasure,
        top: placement.top,
        contentTop: placement.contentTop,
        leadingSpacing: placement.leadingSpacing,
        flowBottom: step.flowBottom
      });
      return;
    }
    visit(block.kind === "table" && blockMeasure.kind === "table" ? {
      kind: "table",
      index,
      table: tableGeometrySource(block, blockMeasure, nested.get(block.id)),
      measure: blockMeasure,
      contentTop: placement.contentTop,
      contentHeight: placement.contentHeight
    } : {
      kind: "box",
      index,
      block,
      measure: blockMeasure,
      contentTop: placement.contentTop,
      contentHeight: placement.contentHeight
    });
  });
}
function tableCellNestedTables(table, rowIndex, cellIndex) {
  const tables = [];
  forEachRowCell(table, rowIndex, (row) => {
    if (row.cellIndex !== cellIndex) {
      return;
    }
    forEachPlacedCellBlock(row.cell, row.measure, row.nested, (placed) => {
      if (placed.kind === "table") {
        tables.push({
          table: placed.table,
          measure: placed.measure,
          top: row.offset + placed.contentTop
        });
      }
    });
  });
  return tables;
}
function tableCellGapAnchor({
  table,
  rowIndex,
  cellIndex,
  from
}) {
  let anchor;
  forEachRowCell(table, rowIndex, (row) => {
    if (row.cellIndex !== cellIndex) {
      return;
    }
    const direction = row.cell?.textDirection;
    const flow = direction === undefined ? "tb" : TEXT_DIRECTION_FLOW_BY_TOKEN[direction];
    if (flow !== "tb" && flow !== "tbV") {
      anchor = { kind: "end" };
      return;
    }
    const blockCount = row.cell?.blocks.length ?? 0;
    forEachPlacedCellBlock(row.cell, row.measure, row.nested, (placed) => {
      if (anchor !== undefined) {
        return;
      }
      switch (placed.kind) {
        case "paragraph": {
          let bottom = row.offset + placed.contentTop;
          for (const [line, measured] of placed.measure.lines.entries()) {
            bottom += measuredLineAdvance(measured);
            if (bottom > from + BREAK_OFFSET_EPSILON) {
              anchor = line === 0 ? { kind: "block", block: placed.index } : { kind: "line", block: placed.index, line };
              return;
            }
          }
          return;
        }
        case "box":
          if (!(placed.block.kind === "textBox" && isFloatingTextBoxBlock(placed.block)) && row.offset + placed.contentTop + placed.contentHeight > from + BREAK_OFFSET_EPSILON) {
            anchor = { kind: "block", block: placed.index };
          }
          return;
        case "table": {
          const top = row.offset + placed.contentTop;
          if (top + placed.table.measure.totalHeight <= from + BREAK_OFFSET_EPSILON) {
            return;
          }
          if (top >= from - BREAK_OFFSET_EPSILON) {
            anchor = { kind: "block", block: placed.index };
          } else if (placed.index + 1 < blockCount) {
            anchor = { kind: "block", block: placed.index + 1 };
          } else {
            anchor = { kind: "end" };
          }
          return;
        }
        default:
          panic("unhandled placed cell block");
      }
    });
  });
  return anchor ?? { kind: "end" };
}
function cellBreakGeometry(cell, measure, nested) {
  const bottoms = [];
  const renderedBreakHints = [];
  const unsafeRanges = [];
  const keepTogetherRanges = [];
  const suppressibleLeadingRanges = [];
  forEachPlacedCellBlock(cell, measure, nested, (placed) => {
    switch (placed.kind) {
      case "paragraph": {
        if (placed.leadingSpacing > 0 && isEmptyParagraph(placed.block)) {
          suppressibleLeadingRanges.push({
            top: placed.top,
            bottom: placed.contentTop
          });
        }
        let y = placed.contentTop;
        for (const line of placed.measure.lines) {
          y += line.floatSkipBefore ?? 0;
          const top = y;
          if (line.renderedPageBreakBefore === true) {
            renderedBreakHints.push({
              offset: top,
              lineAdvance: measuredLineAdvance(line)
            });
          }
          y += line.lineHeight;
          unsafeRanges.push({ top, bottom: y });
          bottoms.push(y);
        }
        bottoms.push(placed.flowBottom);
        return;
      }
      case "box": {
        const top = placed.contentTop;
        if (placed.contentHeight <= 0) {
          return;
        }
        const y = top + placed.contentHeight;
        bottoms.push(y);
        unsafeRanges.push({ top, bottom: y });
        return;
      }
      case "table": {
        const top = placed.contentTop;
        const height = placed.table.measure.totalHeight;
        if (height <= 0) {
          return;
        }
        bottoms.push(top + height);
        const geometry = shiftCellGeometry(nestedTableBreakGeometry(placed.table), top);
        appendAll(bottoms, geometry.bottoms);
        appendAll(renderedBreakHints, geometry.renderedBreakHints);
        appendAll(unsafeRanges, geometry.unsafeRanges);
        appendAll(keepTogetherRanges, geometry.keepTogetherRanges);
        return;
      }
      default:
        return panic("unhandled placed cell block");
    }
  });
  return {
    bottoms,
    renderedBreakHints,
    unsafeRanges,
    keepTogetherRanges,
    suppressibleLeadingRanges
  };
}
var shiftBand = ({ top, bottom }, by) => ({
  top: top + by,
  bottom: bottom + by
});
function tableRowFieldLines(table, rowIndex) {
  const lines = new Map;
  const fixedHeight = table.block.rows[rowIndex]?.heightRule === "exact";
  forEachRowCell(table, rowIndex, (row) => {
    collectCellFieldLines(row.cell, row.measure, row.nested, (run, cellText) => {
      if (lines.has(run)) {
        return;
      }
      const text = shiftBand(cellText, row.offset);
      lines.set(run, fixedHeight && isTextOutsideBand(row.clip, text.top, text.bottom) ? { kind: "clippedAway" } : { kind: "line", cellIndex: row.cellIndex, text });
    });
  });
  return lines;
}
function collectCellFieldLines(cell, measure, nested, into) {
  forEachPlacedCellBlock(cell, measure, nested, (placed) => {
    switch (placed.kind) {
      case "paragraph": {
        const { runs } = placed.block;
        let y = placed.contentTop;
        for (const line of placed.measure.lines) {
          const top = y + (line.floatSkipBefore ?? 0);
          y = top + line.lineHeight;
          const baseline = measuredLineBaseline(line, top);
          const text = {
            top: baseline - line.ascent,
            bottom: baseline + line.descent
          };
          for (let r = line.fromRun;r <= line.toRun; r++) {
            const run = runs[r];
            if (run?.kind === "field") {
              into(run, text);
            }
          }
        }
        return;
      }
      case "box": {
        const { block, contentTop } = placed;
        const runs = [];
        collectFieldRuns(block, runs);
        const text = {
          top: contentTop,
          bottom: contentTop + placed.contentHeight
        };
        for (const run of runs) {
          into(run, text);
        }
        return;
      }
      case "table": {
        let rowTop = placed.contentTop;
        for (const [r, nestedRow] of placed.table.measure.rows.entries()) {
          const top = rowTop;
          forEachRowCell(placed.table, r, (row) => {
            collectCellFieldLines(row.cell, row.measure, row.nested, (run, text) => into(run, shiftBand(text, top + row.offset)));
          });
          rowTop += nestedRow.height;
        }
        return;
      }
      default:
        return panic("unhandled placed cell block");
    }
  });
}
var mergeRenderedBreakHints = (hints) => {
  const merged = [];
  for (const hint of hints.sort((a, b) => a.offset - b.offset)) {
    const previous = merged.at(-1);
    if (previous && Math.abs(previous.offset - hint.offset) <= BREAK_OFFSET_EPSILON) {
      previous.lineAdvance = Math.max(previous.lineAdvance, hint.lineAdvance);
      continue;
    }
    merged.push({ ...hint });
  }
  return merged;
};
var continuationSkipForCell = ({ geometry, contentBottom }, offset) => {
  if (contentBottom <= offset + BREAK_OFFSET_EPSILON) {
    return;
  }
  const leadingRange = geometry.suppressibleLeadingRanges.find(({ top, bottom }) => top <= offset + BREAK_OFFSET_EPSILON && bottom > offset + BREAK_OFFSET_EPSILON);
  return leadingRange ? leadingRange.bottom - offset : 0;
};
var continuationSkipAfter = (cells, offset) => {
  const skips = cells.map((cell) => continuationSkipForCell(cell, offset)).filter((skip) => skip !== undefined);
  if (skips.length === 0 || skips.some((skip) => skip <= BREAK_OFFSET_EPSILON)) {
    return 0;
  }
  return minOf(skips);
};
var tableBandHeight = (info, rowIndex) => (info.rowTops[info.bandEnds[rowIndex] ?? rowIndex + 1] ?? 0) - (info.rowTops[rowIndex] ?? 0);
function tableBandRows(block, info, rowIndex) {
  const origin = info.rowTops[rowIndex] ?? 0;
  return block.rows.slice(rowIndex, info.bandEnds[rowIndex] ?? rowIndex + 1).map((row, index) => ({
    row,
    top: (info.rowTops[rowIndex + index] ?? origin) - origin,
    bottom: (info.rowTops[rowIndex + index + 1] ?? origin) - origin
  }));
}
function tableKeepNextOpeningHeight(block, measure) {
  let height = 0;
  let rowIndex = 0;
  while (rowIndex < measure.rows.length && block.rows[rowIndex]?.isHeader === true) {
    height += measure.rows[rowIndex]?.height ?? 0;
    rowIndex += 1;
  }
  const row = measure.rows[rowIndex];
  const sourceRow = block.rows[rowIndex];
  if (!row || !sourceRow) {
    return height;
  }
  const info = buildTableRowBreakInfo(block, measure);
  const breakOffsets = info.breakOffsets[rowIndex] ?? [];
  const firstBreak = breakOffsets.at(0);
  if (firstBreak === undefined) {
    return height + row.height;
  }
  const multiRow = (info.bandEnds[rowIndex] ?? rowIndex + 1) > rowIndex + 1;
  const mayBreak = breakOffsets.length > 1 && (multiRow || sourceRow.cantSplit !== true && sourceRow.heightRule !== "exact" && row.heightSource !== "minimum");
  return height + (mayBreak ? firstBreak : tableBandHeight(info, rowIndex));
}
function buildTableRowBreakInfo(block, measure) {
  return breakInfoOf(tableGeometrySource(block, measure), () => true);
}
function openingBandBreakInfo(block, measure, opening) {
  return breakInfoOf(tableGeometrySource(block, measure, opening), (fromRow, toRow) => opening.nested.size > 0 || [
    ...opening.cells,
    ...opening.cellsAbove,
    ...opening.gaps,
    ...opening.rows
  ].some(({ rowIndex }) => fromRow <= rowIndex && rowIndex < toRow));
}
function breakInfoOf(table, buildsBand) {
  const { block, measure } = table;
  const rowCount = measure.rows.length;
  const rowTops = [];
  let acc = 0;
  for (let r = 0;r < rowCount; r++) {
    rowTops.push(acc);
    acc += measure.rows[r]?.height ?? 0;
  }
  rowTops.push(acc);
  const bandEnds = tableRowBandEnds(block);
  const breakOffsets = [];
  const oversizedBreakOffsets = [];
  const renderedBreakHints = [];
  const continuationSkips = [];
  for (let r = 0;r < rowCount; r++) {
    const bandEnd = Math.min(rowCount, bandEnds[r] ?? r + 1);
    bandEnds[r] = bandEnd;
    if (r > 0 && bandEnds[r - 1] === bandEnd || !buildsBand(r, bandEnd)) {
      breakOffsets.push([]);
      oversizedBreakOffsets.push([]);
      renderedBreakHints.push([]);
      continuationSkips.push([]);
      continue;
    }
    const bandHeight = (rowTops[bandEnd] ?? 0) - (rowTops[r] ?? 0);
    const cellGeometries = bandCellGeometries(table, r, bandEnd).flat();
    const geometries = [
      ...cellGeometries,
      bandRowGeometry(block, measure, r, bandEnd)
    ];
    const offsets = new Set;
    offsets.add(bandHeight);
    for (const geometry of geometries) {
      for (const b of geometry.bottoms) {
        if (b > 0 && b < bandHeight) {
          offsets.add(b);
        }
      }
    }
    const unsafeRanges = mergeBreakRanges(geometries.flatMap((geometry) => geometry.unsafeRanges));
    const keepTogetherRanges = mergeBreakRanges(geometries.flatMap((geometry) => geometry.keepTogetherRanges));
    const lineSafeOffsets = [...offsets].filter((offset) => offset === bandHeight || !isInsideMergedRanges(offset, unsafeRanges)).sort((a, b) => a - b);
    const sortedOffsets = lineSafeOffsets.filter((offset) => offset === bandHeight || !isInsideMergedRanges(offset, keepTogetherRanges));
    breakOffsets.push(sortedOffsets);
    oversizedBreakOffsets.push(lineSafeOffsets);
    renderedBreakHints.push(mergeRenderedBreakHints(cellGeometries.flatMap((geometry) => geometry.renderedBreakHints).filter(({ offset }) => offset > BREAK_OFFSET_EPSILON && offset < bandHeight - BREAK_OFFSET_EPSILON && !isInsideMergedRanges(offset, unsafeRanges) && !isInsideMergedRanges(offset, keepTogetherRanges))));
    const continuationCells = cellGeometries.map((geometry) => {
      let contentBottom = Number.NEGATIVE_INFINITY;
      for (const range of geometry.unsafeRanges) {
        contentBottom = Math.max(contentBottom, range.bottom);
      }
      return { geometry, contentBottom };
    });
    continuationSkips.push(sortedOffsets.map((offset) => continuationSkipAfter(continuationCells, offset)));
  }
  return {
    rowTops,
    bandEnds,
    breakOffsets,
    oversizedBreakOffsets,
    renderedBreakHints,
    continuationSkips
  };
}
function bandCellLineBands(table, fromRow, toRow = fromRow + 1) {
  return bandCellGeometries(table, fromRow, toRow).map((cells) => cells.map((geometry) => mergeBreakRanges(geometry.unsafeRanges)));
}
function perCellRowCut({
  cellLines,
  bandTop,
  shownThrough,
  maxSlice
}) {
  const cut = bandTop + maxSlice;
  let finishesLine = false;
  let nextTop = cut;
  for (const lines of cellLines) {
    for (const line of lines) {
      if (line.bottom <= shownThrough + BREAK_OFFSET_EPSILON) {
        continue;
      }
      if (line.bottom <= cut + BREAK_OFFSET_EPSILON) {
        finishesLine = true;
        continue;
      }
      nextTop = Math.min(nextTop, line.top);
      break;
    }
  }
  return finishesLine && nextTop > bandTop + BREAK_OFFSET_EPSILON ? { cut, nextTop } : null;
}
function cellBandFromLines(lines, { shownThrough, cut }) {
  const shown = lines.filter(({ bottom }) => bottom > shownThrough + BREAK_OFFSET_EPSILON && bottom <= cut + BREAK_OFFSET_EPSILON);
  const first = shown.at(0);
  const last = shown.at(-1);
  return first && last ? { top: first.top, bottom: last.bottom } : { top: cut, bottom: cut };
}
function getRowContinuationSkip(info, rowIndex, offset) {
  const offsets = info.breakOffsets[rowIndex];
  const skips = info.continuationSkips[rowIndex];
  const index = offsets?.findIndex((candidate) => Math.abs(candidate - offset) <= BREAK_OFFSET_EPSILON);
  if (index === undefined || index < 0) {
    return 0;
  }
  return skips?.[index] ?? 0;
}
function snapRowBreak(info, rowIndex, fromOffset, maxSlice) {
  return snapToOffsets(info.breakOffsets[rowIndex], fromOffset, maxSlice);
}
function snapOversizedRowBreak(info, rowIndex, fromOffset, maxSlice) {
  return snapToOffsets(info.oversizedBreakOffsets[rowIndex], fromOffset, maxSlice);
}
function snapToOffsets(offsets, fromOffset, maxSlice) {
  if (!offsets || offsets.length === 0) {
    return 0;
  }
  const limit = fromOffset + maxSlice;
  let best = 0;
  for (const off of offsets) {
    if (off <= fromOffset) {
      continue;
    }
    if (off <= limit) {
      best = off - fromOffset;
    } else {
      break;
    }
  }
  return best;
}
export {
  BREAK_OFFSET_EPSILON,
  bandCellLineBands,
  buildTableRowBreakInfo,
  cellBandFromLines,
  getRowContinuationSkip,
  openingBandBreakInfo,
  perCellRowCut,
  snapOversizedRowBreak,
  snapRowBreak,
  tableBandHeight,
  tableBandRows,
  tableCellGapAnchor,
  tableCellNestedTables,
  tableGeometrySource,
  tableKeepNextOpeningHeight,
  tableRowBandEnds,
  tableRowFieldLines
};
