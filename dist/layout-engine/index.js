// src/layout-engine/index.ts
import { panic } from "better-result";
import { paragraphBorderAdvances } from "../utils/paragraphGrouping.js";
import { reflowFootnoteColumns } from "./footnoteColumnReflow.js";
import { footnoteReservationHeights } from "./footnoteContinuation.js";
import { layoutImage } from "./imageLayout.js";
import {
  computeKeepNextChains,
  hasPageBreakBefore,
  keepNextTailLineCount,
  planKeepNextGroup
} from "./keep-together.js";
import { RENDERED_BREAK_REFLOW_TOLERANCE_LINES } from "./layoutFlowShared.js";
import { measuredLineAdvance } from "./lineFlow.js";
import { textBoxClearancePageSources } from "./measure/textBoxClearancePages.js";
import {
  annotateNoteAreas,
  continuesNoteArea,
  createNoteAreaContinuation
} from "./noteAreaFlow.js";
import { createPaginator } from "./paginator.js";
import { layoutParagraph } from "./paragraphLayout.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingBefore,
  paragraphsShareStyle,
  resolveEffectiveParagraphSpacingTree
} from "./paragraphSpacing.js";
import {
  INITIAL_RENDERED_BREAK_STATE,
  PAGE_ADVANCE,
  reconcileAfterBlock,
  reconcileBreakBeforeBlock,
  recordReflowBoundary
} from "./renderedBreakReconciliation.js";
import { normalizeSectionBreakType } from "./section-breaks.js";
import {
  balancedParagraphSectionHeight,
  collectSectionConfigs,
  CONTINUE_PAGE_NUMBERING,
  DEFAULT_COLUMNS,
  handleSectionBreak
} from "./sectionLayout.js";
import { applySectionVerticalAlignment } from "./sectionVerticalAlignment.js";
import { layoutFloatingTable, layoutTable } from "./tableLayout.js";
import { tableKeepNextOpeningHeight } from "./tableRowBreak.js";
import { layoutTextBox } from "./textBoxLayout.js";

export * from "./types.js";
import { resolveSectionHeaderFooterRefs } from "./headerFooterRefs.js";
import {
  computeKeepNextChains as computeKeepNextChains2,
  planKeepNextGroup as planKeepNextGroup2,
  hasKeepLines,
  hasPageBreakBefore as hasPageBreakBefore2
} from "./keep-together.js";
import { createPaginator as createPaginator2 } from "./paginator.js";
import {
  assertExhaustiveFlowBlock,
  findPageIndexContainingPmPos
} from "./pmPageIndex.js";
import {
  scheduleSectionBreak,
  applyPendingToActive,
  createInitialSectionState,
  getEffectiveMargins,
  getEffectivePageSize,
  getEffectiveColumns
} from "./section-breaks.js";
import { collectSectionConfigs as collectSectionConfigs2 } from "./sectionLayout.js";
import { getHeaderRowsHeight } from "./tableLayout.js";
function applyContextualSpacing(blocks) {
  for (let i = 0;i < blocks.length - 1; i++) {
    const curr = blocks[i];
    const next = blocks[i + 1];
    if (curr.kind !== "paragraph" || next.kind !== "paragraph") {
      continue;
    }
    const currAttrs = curr.attrs;
    const nextAttrs = next.attrs;
    if (!paragraphsShareStyle(curr, next)) {
      continue;
    }
    if (currAttrs?.contextualSpacing && currAttrs.spacing) {
      currAttrs.spacing = { ...currAttrs.spacing, after: 0 };
    }
    if (nextAttrs?.contextualSpacing && nextAttrs.spacing) {
      nextAttrs.spacing = { ...nextAttrs.spacing, before: 0 };
    }
  }
  for (const block of blocks) {
    if (block.kind === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          applyContextualSpacing(cell.blocks);
        }
      }
    } else if (block.kind === "textBox") {
      applyContextualSpacing(block.content);
    }
  }
}
function layoutDocument(blocks, measures, options) {
  const initialLayout = layoutDocumentPass(blocks, measures, options);
  const layout = options.footnoteHeightById ? reflowFootnoteColumns({
    initialLayout,
    ...options.footnoteReservedHeights ? { initialReserveFloors: options.footnoteReservedHeights } : {},
    runLayout: (reserveFloors) => layoutDocumentPass(blocks, measures, {
      ...options,
      footnoteReservedHeights: reserveFloors
    })
  }) : initialLayout;
  return annotateNoteAreas(applySectionVerticalAlignment(layout, options.sectionVerticalAlignments), blocks, measures, options.noteAreas);
}
function layoutDocumentPass(blocks, measures, options) {
  if (blocks.length !== measures.length) {
    panic(`layoutDocument: expected one measure per block (blocks=${blocks.length}, measures=${measures.length})`);
  }
  const pageSize = options.pageSize;
  const baseMargins = {
    top: options.margins.top,
    right: options.margins.right,
    bottom: options.margins.bottom,
    left: options.margins.left
  };
  if (options.margins.header !== undefined) {
    baseMargins.header = options.margins.header;
  }
  if (options.margins.footer !== undefined) {
    baseMargins.footer = options.margins.footer;
  }
  const margins = { ...baseMargins };
  const finalPageSize = options.finalPageSize ?? pageSize;
  const finalMargins = options.finalMargins ?? margins;
  const contentWidth = pageSize.w - margins.left - margins.right;
  if (contentWidth <= 0) {
    panic("layoutDocument: page size and margins yield no content area");
  }
  const bodyConfig = {
    pageSize,
    margins,
    pageNumbering: options.pageNumbering ?? CONTINUE_PAGE_NUMBERING
  };
  if (options.columns !== undefined) {
    bodyConfig.columns = options.columns;
  }
  const finalConfig = {
    pageSize: finalPageSize,
    margins: finalMargins,
    pageNumbering: options.finalPageNumbering ?? bodyConfig.pageNumbering
  };
  const finalColumns = options.finalColumns ?? options.columns;
  if (finalColumns !== undefined) {
    finalConfig.columns = finalColumns;
  }
  const { configs: sectionConfigs, breakIndices } = collectSectionConfigs(blocks, bodyConfig, finalConfig);
  const sectionBreakTypes = breakIndices.map((index) => blocks[index].type);
  const initialConfig = sectionConfigs.at(0) ?? bodyConfig;
  const paginator = createPaginator({
    pageSize: initialConfig.pageSize,
    margins: initialConfig.margins,
    ...options.mirrorMargins === true ? { mirrorMargins: true } : {},
    ...options.firstPageMargins !== undefined ? { firstPageMargins: options.firstPageMargins } : {},
    ...options.sectionEvenPageMargins !== undefined ? { sectionEvenPageMargins: options.sectionEvenPageMargins } : {},
    ...options.sectionFirstPageMargins !== undefined ? { sectionFirstPageMargins: options.sectionFirstPageMargins } : {},
    columns: initialConfig.columns ?? DEFAULT_COLUMNS,
    pageNumbering: initialConfig.pageNumbering,
    ...options.footnoteReservedHeights !== undefined ? { footnoteReservedHeights: options.footnoteReservedHeights } : {},
    ...options.footnoteCarriedHeights !== undefined ? { footnoteCarriedHeights: options.footnoteCarriedHeights } : {},
    ...options.footnoteSeparator !== undefined ? { footnoteSeparator: options.footnoteSeparator } : {},
    ...options.sectionHeaderFooterRefs !== undefined ? { sectionHeaderFooterRefs: options.sectionHeaderFooterRefs } : {}
  });
  blocks = resolveEffectiveParagraphSpacingTree(blocks);
  const keepNextChains = computeKeepNextChains(blocks);
  const keepNextChainByMember = new Map;
  for (const chain of keepNextChains.values()) {
    for (const member of chain.memberIndices) {
      keepNextChainByMember.set(member, chain);
    }
  }
  const splitNearestKeptMember = options.keepNextOverflow === "split-nearest";
  const blocksById = new Map;
  for (const block of blocks) {
    blocksById.set(String(block.id), block);
  }
  let sectionIdx = 0;
  let activeSectionMarginTop = initialConfig.margins.top;
  let activeSectionPageHeight = initialConfig.pageSize.h;
  let activeSectionMarginBottom = initialConfig.margins.bottom;
  const noteHeightsForActiveSection = () => options.footnoteHeightById && options.footnoteContinuation ? footnoteReservationHeights(options.footnoteHeightById, activeSectionPageHeight - activeSectionMarginTop - activeSectionMarginBottom) : options.footnoteHeightById;
  const noteHeadsForActiveSection = () => {
    const authored = options.footnoteContinuation ? options.footnoteHeadHeightById : undefined;
    if (!authored || !footnoteHeightById)
      return;
    const heads = new Map;
    for (const [id, reserved] of footnoteHeightById) {
      heads.set(id, Math.min(reserved, authored.get(id) ?? reserved));
    }
    return heads;
  };
  let footnoteHeightById = noteHeightsForActiveSection();
  let footnoteHeadHeightById = noteHeadsForActiveSection();
  let renderedBreakState = INITIAL_RENDERED_BREAK_STATE;
  const noteAreaContinuation = createNoteAreaContinuation(options.noteAreas, paginator);
  for (let i = 0;i < blocks.length; i++) {
    const block = blocks[i];
    const measure = measures[i];
    if (noteAreaContinuation !== undefined) {
      paginator.setPageTopContinuation(continuesNoteArea(options.noteAreas, block) ? noteAreaContinuation : undefined);
    }
    const firstLine = measure.kind === "paragraph" ? measure.lines.at(0) : undefined;
    const firstLineAdvance = firstLine ? measuredLineAdvance(firstLine) : 0;
    const page = paginator.getCurrentState().page;
    const availableHeight = paginator.getAvailableHeight();
    const renderedBreakNeedsSnap = measure.kind === "paragraph" && (availableHeight < measure.totalHeight || firstLine !== undefined && firstLineAdvance > 0 && (availableHeight <= firstLineAdvance * RENDERED_BREAK_REFLOW_TOLERANCE_LINES || (page.footnoteReservedHeight ?? 0) > 0 && availableHeight - measure.totalHeight < firstLine.lineHeight));
    const hasExplicitPageBreak = block.kind === "pageBreak" || hasPageBreakBefore(block);
    const breakDecision = reconcileBreakBeforeBlock({
      state: renderedBreakState,
      block,
      previousBlock: blocks[i - 1],
      page,
      blocksById,
      hasExplicitPageBreak,
      renderedBreakNeedsSnap
    });
    if (block.kind !== "pageBreak") {
      if (breakDecision.pageAdvance === PAGE_ADVANCE.PHYSICAL) {
        const pageBreakBefore = hasPageBreakBefore(block);
        paginator.forcePageBreak({
          coalesceBlankPage: pageBreakBefore,
          dropsLeadingSpacing: pageBreakBefore && options.paragraphStartBreakSpacing === "drop"
        });
      } else if (breakDecision.pageAdvance === PAGE_ADVANCE.COALESCED) {
        paginator.coalescePageBreak();
      }
    }
    renderedBreakState = breakDecision.state;
    const clearanceSources = textBoxClearancePageSources(measure);
    if (clearanceSources !== undefined && paginator.getCurrentState().page.fragments.some((fragment) => fragment.kind === "textBox" && clearanceSources.includes(fragment.blockId))) {
      paginator.forcePageBreak({ dropsLeadingSpacing: true });
      renderedBreakState = recordReflowBoundary(renderedBreakState, true);
    }
    const keptChain = keepNextChainByMember.get(i);
    let keepNextTailLines = 0;
    if (keptChain && block.kind === "paragraph" && (keptChain.startIndex === i || splitNearestKeptMember)) {
      const priceGroup = () => {
        const state = paginator.getCurrentState();
        const room = paginator.getAvailableHeight();
        const lead = paginator.isAtFreshColumnRegion() || breakDecision.suppressSpaceBefore ? 0 : collapseParagraphSpacing({
          before: getParagraphSpacingBefore(block),
          after: state.trailingSpacing
        });
        const plan = planKeepNextGroup({
          chain: keptChain,
          fromIndex: i,
          blocks,
          measures,
          lead,
          room,
          limit: Math.max(room, state.contentBottom - state.topMargin),
          tableOpeningHeight: tableKeepNextOpeningHeight
        });
        return { plan, room };
      };
      let group = priceGroup();
      if (keptChain.startIndex === i && group.plan.height > group.room && !(splitNearestKeptMember && group.plan.lastSplittableMember >= 0)) {
        const pageBeforeChainLayout = paginator.getCurrentState().page.number;
        paginator.ensureFits(group.plan.height);
        if (paginator.getCurrentState().page.number > pageBeforeChainLayout) {
          renderedBreakState = recordReflowBoundary(renderedBreakState, true);
        }
        group = priceGroup();
      }
      if (splitNearestKeptMember) {
        keepNextTailLines = keepNextTailLineCount(block, i, group.plan, group.room);
      }
    }
    const pageBeforeBlockLayout = paginator.getCurrentState().page.number;
    const stateBeforeBlockLayout = paginator.getCurrentState();
    const suppressDocumentStartAutomaticSpaceBefore = i === 0 && block.kind === "paragraph" && block.attrs?.automaticSpacing?.before === true && stateBeforeBlockLayout.page.number === 1 && stateBeforeBlockLayout.topMargin === initialConfig.margins.top && stateBeforeBlockLayout.cursorY === stateBeforeBlockLayout.topMargin;
    switch (block.kind) {
      case "paragraph":
        layoutParagraph({
          borders: paragraphBorderAdvances(blocks, i),
          block,
          measure,
          paginator,
          contentWidth: paginator.columnWidth,
          footnoteHeightById,
          footnoteHeadHeightById,
          keepNextTailLines,
          suppressSpaceBefore: breakDecision.suppressSpaceBefore || suppressDocumentStartAutomaticSpaceBefore
        });
        break;
      case "table":
        if (block.floating) {
          layoutFloatingTable(block, measure, paginator);
        } else {
          layoutTable({
            block,
            measure,
            paginator,
            footnoteHeightById,
            headerGroupStart: options.tableHeaderGroupStart
          });
        }
        break;
      case "image":
        layoutImage(block, measure, paginator);
        break;
      case "textBox":
        layoutTextBox(block, measure, {
          paginator,
          sectionMarginTop: activeSectionMarginTop,
          sectionPageHeight: activeSectionPageHeight,
          sectionMarginBottom: activeSectionMarginBottom
        });
        break;
      case "pageBreak":
        if (breakDecision.pageAdvance === PAGE_ADVANCE.PHYSICAL) {
          paginator.forcePageBreak({
            dropsLeadingSpacing: block.startsParagraph !== true || options.paragraphStartBreakSpacing === "drop"
          });
        } else if (breakDecision.pageAdvance === PAGE_ADVANCE.COALESCED) {
          paginator.coalescePageBreak();
        }
        break;
      case "columnBreak":
        paginator.forceColumnBreak();
        break;
      case "sectionBreak": {
        const nextSectionConfig = sectionConfigs[sectionIdx + 1] ?? initialConfig;
        const nextType = normalizeSectionBreakType(sectionBreakTypes[sectionIdx]);
        handleSectionBreak(block, paginator, nextSectionConfig, nextType, sectionIdx + 1);
        const nextColumns = nextSectionConfig.columns;
        const nextBreakIndex = breakIndices[sectionIdx + 1] ?? blocks.length;
        const nextBreak = blocks[nextBreakIndex];
        const sectionEndsContinuously = nextBreakIndex === blocks.length || nextBreak?.kind === "sectionBreak" && nextBreak.type === "continuous";
        if (nextColumns && sectionEndsContinuously && options.columnBalancing !== "natural") {
          const state = paginator.getCurrentState();
          const balancedHeight = balancedParagraphSectionHeight({
            blocks,
            measures,
            startIndex: i + 1,
            endIndex: nextBreakIndex,
            incomingSpacing: state.trailingSpacing,
            columnCount: nextColumns.count,
            availableHeight: paginator.getAvailableHeight()
          });
          if (balancedHeight !== undefined) {
            state.contentBottom = Math.min(state.contentBottom, state.cursorY + balancedHeight);
          }
        }
        activeSectionMarginTop = nextSectionConfig.margins.top;
        activeSectionPageHeight = nextSectionConfig.pageSize.h;
        activeSectionMarginBottom = nextSectionConfig.margins.bottom;
        footnoteHeightById = noteHeightsForActiveSection();
        footnoteHeadHeightById = noteHeadsForActiveSection();
        sectionIdx++;
        break;
      }
      default:
        break;
    }
    renderedBreakState = reconcileAfterBlock({
      state: renderedBreakState,
      block,
      pageNumberBefore: pageBeforeBlockLayout,
      pageNumberAfter: paginator.getCurrentState().page.number,
      previousPage: paginator.states[pageBeforeBlockLayout - 1]?.page
    });
  }
  paginator.setPageTopContinuation(undefined);
  if (paginator.states.length === 0) {
    paginator.getCurrentState();
  }
  for (let added = 0;added < (options.footnoteContinuation?.trailingPages ?? 0); added += 1) {
    paginator.forcePageBreak();
  }
  return {
    pageSize,
    pages: paginator.pages,
    ...options.columns !== undefined ? { columns: options.columns } : {},
    ...options.pageGap !== undefined ? { pageGap: options.pageGap } : {}
  };
}
export {
  applyContextualSpacing,
  applyPendingToActive,
  assertExhaustiveFlowBlock,
  collectSectionConfigs2 as collectSectionConfigs,
  computeKeepNextChains2 as computeKeepNextChains,
  createInitialSectionState,
  createPaginator2 as createPaginator,
  findPageIndexContainingPmPos,
  getEffectiveColumns,
  getEffectiveMargins,
  getEffectivePageSize,
  getHeaderRowsHeight,
  hasKeepLines,
  hasPageBreakBefore2 as hasPageBreakBefore,
  layoutDocument,
  planKeepNextGroup2 as planKeepNextGroup,
  resolveSectionHeaderFooterRefs,
  scheduleSectionBreak
};
