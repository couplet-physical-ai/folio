// src/layout-engine/keep-together.ts
import { paragraphBorderAdvances } from "../utils/paragraphGrouping.js";
import { measuredLineRangeHeight } from "./lineFlow.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore,
  isAuthoredEmptyParagraph,
  isEmptyParagraph
} from "./paragraphSpacing.js";
var MIN_WIDOW_CONTROL_SPLIT_LINES = 2;
function isKeepNextPassThroughParagraph(block) {
  if (!isEmptyParagraph(block)) {
    return false;
  }
  if (block.attrs?.suppressEmptyParagraphHeight === true) {
    return true;
  }
  return !isAuthoredEmptyParagraph(block);
}
function startsTrailingTableSeparatorChain(blocks, index) {
  const block = blocks[index];
  if (block?.kind !== "paragraph" || !isKeepNextPassThroughParagraph(block) || blocks[index - 1]?.kind !== "table") {
    return false;
  }
  for (let nextIndex = index + 1;nextIndex < blocks.length; nextIndex++) {
    const nextBlock = blocks[nextIndex];
    if (nextBlock?.kind !== "paragraph") {
      return false;
    }
    if (!isKeepNextPassThroughParagraph(nextBlock)) {
      return true;
    }
  }
  return false;
}
function computeKeepNextChains(blocks) {
  const chains = new Map;
  const processed = new Set;
  for (let i = 0;i < blocks.length; i++) {
    if (processed.has(i)) {
      continue;
    }
    const block = blocks[i];
    if (block.kind !== "paragraph") {
      continue;
    }
    const para = block;
    if (!para.attrs?.keepNext && !startsTrailingTableSeparatorChain(blocks, i)) {
      continue;
    }
    const memberIndices = [i];
    let endIndex = i;
    for (let j = i + 1;j < blocks.length; j++) {
      const nextBlock = blocks[j];
      if (nextBlock.kind === "sectionBreak" || nextBlock.kind === "pageBreak" || nextBlock.kind === "columnBreak") {
        break;
      }
      if (nextBlock.kind !== "paragraph") {
        break;
      }
      const nextPara = nextBlock;
      if (nextPara.attrs?.keepNext || isKeepNextPassThroughParagraph(nextPara)) {
        memberIndices.push(j);
        endIndex = j;
        processed.add(j);
      } else {
        break;
      }
    }
    const potentialAnchor = endIndex + 1;
    let anchorIndex = -1;
    if (potentialAnchor < blocks.length) {
      const anchorBlock = blocks[potentialAnchor];
      if (anchorBlock.kind !== "sectionBreak" && anchorBlock.kind !== "pageBreak" && anchorBlock.kind !== "columnBreak") {
        anchorIndex = potentialAnchor;
      }
    }
    chains.set(i, {
      startIndex: i,
      endIndex,
      memberIndices,
      anchorIndex
    });
  }
  return chains;
}
function minimumOpeningLineCount(block, measure) {
  const lineCount = measure.lines.length;
  if (block.attrs?.keepLines === true) {
    return lineCount;
  }
  if (block.attrs?.widowControl !== false) {
    return lineCount < MIN_WIDOW_CONTROL_SPLIT_LINES * 2 ? lineCount : MIN_WIDOW_CONTROL_SPLIT_LINES;
  }
  return Math.min(1, lineCount);
}
function planKeepNextGroup({
  chain,
  fromIndex,
  blocks,
  measures,
  lead,
  room,
  limit = room,
  tableOpeningHeight
}) {
  const from = chain.memberIndices.indexOf(fromIndex);
  let total = lead;
  let trailingSpacing = 0;
  let fitsSoFar = true;
  let lastSplittableMember = -1;
  const plan = (height) => ({
    height,
    lastSplittableMember
  });
  if (from < 0) {
    return plan(total);
  }
  for (const [offset, index] of chain.memberIndices.slice(from).entries()) {
    const block = blocks[index];
    const measure = measures[index];
    if (block?.kind !== "paragraph" || measure?.kind !== "paragraph") {
      return plan(total);
    }
    if (offset > 0) {
      total += collapseParagraphSpacing({
        before: getParagraphSpacingBefore(block),
        after: trailingSpacing
      });
    }
    const lineCount = measure.lines.length;
    const edges = paragraphBorderAdvances(blocks, index);
    const whole = edges.top + edges.bottom + measuredLineRangeHeight(measure.lines, 0, lineCount);
    const openingLines = minimumOpeningLineCount(block, measure);
    const splittable = openingLines < lineCount;
    if (splittable && total + whole > room) {
      return plan(total + edges.top + measuredLineRangeHeight(measure.lines, 0, openingLines));
    }
    if (fitsSoFar && total + whole <= room) {
      if (splittable) {
        lastSplittableMember = index;
      }
    } else {
      fitsSoFar = false;
    }
    total += whole;
    trailingSpacing = getParagraphSpacingAfter(block);
    if (total > limit) {
      return plan(total);
    }
  }
  const anchorBlock = blocks[chain.anchorIndex];
  const anchorMeasure = measures[chain.anchorIndex];
  if (tableOpeningHeight !== undefined && anchorBlock?.kind === "table" && anchorMeasure?.kind === "table" && anchorBlock.floating === undefined) {
    return plan(total + trailingSpacing + tableOpeningHeight(anchorBlock, anchorMeasure));
  }
  if (anchorBlock?.kind !== "paragraph" || anchorMeasure?.kind !== "paragraph") {
    return plan(total);
  }
  total += collapseParagraphSpacing({
    before: getParagraphSpacingBefore(anchorBlock),
    after: trailingSpacing
  });
  const opening = minimumOpeningLineCount(anchorBlock, anchorMeasure);
  const edges = paragraphBorderAdvances(blocks, chain.anchorIndex);
  return plan(total + edges.top + (opening === anchorMeasure.lines.length ? edges.bottom : 0) + measuredLineRangeHeight(anchorMeasure.lines, 0, opening));
}
function keepNextTailLineCount(block, index, plan, room) {
  if (plan.height <= room || plan.lastSplittableMember !== index) {
    return 0;
  }
  return block.attrs?.widowControl !== false ? MIN_WIDOW_CONTROL_SPLIT_LINES : 1;
}
function hasKeepLines(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  const para = block;
  return para.attrs?.keepLines === true;
}
function hasPageBreakBefore(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  const para = block;
  return para.attrs?.pageBreakBefore === true;
}
export {
  computeKeepNextChains,
  hasKeepLines,
  hasPageBreakBefore,
  keepNextTailLineCount,
  planKeepNextGroup
};
