// src/layout-bridge/engine/clickToPosition.ts
import {
  measuredLineAdvance,
  measuredLineContentOffset
} from "../../layout-engine/lineFlow.js";
import { automaticRunGap } from "../../layout-engine/measure/automaticTextSpacing.js";
import {
  buildRunFontStyle,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  findCharacterAtX as findCharAtX
} from "../../layout-engine/measure/measureHelpers.js";
import { measurePositionedRun } from "../../layout-engine/measure/measureProvider.js";
import {
  resolveParagraphLineGeometryForBlock,
  resolvePhysicalParagraphInlineLayout
} from "../../utils/paragraphInlineLayout.js";
import { inlineImageBoundingBox } from "../../utils/rotationBoundingBox.js";
import { computeLinePmRange } from "./linePmRange.js";
function runToFontStyle(run) {
  return buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE);
}
function snapPastTrailingSurrogate(text, offset) {
  const codeUnit = offset < text.length ? text.codePointAt(offset) : undefined;
  if (codeUnit !== undefined && codeUnit >= 56320 && codeUnit <= 57343) {
    return offset + 1;
  }
  return offset;
}
function sliceRunsForLine(block, line) {
  const result = [];
  for (let runIndex = line.fromRun;runIndex <= line.toRun && runIndex < block.runs.length; runIndex++) {
    const run = block.runs[runIndex];
    if (!run) {
      continue;
    }
    if (run.kind !== "text") {
      result.push(run);
      continue;
    }
    if (run.kind === "text") {
      const text = run.text;
      const isFirstRun = runIndex === line.fromRun;
      const isLastRun = runIndex === line.toRun;
      if (isFirstRun || isLastRun) {
        const start = isFirstRun ? line.fromChar : 0;
        const end = isLastRun ? line.toChar : text.length;
        const slice = text.slice(start, end);
        if (slice.length > 0) {
          result.push({
            ...run,
            text: slice
          });
        }
      } else {
        result.push(run);
      }
    }
  }
  return result;
}
function findLineAtY(measure, localY, fromLine, toLine) {
  let y = 0;
  for (let lineIndex = fromLine;lineIndex < toLine && lineIndex < measure.lines.length; lineIndex++) {
    const line = measure.lines[lineIndex];
    const lineAdvance = measuredLineAdvance(line);
    if (localY >= y && localY < y + lineAdvance) {
      return lineIndex;
    }
    y += lineAdvance;
  }
  if (toLine > fromLine) {
    return Math.min(toLine - 1, measure.lines.length - 1);
  }
  return null;
}
function findCharacterInLine({
  block,
  line,
  x,
  availableWidth,
  alignment
}) {
  const { pmStart, pmEnd } = computeLinePmRange(block, line);
  if (pmStart === undefined || pmEnd === undefined) {
    return { charOffset: 0, pmPosition: block.pmStart ?? 0 };
  }
  let alignmentOffset = 0;
  if (alignment === "center") {
    alignmentOffset = Math.max(0, (availableWidth - line.width) / 2);
  } else if (alignment === "right") {
    alignmentOffset = Math.max(0, availableWidth - line.width);
  }
  const adjustedX = Math.max(0, x - alignmentOffset);
  if (adjustedX <= 0) {
    return { charOffset: 0, pmPosition: pmStart };
  }
  const runs = sliceRunsForLine(block, line);
  if (runs.length === 0) {
    return { charOffset: 0, pmPosition: pmStart };
  }
  let currentX = 0;
  let currentCharOffset = 0;
  for (let runIndex = 0;runIndex < runs.length; runIndex += 1) {
    const run = runs[runIndex];
    if (run === undefined)
      continue;
    if (run.kind === "tab") {
      const tabWidth = run.width ?? 48;
      const runEndX = currentX + tabWidth;
      if (adjustedX <= runEndX) {
        const midpoint = currentX + tabWidth / 2;
        if (adjustedX < midpoint) {
          return {
            charOffset: currentCharOffset,
            pmPosition: pmStart + currentCharOffset
          };
        }
        return {
          charOffset: currentCharOffset + 1,
          pmPosition: pmStart + currentCharOffset + 1
        };
      }
      currentX = runEndX;
      currentCharOffset += 1;
      continue;
    }
    if (run.kind === "image") {
      const imageWidth = inlineImageBoundingBox(run).width;
      const runEndX = currentX + imageWidth;
      if (adjustedX <= runEndX) {
        const midpoint = currentX + imageWidth / 2;
        if (adjustedX < midpoint) {
          return {
            charOffset: currentCharOffset,
            pmPosition: pmStart + currentCharOffset
          };
        }
        return {
          charOffset: currentCharOffset + 1,
          pmPosition: pmStart + currentCharOffset + 1
        };
      }
      currentX = runEndX;
      currentCharOffset += 1;
      continue;
    }
    if (run.kind === "lineBreak") {
      if (adjustedX >= currentX) {
        return {
          charOffset: currentCharOffset,
          pmPosition: pmStart + currentCharOffset
        };
      }
      currentCharOffset += 1;
      continue;
    }
    if (run.kind === "text") {
      const text = run.text;
      if (text.length === 0) {
        continue;
      }
      const style = runToFontStyle(run);
      const measurement = measurePositionedRun({
        text,
        style,
        trailingAutomaticSpacingPx: automaticRunGap(run, runs[runIndex + 1])
      });
      const runEndX = currentX + measurement.width;
      if (adjustedX <= runEndX) {
        const localX = adjustedX - currentX;
        const charInRun = snapPastTrailingSurrogate(text, findCharAtX(localX, measurement.charWidths));
        const charOffset = currentCharOffset + charInRun;
        return { charOffset, pmPosition: pmStart + charOffset };
      }
      currentX = runEndX;
      currentCharOffset += text.length;
    }
  }
  const finalOffset = pmEnd - pmStart;
  return { charOffset: finalOffset, pmPosition: pmEnd };
}
function clickToPositionInParagraph(fragmentHit) {
  const { fragment, block, measure, localX, localY } = fragmentHit;
  if (fragment.kind !== "paragraph") {
    return null;
  }
  if (block.kind !== "paragraph") {
    return null;
  }
  if (measure.kind !== "paragraph") {
    return null;
  }
  const paragraphFragment = fragment;
  const paragraphBlock = block;
  const paragraphMeasure = measure;
  const lineIndex = findLineAtY(paragraphMeasure, localY, paragraphFragment.fromLine, paragraphFragment.toLine);
  if (lineIndex === null) {
    return null;
  }
  const line = paragraphMeasure.lines[lineIndex];
  if (!line) {
    return null;
  }
  const lineGeometry = resolveParagraphLineGeometryForBlock({
    fragment: paragraphFragment,
    block: paragraphBlock,
    line,
    lineTopYPx: 0,
    isFirstLine: lineIndex === 0 && !paragraphFragment.continuesFromPrev
  });
  const availableWidth = Math.max(0, lineGeometry.layoutRightEdgeXPx - lineGeometry.layoutStartXPx);
  const { charOffset, pmPosition } = findCharacterInLine({
    block: paragraphBlock,
    line,
    x: localX - (lineGeometry.paintStartXPx - paragraphFragment.x),
    availableWidth,
    alignment: "left"
  });
  return {
    pmPosition,
    charOffset,
    lineIndex
  };
}
function clickToPositionInTableCell(tableCellHit) {
  const { cellBlock, cellMeasure, cellLocalX, cellLocalY, cellContentWidth } = tableCellHit;
  if (!cellBlock || !cellMeasure) {
    return null;
  }
  if (cellBlock.fixedPosition !== undefined) {
    return cellBlock.fixedPosition;
  }
  const syntheticHit = {
    fragment: {
      kind: "paragraph",
      blockId: cellBlock.id,
      x: 0,
      y: 0,
      width: cellContentWidth,
      fromLine: 0,
      toLine: cellMeasure.lines.length,
      height: cellMeasure.totalHeight
    },
    block: cellBlock,
    measure: cellMeasure,
    pageIndex: tableCellHit.pageIndex,
    localX: cellLocalX,
    localY: cellLocalY
  };
  const result = clickToPositionInParagraph(syntheticHit);
  return result?.pmPosition ?? null;
}
function clickToPosition(fragmentHit, tableCellHit) {
  if (tableCellHit) {
    return clickToPositionInTableCell(tableCellHit);
  }
  if (!fragmentHit) {
    return null;
  }
  const { fragment } = fragmentHit;
  if (fragment.kind === "paragraph") {
    if (fragmentHit.block.kind === "paragraph" && fragmentHit.block.fixedPosition !== undefined) {
      return fragmentHit.block.fixedPosition;
    }
    const result = clickToPositionInParagraph(fragmentHit);
    return result?.pmPosition ?? null;
  }
  if (fragment.kind === "image") {
    return fragment.pmStart ?? null;
  }
  return null;
}
function positionToX(block, measure, pmPosition, _fragmentWidth) {
  const blockPmStart = block.pmStart ?? 0;
  const blockPmEnd = block.pmEnd ?? blockPmStart;
  if (pmPosition < blockPmStart || pmPosition > blockPmEnd) {
    return null;
  }
  const positionOffset = pmPosition - blockPmStart;
  for (let lineIndex = 0;lineIndex < measure.lines.length; lineIndex++) {
    const line = measure.lines[lineIndex];
    const { pmStart: linePmStart, pmEnd: linePmEnd } = computeLinePmRange(block, line);
    if (linePmStart === undefined || linePmEnd === undefined) {
      continue;
    }
    const lineStartOffset = linePmStart - blockPmStart;
    const lineEndOffset = linePmEnd - blockPmStart;
    if (positionOffset >= lineStartOffset && positionOffset <= lineEndOffset) {
      const offsetInLine = positionOffset - lineStartOffset;
      const runs = sliceRunsForLine(block, line);
      let x = 0;
      let charsProcessed = 0;
      for (let runIndex = 0;runIndex < runs.length; runIndex += 1) {
        const run = runs[runIndex];
        if (run === undefined)
          continue;
        if (run.kind === "tab") {
          if (offsetInLine <= charsProcessed + 1) {
            if (offsetInLine <= charsProcessed) {
              return { x, lineIndex };
            }
            return { x: x + (run.width ?? 48), lineIndex };
          }
          x += run.width ?? 48;
          charsProcessed += 1;
        } else if (run.kind === "image") {
          if (offsetInLine <= charsProcessed + 1) {
            if (offsetInLine <= charsProcessed) {
              return { x, lineIndex };
            }
            return { x: x + run.width, lineIndex };
          }
          x += run.width;
          charsProcessed += 1;
        } else if (run.kind === "lineBreak") {
          if (offsetInLine <= charsProcessed) {
            return { x, lineIndex };
          }
          charsProcessed += 1;
        } else if (run.kind === "text") {
          const text = run.text;
          const measurement = measurePositionedRun({
            text,
            style: runToFontStyle(run),
            trailingAutomaticSpacingPx: automaticRunGap(run, runs[runIndex + 1])
          });
          if (offsetInLine <= charsProcessed + text.length) {
            const charInRun = offsetInLine - charsProcessed;
            let prefix = 0;
            for (let index = 0;index < charInRun; index += 1)
              prefix += measurement.charWidths[index] ?? 0;
            return { x: x + prefix, lineIndex };
          }
          x += measurement.width;
          charsProcessed += text.length;
        }
      }
      return { x, lineIndex };
    }
  }
  return null;
}
function getPositionRect(block, measure, pmPosition, fragmentX, fragmentY, fragmentWidth, fromLine) {
  const result = positionToX(block, measure, pmPosition, fragmentWidth);
  if (!result) {
    return null;
  }
  const { alignment, indentLeft, indentRight } = resolvePhysicalParagraphInlineLayout(block);
  const availableWidth = Math.max(0, fragmentWidth - indentLeft - indentRight);
  const line = measure.lines[result.lineIndex];
  if (!line) {
    return null;
  }
  let alignmentOffset = 0;
  if (alignment === "center") {
    alignmentOffset = Math.max(0, (availableWidth - line.width) / 2);
  } else if (alignment === "right") {
    alignmentOffset = Math.max(0, availableWidth - line.width);
  }
  const lineY = measuredLineContentOffset(measure.lines, fromLine, result.lineIndex);
  return {
    x: fragmentX + indentLeft + alignmentOffset + result.x,
    y: fragmentY + lineY,
    height: line.lineHeight
  };
}
export {
  clickToPosition,
  clickToPositionInParagraph,
  clickToPositionInTableCell,
  getPositionRect,
  positionToX,
  snapPastTrailingSurrogate
};
