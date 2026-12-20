// src/layout-engine/tableLayout.ts
import { panic } from "better-result";
import { bandSkipSpaceBefore } from "./bandSkip.js";
import {
  projectedFootnoteReserveGrowth,
  RENDERED_BREAK_REFLOW_TOLERANCE_LINES
} from "./layoutFlowShared.js";
import {
  hasRaisedTableWrap,
  resolveFloatingTablePageX,
  resolveFloatingTableY
} from "./measure/floatingTablePosition.js";
import { recordTableAnchorPageY } from "./measure/pageAnchoredTable.js";
import {
  NO_NESTED_OPENINGS,
  openedTableMeasure
} from "./measure/tableFragmentRows.js";
import { resolveTableInlineOffset } from "./measure/tableInlinePlacement.js";
import { tableFragmentOpening } from "./measure/tableRowHeight.js";
import { isEmptyParagraph } from "./paragraphSpacing.js";
import {
  bandCellLineBands,
  BREAK_OFFSET_EPSILON,
  buildTableRowBreakInfo,
  cellBandFromLines,
  getRowContinuationSkip,
  openingBandBreakInfo,
  perCellRowCut,
  snapOversizedRowBreak,
  snapRowBreak,
  tableBandHeight,
  tableBandRows,
  tableGeometrySource
} from "./tableRowBreak.js";
import { tableSliceOpening } from "./tableSliceOpening.js";
function countHeaderRows(block) {
  let count = 0;
  for (const row of block.rows) {
    if (row.isHeader) {
      count++;
    } else {
      break;
    }
  }
  return count;
}
function getHeaderRowsHeight(measure, headerRowCount) {
  let height = 0;
  for (let i = 0;i < headerRowCount && i < measure.rows.length; i++) {
    height += measure.rows[i].height;
  }
  return height;
}
var tableRowStartsWithRenderedPageBreak = (block, rowIndex) => {
  const row = block.rows[rowIndex];
  const visibleCells = row?.cells.filter((cell) => cell.blocks.some((cellBlock) => cellBlock.kind !== "paragraph" || !isEmptyParagraph(cellBlock)));
  if (!visibleCells || visibleCells.length === 0) {
    return false;
  }
  const startsWithRenderedPageBreak = (cell) => {
    const firstVisibleBlock = cell.blocks.find((cellBlock) => cellBlock.kind !== "paragraph" || !isEmptyParagraph(cellBlock));
    return firstVisibleBlock?.kind === "paragraph" && firstVisibleBlock.attrs?.renderedPageBreakBefore === true;
  };
  if (row?.heightRule === "exact") {
    return startsWithRenderedPageBreak(visibleCells[0]);
  }
  return visibleCells.every(startsWithRenderedPageBreak);
};
var flowBlockHasTrackedChanges = (block) => {
  if (block.kind === "paragraph") {
    return block.runs.some((run) => {
      if (run.kind === "lineBreak") {
        return false;
      }
      return run.isInsertion || run.isDeletion;
    });
  }
  if (block.kind === "table") {
    return block.rows.some((row) => row.cells.some((cell) => cell.blocks.some(flowBlockHasTrackedChanges)));
  }
  if (block.kind === "textBox") {
    return block.content.some(flowBlockHasTrackedChanges);
  }
  return false;
};
var tableRowsHaveTrackedChanges = (block, fromRow, toRow) => block.rows.slice(fromRow, toRow).some((row) => row.cells.some((cell) => cell.blocks.some(flowBlockHasTrackedChanges)));
function layoutTable({
  block,
  measure,
  paginator,
  footnoteHeightById,
  headerGroupStart
}) {
  const rows = measure.rows;
  if (rows.length === 0) {
    return;
  }
  const breakInfo = buildTableRowBreakInfo(block, measure);
  const geometrySource = tableGeometrySource(block, measure);
  const bandEnd = (rowIndex) => breakInfo.bandEnds[rowIndex] ?? rowIndex + 1;
  const bandHeight = (rowIndex) => tableBandHeight(breakInfo, rowIndex);
  const rowFootnoteIds = block.rows.map((row) => collectTableRowFootnoteIds(row, footnoteHeightById));
  const bandFootnoteIds = (rowIndex) => [
    ...new Set(rowFootnoteIds.slice(rowIndex, bandEnd(rowIndex)).flat())
  ];
  const headerRowCount = countHeaderRows(block);
  const headerRowsHeight = getHeaderRowsHeight(measure, headerRowCount);
  const lastHeaderRow = block.rows.slice(0, headerRowCount).findLastIndex((row) => !row.hidden);
  const repeatedHeaderRowAbove = lastHeaderRow < 0 ? { kind: "opensFragment" } : { kind: "row", rowIndex: lastHeaderRow };
  const openingOf = (rowIndex, rowAbove) => {
    const shownRow = block.rows.findIndex((row, index) => index >= rowIndex && !row.hidden);
    if (rowIndex === 0 || shownRow < 0) {
      return;
    }
    const cells = (block.rows[shownRow]?.cells ?? []).map((cell) => ({
      rowIndex: shownRow,
      column: geometrySource.grid.sourceColumnsByCell.get(cell) ?? panic("table opening: the cell is not in the grid"),
      rowAbove
    }));
    return {
      cells,
      cellsAbove: [],
      gaps: [],
      nested: NO_NESTED_OPENINGS,
      rows: tableFragmentOpening({
        block,
        measure: openedTableMeasure({ block, measure, opening: undefined }),
        grid: geometrySource.grid,
        rowIndex: shownRow,
        cells,
        exactBand: "drops"
      })
    };
  };
  const openedBandHeight = (rowIndex, opening) => (opening?.rows ?? []).filter((row) => row.rowIndex >= rowIndex && row.rowIndex < bandEnd(rowIndex)).reduce((height, row) => height + row.height - (rows[row.rowIndex]?.height ?? 0), bandHeight(rowIndex));
  const bandBreakInfo = (opening) => opening === undefined ? breakInfo : openingBandBreakInfo(block, measure, opening);
  const opening = paginator.getCurrentState();
  if (headerGroupStart === "keep-together" && headerRowCount > 0 && opening.cursorY > opening.topMargin) {
    const firstBodyRow = rows[headerRowCount];
    const firstBodyHeight = bandHeight(headerRowCount);
    const canOpenWithBodyRow = firstBodyRow !== undefined && headerRowsHeight + firstBodyHeight <= opening.rawContentBottom - opening.topMargin;
    const openingRowCount = canOpenWithBodyRow ? bandEnd(headerRowCount) : headerRowCount;
    const groupHeight = headerRowsHeight + (canOpenWithBodyRow ? firstBodyHeight : 0);
    const seenNotes = new Set(opening.page.footnoteIds);
    let noteHeight = 0;
    for (const ids of rowFootnoteIds.slice(0, openingRowCount)) {
      for (const id of ids) {
        if (seenNotes.has(id)) {
          continue;
        }
        seenNotes.add(id);
        noteHeight += footnoteHeightById?.get(id) ?? 0;
      }
    }
    const available = paginator.getAvailableHeight() - Math.max(bandSkipSpaceBefore(measure, opening, opening.page), opening.trailingSpacing);
    const reserveGrowth = projectedFootnoteReserveGrowth(opening, noteHeight, paginator.footnoteSeparatorHeight);
    if (groupHeight + reserveGrowth > available) {
      paginator.forceColumnBreak();
    }
  }
  let currentRowIndex = 0;
  const computeTableX = ({
    columnIndex,
    rowIndex
  }) => {
    const x = paginator.getColumnX(columnIndex);
    return x + resolveTableInlineOffset({
      table: block,
      rowJustification: block.rows[rowIndex]?.justification,
      frameWidth: paginator.columnWidth,
      tableWidth: measure.totalWidth
    });
  };
  const getCurrentRowCapacity = (state = paginator.getCurrentState()) => state.rawContentBottom - state.topMargin;
  const canRepeatHeaders = (rowIndex, state) => headerRowCount > 0 && rowIndex >= headerRowCount && headerRowsHeight < getCurrentRowCapacity(state);
  const repeatsWithKeptGroup = headerGroupStart === "keep-together";
  const unsplittableRowFitsOnlyWithoutRepeat = (rowIndex, availableHeight) => {
    const sourceRow = block.rows[rowIndex];
    const alone = openedBandHeight(rowIndex, placementOpening(rowIndex, "opens"));
    const underHeaders = headerRowsHeight + openedBandHeight(rowIndex, placementOpening(rowIndex, "opensUnderHeaders"));
    return sourceRow !== undefined && bandEnd(rowIndex) === rowIndex + 1 && (sourceRow.cantSplit === true || sourceRow.heightRule === "exact") && alone <= availableHeight && underHeaders > availableHeight;
  };
  const priorTableRowsOf = (rowIndex, state = paginator.getCurrentState()) => {
    let nextRow = rowIndex;
    let nextTop = state.cursorY;
    for (const previous of state.page.fragments.toReversed()) {
      if (previous.kind !== "table" || previous.blockId !== block.id || previous.toRow !== nextRow || previous.x !== computeTableX({
        columnIndex: state.columnIndex,
        rowIndex: previous.fromRow
      }) || previous.y + previous.height !== nextTop) {
        return "none";
      }
      if (block.rows.slice(previous.fromRow, previous.toRow).some((row) => !row.hidden)) {
        return "rows";
      }
      if ((previous.headerRowCount ?? 0) > 0) {
        return "headers";
      }
      nextRow = previous.fromRow;
      nextTop = previous.y;
    }
    return "none";
  };
  const shouldRepeatHeaderRows = (rowIndex, consumed, state = paginator.getCurrentState()) => canRepeatHeaders(rowIndex, state) && !(consumed === 0 && priorTableRowsOf(rowIndex, state) !== "none");
  const placementStartOf = ({
    rowIndex,
    state,
    repeatsHeaders
  }) => {
    const prior = priorTableRowsOf(rowIndex, state);
    if (prior !== "none" && repeatsHeaders) {
      return panic("header rows repeat only where a table placement opens");
    }
    switch (prior) {
      case "none":
        return repeatsHeaders ? "opensUnderHeaders" : "opens";
      case "headers":
        return "opensUnderHeaders";
      case "rows":
        return "inFlow";
      default:
        return panic("unhandled prior table rows");
    }
  };
  const placementOpening = (rowIndex, start) => {
    switch (start) {
      case "inFlow":
        return;
      case "opens":
        return openingOf(rowIndex, { kind: "opensFragment" });
      case "opensUnderHeaders":
        return openingOf(rowIndex, repeatedHeaderRowAbove);
      default:
        return panic("unhandled table placement start");
    }
  };
  const currentOpenedBandHeight = (rowIndex, state = paginator.getCurrentState()) => openedBandHeight(rowIndex, placementOpening(rowIndex, placementStartOf({
    rowIndex,
    state,
    repeatsHeaders: shouldRepeatHeaderRows(rowIndex, 0, state)
  })));
  const rowOpensFlowRegion = (rowIndex, state) => {
    if (state.cursorY === state.topMargin) {
      return true;
    }
    const previous = state.page.fragments.at(-1);
    return rowIndex > 0 && rowIndex <= headerRowCount && previous?.kind === "table" && previous.blockId === block.id && previous.fromRow === 0 && previous.toRow === rowIndex && previous.y === state.topMargin && previous.y + previous.height === state.cursorY;
  };
  const bandCellLines = (rowIndex) => bandCellLineBands(geometrySource, rowIndex, bandEnd(rowIndex)).flat();
  const canSplitRow = (rowIndex, state = paginator.getCurrentState()) => {
    const row = rows[rowIndex];
    const sourceRow = block.rows[rowIndex];
    const end = bandEnd(rowIndex);
    const multiRow = end > rowIndex + 1;
    if (!row || !sourceRow || !multiRow && sourceRow.heightRule === "exact" || block.rows.slice(rowIndex, end).some((bandRow) => bandRow.isHeader)) {
      return false;
    }
    if ((breakInfo.oversizedBreakOffsets[rowIndex]?.length ?? 0) <= 1 && !bandCellLines(rowIndex).some((lines) => lines.length > 1)) {
      return false;
    }
    const freshRepeats = canRepeatHeaders(rowIndex, state);
    const freshHeaderOverhead = freshRepeats ? headerRowsHeight : 0;
    const height = currentOpenedBandHeight(rowIndex, state);
    const requiredHeight = openedBandHeight(rowIndex, placementOpening(rowIndex, freshRepeats ? "opensUnderHeaders" : "opens")) + freshHeaderOverhead;
    const oversized = requiredHeight > getCurrentRowCapacity(state);
    if (!multiRow && sourceRow.cantSplit) {
      return height > getCurrentRowCapacity(state) && rowOpensFlowRegion(rowIndex, state);
    }
    if (!multiRow && row.heightSource === "minimum" && !oversized) {
      return false;
    }
    if (!oversized && (state.footnoteHeight > 0 || bandFootnoteIds(rowIndex).length > 0)) {
      return false;
    }
    const currentHeaderOverhead = shouldRepeatHeaderRows(rowIndex, 0, state) ? headerRowsHeight : 0;
    const currentAvailableHeight = paginator.getAvailableHeight() - currentHeaderOverhead - state.trailingSpacing;
    return oversized || height > currentAvailableHeight;
  };
  const bandCellBands = (source, rowIndex, band) => bandCellLineBands(source, rowIndex, bandEnd(rowIndex)).map((cells) => cells.map((lines) => cellBandFromLines(lines, band)));
  while (currentRowIndex < rows.length) {
    const rowState = paginator.getCurrentState();
    const rowHeaderOverhead = shouldRepeatHeaderRows(currentRowIndex, 0, rowState) ? headerRowsHeight : 0;
    const rowAvailableHeight = paginator.getAvailableHeight() - rowHeaderOverhead - rowState.trailingSpacing;
    const rowStartsFreshPage = rowState.cursorY === rowState.topMargin && rowState.page.fragments.length === 0;
    if (!rowStartsFreshPage && tableRowStartsWithRenderedPageBreak(block, currentRowIndex) && !tableRowsHaveTrackedChanges(block, currentRowIndex, bandEnd(currentRowIndex)) && currentOpenedBandHeight(currentRowIndex, rowState) > rowAvailableHeight) {
      paginator.forcePageBreak();
      continue;
    }
    if (canSplitRow(currentRowIndex)) {
      const bandStart = currentRowIndex;
      const splitEnd = bandEnd(bandStart);
      const bandLayoutOf = (placed) => {
        const info = bandBreakInfo(placed);
        return {
          info,
          source: placed === undefined ? geometrySource : tableGeometrySource(block, measure, placed),
          height: tableBandHeight(info, bandStart),
          rows: tableBandRows(block, info, bandStart),
          renderedBreakHints: tableRowsHaveTrackedChanges(block, bandStart, splitEnd) ? [] : info.renderedBreakHints[bandStart] ?? []
        };
      };
      const bandStartIn = (state) => placementStartOf({
        rowIndex: bandStart,
        state,
        repeatsHeaders: shouldRepeatHeaderRows(bandStart, 0, state)
      });
      let bandPlacementStart = bandStartIn(paginator.getCurrentState());
      let bandOpening = placementOpening(bandStart, bandPlacementStart);
      let band = bandLayoutOf(bandOpening);
      let openingBeforeCut = bandOpening;
      const innerRowAt = (offset, rule) => band.rows.length > 1 ? band.rows.find(({ row, top, bottom }) => rule(row) && top < offset - BREAK_OFFSET_EPSILON && offset < bottom - BREAK_OFFSET_EPSILON) : undefined;
      let consumed = 0;
      let shownThrough = 0;
      let shown = "throughCut";
      let notedThrough = 0;
      const rowNotesFrom = (from, to, onPage) => {
        const ids = [];
        let height = 0;
        band.rows.forEach(({ top }, index) => {
          if (top < from - BREAK_OFFSET_EPSILON || top >= to - BREAK_OFFSET_EPSILON) {
            return;
          }
          for (const id of rowFootnoteIds[bandStart + index] ?? []) {
            if (!onPage.has(id) && !ids.includes(id)) {
              ids.push(id);
              height += footnoteHeightById?.get(id) ?? 0;
            }
          }
        });
        return { ids, height };
      };
      let passedHints = { after: 0, count: 0 };
      const renderedBreakHintAhead = () => band.renderedBreakHints.filter(({ offset }) => offset > consumed).at(passedHints.after === consumed ? passedHints.count : 0);
      const advanceAfterNaturalFlowBreak = (previousPageNumber) => {
        if (paginator.getCurrentState().page.number > previousPageNumber) {
          passedHints = {
            after: consumed,
            count: passedHints.after === consumed ? passedHints.count + 1 : 1
          };
        }
      };
      while (consumed < band.height) {
        const sliceState = paginator.getCurrentState();
        const repeatHeaderRows = shouldRepeatHeaderRows(currentRowIndex, consumed, sliceState);
        if (consumed === 0) {
          const start = bandStartIn(sliceState);
          if (start !== bandPlacementStart) {
            bandPlacementStart = start;
            bandOpening = placementOpening(bandStart, start);
            band = bandLayoutOf(bandOpening);
          }
        } else {
          const sliceOpening = tableSliceOpening({
            measure,
            before: openingBeforeCut,
            band: bandLayoutOf(openingBeforeCut),
            bandStart,
            nextTop: consumed,
            shownThrough,
            shown,
            rowAbove: repeatHeaderRows ? repeatedHeaderRowAbove : { kind: "opensFragment" }
          });
          if (sliceOpening !== bandOpening) {
            bandOpening = sliceOpening;
            band = bandLayoutOf(sliceOpening);
          }
        }
        const headerOverhead = repeatHeaderRows ? headerRowsHeight : 0;
        const isFreshPage = sliceState.cursorY === sliceState.topMargin && sliceState.page.fragments.length === 0;
        const regionAvail = paginator.getAvailableHeight() - headerOverhead - (consumed === 0 ? sliceState.trailingSpacing : 0);
        const pageNotes = new Set(sliceState.page.footnoteIds ?? []);
        const regionNotes = rowNotesFrom(notedThrough, consumed + regionAvail, pageNotes);
        const noteGrowth = regionNotes.height > 0 ? projectedFootnoteReserveGrowth(sliceState, regionNotes.height, paginator.footnoteSeparatorHeight) : 0;
        const sliceAvail = isFreshPage && regionAvail - noteGrowth <= 0 ? regionAvail : regionAvail - noteGrowth;
        let slice = snapRowBreak(band.info, currentRowIndex, consumed, sliceAvail);
        let forceRenderedPageBreak = false;
        let perCellCut = null;
        let clippedThrough;
        const cellCutFrom = {
          cellLines: bandCellLineBands(band.source, bandStart, splitEnd).flat(),
          bandTop: consumed,
          shownThrough: Math.max(shownThrough, consumed)
        };
        const sliceEnd = consumed + sliceAvail;
        if (splitEnd === bandStart + 1 && rows[bandStart]?.heightSource === "minimum" && sliceAvail > 0 && cellCutFrom.cellLines.every((lines) => lines.every((line) => line.bottom <= sliceEnd + BREAK_OFFSET_EPSILON))) {
          slice = Math.min(sliceAvail, band.height - consumed);
        }
        if (slice <= 0) {
          if (!isFreshPage) {
            const previousPageNumber = sliceState.page.number;
            paginator.forceColumnBreak();
            advanceAfterNaturalFlowBreak(previousPageNumber);
            continue;
          }
          slice = snapOversizedRowBreak(band.info, currentRowIndex, consumed, sliceAvail);
          const keptRow = innerRowAt(consumed + slice, (row) => row.cantSplit === true);
          if (keptRow && keptRow.bottom - keptRow.top <= sliceAvail) {
            for (const edge of [keptRow.bottom, keptRow.top]) {
              if (edge <= consumed + BREAK_OFFSET_EPSILON || edge - consumed > sliceAvail) {
                continue;
              }
              const cutPlan = perCellRowCut({
                ...cellCutFrom,
                maxSlice: edge - consumed
              });
              if (cutPlan) {
                slice = edge - consumed;
                perCellCut = cutPlan;
                break;
              }
            }
          }
          if (slice <= 0) {
            const from = consumed;
            const next = band.info.oversizedBreakOffsets[currentRowIndex]?.find((o) => o > from);
            slice = (next ?? band.height) - consumed;
            const fixedRow = innerRowAt(consumed + sliceAvail, (row) => row.heightRule === "exact");
            if (slice > sliceAvail && fixedRow) {
              slice = sliceAvail;
              clippedThrough = fixedRow.bottom;
            } else if (slice > sliceAvail) {
              const cutPlan = perCellRowCut({
                ...cellCutFrom,
                maxSlice: sliceAvail
              });
              if (cutPlan) {
                slice = sliceAvail;
                perCellCut = cutPlan;
              }
            }
          }
        }
        const renderedBreakHint = renderedBreakHintAhead();
        if (!perCellCut && renderedBreakHint && renderedBreakHint.offset <= consumed + slice && sliceAvail - (renderedBreakHint.offset - consumed) <= renderedBreakHint.lineAdvance * RENDERED_BREAK_REFLOW_TOLERANCE_LINES) {
          slice = renderedBreakHint.offset - consumed;
          forceRenderedPageBreak = true;
        }
        const endOffset = consumed + slice;
        const sliceBottom = Math.abs(band.height - endOffset) <= BREAK_OFFSET_EPSILON ? band.height : endOffset;
        const continuationSkip = sliceBottom < band.height ? getRowContinuationSkip(band.info, currentRowIndex, sliceBottom) : 0;
        const nextConsumed = clippedThrough ?? (perCellCut ? perCellCut.nextTop : Math.min(band.height, sliceBottom + continuationSkip));
        const reachesRowEnd = nextConsumed >= band.height;
        const moreAfter = !reachesRowEnd || splitEnd < rows.length;
        const fragmentHeight = headerOverhead + slice;
        const sliceFragment = {
          kind: "table",
          blockId: block.id,
          x: computeTableX({
            columnIndex: sliceState.columnIndex,
            rowIndex: currentRowIndex
          }),
          y: 0,
          width: measure.totalWidth,
          height: fragmentHeight,
          fromRow: currentRowIndex,
          toRow: splitEnd,
          ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
          ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {},
          ...consumed > 0 || shownThrough > 0 || currentRowIndex > 0 ? { continuesFromPrev: true } : {},
          ...moreAfter ? { continuesOnNext: true } : {},
          ...repeatHeaderRows ? { headerRowCount } : {},
          ...consumed > 0 ? { topClip: consumed } : {},
          ...sliceBottom >= band.height ? {} : { bottomClip: sliceBottom },
          ...perCellCut || shownThrough > consumed ? {
            cellLineBand: {
              shownThrough,
              cut: sliceBottom,
              rows: bandCellBands(band.source, currentRowIndex, {
                shownThrough,
                cut: sliceBottom
              })
            }
          } : {},
          ...block.sdtGroups ? { sdtGroups: block.sdtGroups } : {},
          ...bandOpening ? { opening: bandOpening } : {}
        };
        const sliceNotes = rowNotesFrom(notedThrough, sliceBottom, pageNotes);
        if (sliceNotes.height > 0) {
          paginator.addFootnoteHeight(sliceNotes.height, sliceNotes.ids);
        }
        notedThrough = sliceBottom;
        const sliceResult = paginator.addFragment(sliceFragment, fragmentHeight, 0, 0);
        sliceFragment.y = sliceResult.y;
        sliceFragment.x = computeTableX({
          columnIndex: sliceResult.state.columnIndex,
          rowIndex: currentRowIndex
        });
        consumed = nextConsumed;
        shownThrough = perCellCut ? perCellCut.cut : consumed;
        shown = sliceFragment.cellLineBand === undefined ? "throughCut" : "wholeLines";
        openingBeforeCut = bandOpening;
        if (consumed < band.height) {
          if (forceRenderedPageBreak) {
            paginator.forcePageBreak();
          } else {
            const previousPageNumber = paginator.getCurrentState().page.number;
            paginator.forceColumnBreak();
            advanceAfterNaturalFlowBreak(previousPageNumber);
          }
        }
      }
      currentRowIndex = splitEnd;
      continue;
    }
    const state = paginator.getCurrentState();
    const rawAvailableHeight = paginator.getAvailableHeight();
    const isFirstFragment = currentRowIndex === 0;
    const bandSkip = isFirstFragment ? bandSkipSpaceBefore(measure, state, opening.page) : 0;
    const pendingSpacing = isFirstFragment ? Math.max(bandSkip, state.trailingSpacing) : 0;
    const availableHeight = rawAvailableHeight - pendingSpacing;
    const repeatYieldsToWholeRow = repeatsWithKeptGroup && state.cursorY === state.topMargin && state.page.fragments.length === 0 && unsplittableRowFitsOnlyWithoutRepeat(currentRowIndex, availableHeight);
    const repeatHeaderRowsForNormalFragment = !repeatYieldsToWholeRow && shouldRepeatHeaderRows(currentRowIndex, 0, state);
    const normalHeaderOverhead = repeatHeaderRowsForNormalFragment ? headerRowsHeight : 0;
    let rowsHeight = 0;
    let fittingRows = 0;
    let exactRowBottomClip;
    const pageFootnoteIds = new Set(state.page.footnoteIds ?? []);
    const fragmentFootnoteIds = [];
    let fragmentFootnoteHeight = 0;
    let retryOnNextFlowRegion = false;
    const fragmentX = computeTableX({
      columnIndex: state.columnIndex,
      rowIndex: currentRowIndex
    });
    const openingRow = placementOpening(currentRowIndex, placementStartOf({
      rowIndex: currentRowIndex,
      state,
      repeatsHeaders: repeatHeaderRowsForNormalFragment
    }));
    for (let j = currentRowIndex;j < rows.length; j = bandEnd(j)) {
      if (j > currentRowIndex && computeTableX({ columnIndex: state.columnIndex, rowIndex: j }) !== fragmentX) {
        break;
      }
      const bandRowCount = bandEnd(j) - j;
      const rowHeight = openedBandHeight(j, openingRow);
      const currentRowFootnoteIds = bandFootnoteIds(j);
      const fragmentFootnoteCountBeforeRow = fragmentFootnoteIds.length;
      let rowFootnoteHeight = 0;
      for (const id of currentRowFootnoteIds) {
        if (pageFootnoteIds.has(id) || fragmentFootnoteIds.includes(id)) {
          continue;
        }
        fragmentFootnoteIds.push(id);
        rowFootnoteHeight += footnoteHeightById?.get(id) ?? 0;
      }
      const candidateFootnoteHeight = fragmentFootnoteHeight + rowFootnoteHeight;
      const footnoteGrowth = projectedFootnoteReserveGrowth(state, candidateFootnoteHeight, paginator.footnoteSeparatorHeight);
      const totalWithRow = rowsHeight + rowHeight + normalHeaderOverhead + footnoteGrowth;
      if (totalWithRow <= availableHeight) {
        rowsHeight += rowHeight;
        fragmentFootnoteHeight += rowFootnoteHeight;
        fittingRows += bandRowCount;
      } else if (fittingRows === 0) {
        const isFreshFlowRegion = state.cursorY === state.topMargin && state.page.fragments.length === 0;
        if (isFreshFlowRegion) {
          const exactRowClip = bandRowCount === 1 && block.rows[j]?.heightRule === "exact" && rowHeight + normalHeaderOverhead + footnoteGrowth > availableHeight;
          const rowBand = exactRowClip ? Math.max(0, availableHeight - normalHeaderOverhead - footnoteGrowth) : rowHeight;
          rowsHeight += rowBand;
          if (exactRowClip) {
            exactRowBottomClip = rowBand;
          }
          fragmentFootnoteHeight += rowFootnoteHeight;
          fittingRows += bandRowCount;
          break;
        }
        fragmentFootnoteIds.splice(fragmentFootnoteCountBeforeRow);
        paginator.forceColumnBreak();
        retryOnNextFlowRegion = true;
        break;
      } else {
        fragmentFootnoteIds.splice(fragmentFootnoteCountBeforeRow);
        break;
      }
    }
    if (retryOnNextFlowRegion) {
      continue;
    }
    const fragmentHeight = rowsHeight + normalHeaderOverhead;
    const isLastFragment = currentRowIndex + fittingRows >= rows.length;
    const desiredX = fragmentX;
    const fragment = {
      kind: "table",
      blockId: block.id,
      x: desiredX,
      y: 0,
      width: measure.totalWidth,
      height: fragmentHeight,
      fromRow: currentRowIndex,
      toRow: currentRowIndex + fittingRows,
      ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
      ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {},
      ...!isFirstFragment ? { continuesFromPrev: true } : {},
      ...!isLastFragment ? { continuesOnNext: true } : {},
      ...repeatHeaderRowsForNormalFragment ? { headerRowCount } : {},
      ...openingRow ? { opening: openingRow } : {},
      ...exactRowBottomClip !== undefined ? { bottomClip: exactRowBottomClip } : {},
      ...block.sdtGroups ? { sdtGroups: block.sdtGroups } : {}
    };
    if (fragmentFootnoteHeight > 0) {
      paginator.addFootnoteHeight(fragmentFootnoteHeight, fragmentFootnoteIds);
    }
    const result = paginator.addFragment(fragment, fragmentHeight, bandSkip, 0);
    fragment.y = result.y;
    fragment.x = desiredX;
    currentRowIndex += fittingRows;
    if (currentRowIndex < rows.length) {
      if (canSplitRow(currentRowIndex)) {
        const nextState = paginator.getCurrentState();
        const nextRepeatsHeaders = shouldRepeatHeaderRows(currentRowIndex, 0, nextState);
        const nextHeaderOverhead = nextRepeatsHeaders ? headerRowsHeight : 0;
        const nextSliceAvail = paginator.getAvailableHeight() - nextHeaderOverhead - nextState.trailingSpacing;
        const nextOpening = placementOpening(currentRowIndex, placementStartOf({
          rowIndex: currentRowIndex,
          state: nextState,
          repeatsHeaders: nextRepeatsHeaders
        }));
        if (snapRowBreak(bandBreakInfo(nextOpening), currentRowIndex, 0, nextSliceAvail) > 0) {
          continue;
        }
      }
      const nextState = paginator.getCurrentState();
      const nextRowHeight = currentOpenedBandHeight(currentRowIndex, nextState) + (shouldRepeatHeaderRows(currentRowIndex, 0, nextState) ? headerRowsHeight : 0);
      paginator.ensureFits(nextRowHeight);
    }
  }
}
function collectTableRowFootnoteIds(row, footnoteHeightById) {
  if (!row || !footnoteHeightById || row.hidden) {
    return [];
  }
  const ids = [];
  const walk = (blocks) => {
    for (const block of blocks) {
      if (block.kind === "paragraph") {
        for (const run of block.runs) {
          if (run.kind === "text" && run.footnoteRefId !== undefined && footnoteHeightById.has(run.footnoteRefId) && !ids.includes(run.footnoteRefId)) {
            ids.push(run.footnoteRefId);
          }
        }
        continue;
      }
      if (block.kind === "table") {
        for (const nestedRow of block.rows) {
          if (nestedRow.hidden) {
            continue;
          }
          for (const cell of nestedRow.cells) {
            walk(cell.blocks);
          }
        }
        continue;
      }
      if (block.kind === "textBox") {
        walk(block.content);
      }
    }
  };
  for (const cell of row.cells) {
    walk(cell.blocks);
  }
  return ids;
}
function layoutFloatingTable(block, measure, paginator) {
  const anchorState = paginator.getCurrentState();
  const floating = block.floating;
  const tableWidth = measure.totalWidth;
  const tableHeight = measure.totalHeight;
  if (floating?.vertAnchor === "text") {
    anchorState.cursorY += anchorState.trailingSpacing;
    anchorState.trailingSpacing = 0;
  }
  const vertical = resolveFloatingTableY({
    anchor: floating,
    tableHeight,
    pageHeight: anchorState.page.size.h,
    marginTop: anchorState.page.margins.top,
    marginBottom: anchorState.page.margins.bottom
  });
  let state = anchorState;
  if (!vertical) {
    state = paginator.ensureFits(tableHeight);
  } else if (floating?.vertAnchor === "text" && vertical.frame === "anchor" && vertical.top >= 0 && !hasRaisedTableWrap(block)) {
    const extent = vertical.top + tableHeight;
    if (anchorState.cursorY + extent > anchorState.page.size.h && extent <= paginator.getContentHeight()) {
      state = paginator.ensureFits(extent);
    }
  }
  const { page } = state;
  const { margins } = page;
  let x = paginator.getColumnX(state.columnIndex);
  if (floating) {
    x = resolveFloatingTablePageX({
      anchor: floating,
      table: block,
      tableWidth,
      marginWidth: page.size.w - margins.left - margins.right,
      pageNumber: page.number,
      pageWidth: page.size.w,
      marginLeft: margins.left,
      textFrameWidth: paginator.columnWidth,
      textFrameLeft: paginator.getColumnX(state.columnIndex)
    });
  }
  const y = vertical ? vertical.top + (vertical.frame === "anchor" ? state.cursorY : 0) : state.cursorY;
  const fragment = {
    kind: "table",
    blockId: block.id,
    x,
    y,
    width: tableWidth,
    height: tableHeight,
    fromRow: 0,
    toRow: block.rows.length,
    ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
    ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {},
    isFloating: true,
    ...block.sdtGroups ? { sdtGroups: block.sdtGroups } : {}
  };
  if (vertical?.frame === "page") {
    recordTableAnchorPageY(fragment, anchorState.cursorY + anchorState.trailingSpacing);
  }
  paginator.addUnflowedFragment(fragment);
}
export {
  getHeaderRowsHeight,
  layoutFloatingTable,
  layoutTable
};
