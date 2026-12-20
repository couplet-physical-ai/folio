// src/layout-engine/sectionLayout.ts
import { panic } from "better-result";
import {
  lineBorderAdvance,
  paragraphBorderAdvances
} from "../utils/paragraphGrouping.js";
import { measuredLineAdvance } from "./lineFlow.js";
import { SECTION_START_PLACEMENT } from "./paginator.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore
} from "./paragraphSpacing.js";
import { physicalColumnRegionIsShared } from "./section-breaks.js";
var DEFAULT_COLUMNS = { count: 1, gap: 0 };
var CONTINUE_PAGE_NUMBERING = {
  type: "continue"
};
function collectSectionConfigs(blocks, initialConfig, finalConfig) {
  const configs = [];
  const breakIndices = [];
  let previousConfig = initialConfig;
  for (let index = 0;index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block?.kind !== "sectionBreak") {
      continue;
    }
    const sectionBreak = block;
    const config = {
      pageSize: sectionBreak.pageSize ?? previousConfig.pageSize,
      margins: sectionBreak.margins ?? previousConfig.margins,
      pageNumbering: sectionBreak.pageNumbering ?? CONTINUE_PAGE_NUMBERING
    };
    if (sectionBreak.columns !== undefined) {
      config.columns = sectionBreak.columns;
    }
    configs.push(config);
    breakIndices.push(index);
    previousConfig = configs.at(-1) ?? previousConfig;
  }
  configs.push(finalConfig);
  return { configs, breakIndices };
}
function balancedParagraphSectionHeight({
  blocks,
  measures,
  startIndex,
  endIndex,
  incomingSpacing,
  columnCount,
  availableHeight
}) {
  if (columnCount <= 1 || startIndex >= endIndex || availableHeight <= 0) {
    return;
  }
  const lineUnits = [];
  let totalHeight = 0;
  let tallestUnit = 0;
  let trailingSpacing = incomingSpacing;
  for (let index = startIndex;index < endIndex; index++) {
    const block = blocks[index];
    const measure = measures[index];
    if (block?.kind !== "paragraph" || measure?.kind !== "paragraph") {
      return;
    }
    if (block.attrs?.keepNext === true || block.attrs?.keepLines === true || block.runs.some((run) => run.kind === "text" && run.footnoteRefId !== undefined)) {
      return;
    }
    const leadingSpacing = collapseParagraphSpacing({
      before: getParagraphSpacingBefore(block),
      after: trailingSpacing
    });
    const borders = paragraphBorderAdvances(blocks, index);
    if (measure.lines.length === 0) {
      const emptyHeight = leadingSpacing + borders.top + borders.bottom;
      if (emptyHeight > 0) {
        lineUnits.push(emptyHeight);
        totalHeight += emptyHeight;
        tallestUnit = Math.max(tallestUnit, emptyHeight);
      }
    }
    for (let lineIndex = 0;lineIndex < measure.lines.length; lineIndex++) {
      const line = measure.lines[lineIndex];
      if (!line) {
        continue;
      }
      const lineHeight = measuredLineAdvance(line) + lineBorderAdvance(borders, lineIndex, measure.lines.length);
      const unitHeight = lineHeight + (lineIndex === 0 ? leadingSpacing : 0);
      lineUnits.push(unitHeight);
      totalHeight += unitHeight;
      tallestUnit = Math.max(tallestUnit, unitHeight);
    }
    if (tallestUnit > availableHeight || totalHeight > availableHeight * columnCount) {
      return;
    }
    trailingSpacing = getParagraphSpacingAfter(block);
  }
  if (totalHeight <= 0) {
    return;
  }
  const columnsNeeded = (targetHeight) => {
    let usedHeight = 0;
    let usedColumns = 1;
    for (const unitHeight of lineUnits) {
      if (usedHeight > 0 && usedHeight + unitHeight > targetHeight) {
        usedColumns += 1;
        usedHeight = unitHeight;
      } else {
        usedHeight += unitHeight;
      }
    }
    return usedColumns;
  };
  let lower = Math.max(tallestUnit, totalHeight / columnCount);
  let upper = Math.min(totalHeight, availableHeight);
  if (columnsNeeded(upper) > columnCount) {
    return;
  }
  for (let iteration = 0;iteration < 32; iteration++) {
    const middle = (lower + upper) / 2;
    if (columnsNeeded(middle) <= columnCount) {
      upper = middle;
    } else {
      lower = middle;
    }
  }
  return Math.ceil(upper * 1000) / 1000;
}
function startSectionInPlace(paginator, nextSectionConfig, nextSectionIndex) {
  const currentPage = paginator.states.at(-1)?.page;
  const nextSize = nextSectionConfig.pageSize;
  const pageSizeChanges = currentPage != null && (Math.round(nextSize.w) !== Math.round(currentPage.size.w) || Math.round(nextSize.h) !== Math.round(currentPage.size.h));
  if (nextSectionIndex !== undefined) {
    paginator.startSection({
      sectionIndex: nextSectionIndex,
      pageNumbering: nextSectionConfig.pageNumbering,
      placement: pageSizeChanges ? SECTION_START_PLACEMENT.NEXT_PAGE : SECTION_START_PLACEMENT.CONTINUOUS
    });
  }
  if (pageSizeChanges) {
    paginator.updatePageLayout(nextSize, nextSectionConfig.margins);
    if (!paginator.retargetCurrentBlankPage()) {
      paginator.forcePageBreak({ coalesceBlankPage: true });
    }
    return;
  }
  paginator.updatePageLayout(nextSize, nextSectionConfig.margins, false);
  paginator.retargetCurrentBlankPage();
}
function sectionStartRepeatsOddEven(paginator, target) {
  if (target.page.headerFooterRefs?.evenAndOddHeaders !== true) {
    return false;
  }
  const previous = paginator.states.at(-2)?.page;
  if (previous === undefined || previous.number !== target.page.number - 1) {
    return false;
  }
  return previous.logicalNumber % 2 === target.page.logicalNumber % 2;
}
function insertOddEvenFillerPage(paginator, filler, sectionIndex, sectionConfig) {
  filler.page.headerFooterRefs = {};
  paginator.startSection({
    sectionIndex,
    pageNumbering: sectionConfig.pageNumbering
  });
  paginator.forcePageBreak();
}
function handleSectionBreak(_block, paginator, nextSectionConfig, nextSectionType, nextSectionIndex) {
  switch (nextSectionType) {
    case "nextPage": {
      paginator.updatePageLayout(nextSectionConfig.pageSize, nextSectionConfig.margins);
      if (nextSectionIndex !== undefined) {
        paginator.startSection({
          sectionIndex: nextSectionIndex,
          pageNumbering: nextSectionConfig.pageNumbering
        });
      }
      const target = paginator.forcePageBreak({ coalesceBlankPage: true });
      if (nextSectionIndex !== undefined && sectionStartRepeatsOddEven(paginator, target)) {
        insertOddEvenFillerPage(paginator, target, nextSectionIndex, nextSectionConfig);
      }
      break;
    }
    case "evenPage": {
      const target = paginator.forcePageBreak({ coalesceBlankPage: true });
      if (target.page.number % 2 !== 0) {
        paginator.forcePageBreak();
      }
      paginator.updatePageLayout(nextSectionConfig.pageSize, nextSectionConfig.margins);
      if (nextSectionIndex !== undefined) {
        paginator.startSection({
          sectionIndex: nextSectionIndex,
          pageNumbering: nextSectionConfig.pageNumbering
        });
      }
      if (!paginator.retargetCurrentBlankPage()) {
        panic("Even-page section target must be blank");
      }
      break;
    }
    case "oddPage": {
      const target = paginator.forcePageBreak({ coalesceBlankPage: true });
      if (target.page.number % 2 === 0) {
        paginator.forcePageBreak();
      }
      paginator.updatePageLayout(nextSectionConfig.pageSize, nextSectionConfig.margins);
      if (nextSectionIndex !== undefined) {
        paginator.startSection({
          sectionIndex: nextSectionIndex,
          pageNumbering: nextSectionConfig.pageNumbering
        });
      }
      if (!paginator.retargetCurrentBlankPage()) {
        panic("Odd-page section target must be blank");
      }
      break;
    }
    case "nextColumn": {
      const currentPage = paginator.states.at(-1)?.page;
      if (currentPage === undefined || !physicalColumnRegionIsShared({
        pageSize: currentPage.size,
        margins: currentPage.margins,
        columns: paginator.columns
      }, nextSectionConfig)) {
        startSectionInPlace(paginator, nextSectionConfig, nextSectionIndex);
        break;
      }
      if (nextSectionIndex !== undefined) {
        paginator.startSection({
          sectionIndex: nextSectionIndex,
          pageNumbering: nextSectionConfig.pageNumbering,
          placement: SECTION_START_PLACEMENT.CONTINUOUS
        });
      }
      paginator.updatePageLayout(nextSectionConfig.pageSize, nextSectionConfig.margins, false);
      paginator.forceColumnBreak();
      return;
    }
    case "continuous":
      startSectionInPlace(paginator, nextSectionConfig, nextSectionIndex);
      break;
    default:
  }
  paginator.updateColumns(nextSectionConfig.columns ?? DEFAULT_COLUMNS);
}
export {
  CONTINUE_PAGE_NUMBERING,
  DEFAULT_COLUMNS,
  balancedParagraphSectionHeight,
  collectSectionConfigs,
  handleSectionBreak
};
