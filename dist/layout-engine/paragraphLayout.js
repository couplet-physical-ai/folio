// src/layout-engine/paragraphLayout.ts
import {
  lineBorderAdvance
} from "../utils/paragraphGrouping.js";
import { hasKeepLines } from "./keep-together.js";
import {
  projectedFootnoteReserveGrowth,
  RENDERED_BREAK_REFLOW_TOLERANCE_LINES
} from "./layoutFlowShared.js";
import { measuredLineAdvance, measuredLineRangeHeight } from "./lineFlow.js";
import { getParagraphFragmentPmRange } from "./paragraphFragmentRange.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore
} from "./paragraphSpacing.js";
function trailingLeading(line, noteHeight) {
  return noteHeight === 0 && line.textHeight !== undefined ? Math.max(0, line.lineHeight - line.textHeight) : 0;
}
function hasWidowControl(block) {
  return block.attrs?.widowControl !== false;
}
function getLineFootnoteRefs(block, fromRun, toRun, fnHeights) {
  if (!fnHeights) {
    return { ids: [], height: 0 };
  }
  const ids = [];
  let height = 0;
  for (let r = fromRun;r <= toRun; r++) {
    const run = block.runs[r];
    if (!run || run.kind !== "text") {
      continue;
    }
    const id = run.footnoteRefId;
    if (id === undefined) {
      continue;
    }
    const h = fnHeights.get(id);
    if (h !== undefined) {
      ids.push(id);
      height += h;
    }
  }
  return { ids, height };
}
function lineFootnoteHeadDemand(ids, fnHeights, headHeights) {
  let demand = 0;
  for (const [index, id] of ids.entries()) {
    const full = fnHeights?.get(id) ?? 0;
    demand += index === ids.length - 1 ? Math.min(full, headHeights.get(id) ?? full) : full;
  }
  return demand;
}
function layoutParagraph({
  borders,
  block,
  measure,
  paginator,
  contentWidth,
  footnoteHeightById,
  footnoteHeadHeightById,
  keepNextTailLines = 0,
  suppressSpaceBefore
}) {
  const lines = measure.lines;
  if (lines.length === 0) {
    const spaceBefore = suppressSpaceBefore ? 0 : getParagraphSpacingBefore(block);
    const spaceAfter = getParagraphSpacingAfter(block);
    const state = paginator.getCurrentState();
    const fragment = {
      kind: "paragraph",
      ...borders.group ? { borderGroup: borders.group } : {},
      ...block.attrs?.suppressEmptyParagraphHeight === true ? { paginationRole: "empty-carrier" } : {},
      blockId: block.id,
      x: paginator.getColumnX(state.columnIndex),
      y: state.cursorY + spaceBefore,
      width: contentWidth,
      height: 0,
      fromLine: 0,
      toLine: 0,
      ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
      ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {},
      ...block.sdtGroups ? { sdtGroups: block.sdtGroups } : {}
    };
    fragment.y = paginator.addFragment(fragment, borders.top + borders.bottom, spaceBefore, spaceAfter).y + borders.top;
    return;
  }
  const spaceBefore = suppressSpaceBefore ? 0 : getParagraphSpacingBefore(block);
  const spaceAfter = getParagraphSpacingAfter(block);
  let keepLinesDemand;
  if (lines.length > 1 && hasKeepLines(block)) {
    let footnoteHeight = 0;
    for (const line of lines) {
      footnoteHeight += getLineFootnoteRefs(block, line.fromRun, line.toRun, footnoteHeightById).height;
    }
    keepLinesDemand = {
      linesHeight: borders.top + borders.bottom + measuredLineRangeHeight(lines, 0, lines.length) - trailingLeading(lines.at(-1), footnoteHeight),
      footnoteHeight
    };
  }
  let keepLinesMoveAttempted = false;
  const keepNextBreakLine = keepNextTailLines > 0 && keepNextTailLines < lines.length ? lines.length - keepNextTailLines : lines.length;
  const keepNextTailRegion = paginator.getCurrentState();
  const keepNextTailColumn = keepNextTailRegion.columnIndex;
  let currentLineIndex = 0;
  while (currentLineIndex < lines.length) {
    const state = paginator.getCurrentState();
    const availableHeight = paginator.getAvailableHeight();
    const currentLine = lines.at(currentLineIndex);
    const markerAlreadySatisfied = state.columnIndex === 0 && state.cursorY === state.topMargin && state.page.fragments.length === 0;
    if (currentLine?.renderedPageBreakBefore === true && !markerAlreadySatisfied && availableHeight <= measuredLineAdvance(currentLine) * RENDERED_BREAK_REFLOW_TOLERANCE_LINES) {
      paginator.forcePageBreak();
      continue;
    }
    if (currentLineIndex === 0 && (state.trailingSpacing > 0 || borders.top > 0 || lines.length === 1 && borders.bottom > 0) && state.cursorY !== state.topMargin && !paginator.isAtFreshColumnRegion()) {
      const firstLine = lines[0];
      const firstLineRefs = getLineFootnoteRefs(block, firstLine.fromRun, firstLine.toRun, footnoteHeightById);
      const firstLineDemand = footnoteHeadHeightById === undefined ? firstLineRefs.height : lineFootnoteHeadDemand(firstLineRefs.ids, footnoteHeightById, footnoteHeadHeightById);
      const firstLineHeight = lineBorderAdvance(borders, 0, lines.length) + measuredLineAdvance(firstLine) - trailingLeading(firstLine, firstLineRefs.height) + projectedFootnoteReserveGrowth(state, firstLineDemand, paginator.footnoteSeparatorHeight);
      const collapsedLead = collapseParagraphSpacing({
        before: spaceBefore,
        after: state.trailingSpacing
      });
      const columnCapacity = state.contentBottom - state.topMargin;
      if (collapsedLead + firstLineHeight > availableHeight && spaceBefore + firstLineHeight <= columnCapacity) {
        paginator.ensureFits({
          requiredHeight: collapsedLead + firstLineHeight,
          freshColumnHeight: firstLineHeight
        });
        continue;
      }
    }
    if (keepLinesDemand !== undefined && !keepLinesMoveAttempted && currentLineIndex === 0 && state.cursorY !== state.topMargin) {
      const wholeHeight = keepLinesDemand.linesHeight + projectedFootnoteReserveGrowth(state, keepLinesDemand.footnoteHeight, paginator.footnoteSeparatorHeight);
      const collapsedLead = collapseParagraphSpacing({
        before: spaceBefore,
        after: state.trailingSpacing
      });
      const columnCapacity = state.contentBottom - state.topMargin;
      if (collapsedLead + wholeHeight > availableHeight && spaceBefore + wholeHeight <= columnCapacity) {
        keepLinesMoveAttempted = true;
        paginator.ensureFits({
          requiredHeight: collapsedLead + wholeHeight,
          freshColumnHeight: wholeHeight
        });
        continue;
      }
    }
    let linesHeight = 0;
    let linesFnHeight = 0;
    const linesFnIds = [];
    let fittingLines = 0;
    let forcePageBreakAfterFragment = false;
    let keepNextTailBreak = false;
    let noteFillsPage;
    let firstFragmentSpaceBefore = 0;
    if (currentLineIndex === 0 && !paginator.isAtFreshColumnRegion()) {
      firstFragmentSpaceBefore = collapseParagraphSpacing({
        before: spaceBefore,
        after: state.trailingSpacing
      });
    }
    for (let j = currentLineIndex;j < lines.length; j++) {
      const line = lines[j];
      const lineAdvance = measuredLineAdvance(line);
      if (currentLineIndex === 0 && j === keepNextBreakLine && state.page === keepNextTailRegion.page && state.columnIndex === keepNextTailColumn) {
        keepNextTailBreak = true;
        break;
      }
      if (j > currentLineIndex && line.renderedPageBreakBefore === true && availableHeight - (linesHeight + firstFragmentSpaceBefore + linesFnHeight) <= lineAdvance * RENDERED_BREAK_REFLOW_TOLERANCE_LINES) {
        forcePageBreakAfterFragment = true;
        break;
      }
      const lineRefs = getLineFootnoteRefs(block, line.fromRun, line.toRun, footnoteHeightById);
      const totalWithLine = linesHeight + lineAdvance + lineBorderAdvance(borders, j, lines.length);
      const footnoteGrowth = projectedFootnoteReserveGrowth(state, linesFnHeight + lineRefs.height, paginator.footnoteSeparatorHeight);
      const withSpacing = totalWithLine + firstFragmentSpaceBefore + footnoteGrowth;
      if (withSpacing > availableHeight && footnoteGrowth === 0 && lineRefs.ids.length === 0 && withSpacing - trailingLeading(line, linesFnHeight + lineRefs.height) <= availableHeight) {
        linesHeight = availableHeight - firstFragmentSpaceBefore;
        fittingLines++;
        break;
      }
      if (withSpacing > availableHeight && footnoteHeadHeightById !== undefined && lineRefs.ids.length > 0 && (state.page.columns?.count ?? 1) <= 1) {
        const headDemand = linesFnHeight + lineFootnoteHeadDemand(lineRefs.ids, footnoteHeightById, footnoteHeadHeightById);
        const headGrowth = projectedFootnoteReserveGrowth(state, headDemand, paginator.footnoteSeparatorHeight);
        if (totalWithLine + firstFragmentSpaceBefore + headGrowth <= availableHeight) {
          noteFillsPage = { fullDemand: linesFnHeight + lineRefs.height };
          linesHeight = totalWithLine;
          linesFnHeight = headDemand;
          for (const id of lineRefs.ids) {
            linesFnIds.push(id);
          }
          fittingLines++;
          break;
        }
      }
      if (withSpacing <= availableHeight || fittingLines === 0) {
        linesHeight = totalWithLine;
        linesFnHeight += lineRefs.height;
        for (const id of lineRefs.ids) {
          linesFnIds.push(id);
        }
        fittingLines++;
      } else {
        break;
      }
    }
    let forceBreakAfterFragment = keepNextTailBreak;
    if (hasWidowControl(block) && !forcePageBreakAfterFragment && currentLineIndex === 0 && fittingLines === 1 && lines.length > 1 && state.cursorY !== state.topMargin && !paginator.isAtFreshColumnRegion()) {
      paginator.forceColumnBreak();
      continue;
    }
    if (hasWidowControl(block)) {
      const remainingAfter = lines.length - (currentLineIndex + fittingLines);
      if (fittingLines > 1 && remainingAfter === 1) {
        if (currentLineIndex === 0 && fittingLines === 2 && state.cursorY !== state.topMargin) {
          paginator.forceColumnBreak();
          continue;
        }
        fittingLines -= 1;
        forceBreakAfterFragment = true;
        noteFillsPage = undefined;
        linesHeight = 0;
        linesFnHeight = 0;
        linesFnIds.length = 0;
        for (let j = currentLineIndex;j < currentLineIndex + fittingLines; j++) {
          const line = lines[j];
          linesHeight += measuredLineAdvance(line) + lineBorderAdvance(borders, j, lines.length);
          const lineRefs = getLineFootnoteRefs(block, line.fromRun, line.toRun, footnoteHeightById);
          linesFnHeight += lineRefs.height;
          for (const id of lineRefs.ids) {
            linesFnIds.push(id);
          }
        }
      }
    }
    const isFirstFragment = currentLineIndex === 0;
    const isLastFragment = currentLineIndex + fittingLines >= lines.length;
    const effectiveSpaceBefore = isFirstFragment ? spaceBefore : 0;
    const effectiveSpaceAfter = isLastFragment ? spaceAfter : 0;
    const pmRange = getParagraphFragmentPmRange(block, measure, currentLineIndex, currentLineIndex + fittingLines);
    const fragment = {
      kind: "paragraph",
      ...borders.group ? { borderGroup: borders.group } : {},
      ...block.attrs?.suppressEmptyParagraphHeight === true ? { paginationRole: "empty-carrier" } : {},
      blockId: block.id,
      x: paginator.getColumnX(state.columnIndex),
      y: 0,
      width: contentWidth,
      height: linesHeight - (isFirstFragment ? borders.top : 0) - (isLastFragment ? borders.bottom : 0),
      fromLine: currentLineIndex,
      toLine: currentLineIndex + fittingLines,
      ...pmRange.pmStart !== undefined ? { pmStart: pmRange.pmStart } : {},
      ...pmRange.pmEnd !== undefined ? { pmEnd: pmRange.pmEnd } : {},
      ...!isFirstFragment ? { continuesFromPrev: true } : {},
      ...!isLastFragment ? { continuesOnNext: true } : {},
      ...block.sdtGroups ? { sdtGroups: block.sdtGroups } : {}
    };
    if (linesFnHeight > 0) {
      const fitWithNotes = () => {
        const growth = projectedFootnoteReserveGrowth(paginator.getCurrentState(), linesFnHeight, paginator.footnoteSeparatorHeight);
        paginator.ensureFits({
          requiredHeight: effectiveSpaceBefore + linesHeight + growth,
          freshColumnHeight: linesHeight + growth
        });
      };
      fitWithNotes();
      fitWithNotes();
    }
    const result = paginator.addFragment(fragment, linesHeight, effectiveSpaceBefore, effectiveSpaceAfter);
    fragment.y = result.y + (isFirstFragment ? borders.top : 0);
    if (noteFillsPage !== undefined) {
      const placed = paginator.getCurrentState();
      const separator = placed.footnoteDemandHeight === 0 ? paginator.footnoteSeparatorHeight : 0;
      const room = placed.rawContentBottom - placed.cursorY - placed.footnoteDemandHeight - separator;
      paginator.addFootnoteHeight(Math.max(linesFnHeight, Math.min(noteFillsPage.fullDemand, room)), linesFnIds);
    } else if (linesFnHeight > 0) {
      paginator.addFootnoteHeight(linesFnHeight, linesFnIds);
    }
    currentLineIndex += fittingLines;
    if (currentLineIndex < lines.length) {
      if (forcePageBreakAfterFragment) {
        paginator.forcePageBreak();
      } else if (forceBreakAfterFragment) {
        paginator.forceColumnBreak();
      } else {
        paginator.ensureFits({
          requiredHeight: lineBorderAdvance(borders, currentLineIndex, lines.length) + measuredLineAdvance(lines[currentLineIndex])
        });
      }
    }
  }
}
export {
  layoutParagraph
};
