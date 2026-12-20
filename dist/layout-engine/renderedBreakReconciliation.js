// src/layout-engine/renderedBreakReconciliation.ts
import { paintsCssBorder } from "../utils/borderCss.js";
import {
  continuesNumberedSequence,
  continuesTabbedParagraphSequence
} from "./paragraphSequence.js";
var INITIAL_RENDERED_BREAK_STATE = {
  type: "noPageAdvance"
};
var PAGE_ADVANCE = {
  COALESCED: "coalesced",
  NONE: "none",
  PHYSICAL: "physical"
};
var reconcileBreakBeforeBlock = ({
  state,
  block,
  previousBlock,
  page,
  blocksById,
  hasExplicitPageBreak,
  renderedBreakNeedsSnap
}) => {
  if (hasExplicitPageBreak) {
    const sectionBoundaryAlreadyOpenedPage = state.type === "pageAdvance" && state.reason === "authoredBoundary" && state.boundary === "sectionBreak" && state.nextHardBreak === "coalesce" && !pageHasVisibleBodyContent(page, blocksById);
    return {
      pageAdvance: sectionBoundaryAlreadyOpenedPage ? PAGE_ADVANCE.COALESCED : PAGE_ADVANCE.PHYSICAL,
      suppressSpaceBefore: false,
      state: sectionBoundaryAlreadyOpenedPage ? {
        type: "pageAdvance",
        reason: "authoredBoundary",
        boundary: "sectionBreak",
        nextHardBreak: "advance"
      } : INITIAL_RENDERED_BREAK_STATE
    };
  }
  if (block.kind !== "paragraph" || block.attrs?.renderedPageBreakBefore !== true) {
    return {
      pageAdvance: PAGE_ADVANCE.NONE,
      suppressSpaceBefore: false,
      state
    };
  }
  const markerAlreadySatisfied = pageStartsWithPreviousParagraphContinuation(page, previousBlock) || state.type === "pageAdvance" && state.reason === "authoredBoundary" || state.type === "pageAdvance" && state.reason === "reflowBoundary" || state.type === "pageAdvance" && isPaginationEmptyParagraph(block) || state.type === "pageAdvance" && (continuesNumberedSequence(previousBlock, block, "level") || continuesTabbedParagraphSequence(previousBlock, block));
  const markerNeedsSnap = renderedBreakNeedsSnap || (block.attrs?.spacing?.before ?? 0) > 0 && block.attrs?.keepNext !== true && previousBlock?.kind !== "sectionBreak" || previousBlock?.kind === "table";
  const forcePageBreak = markerNeedsSnap && !markerAlreadySatisfied && pageHasVisibleBodyContent(page, blocksById);
  const followsAuthoredPageBreak = previousBlock?.kind === "pageBreak";
  const followsSectionBreak = previousBlock?.kind === "sectionBreak";
  const followsPageBreakingSection = followsSectionBreak && previousBlock.type !== "continuous";
  const followsCarriedSectionBoundary = state.type === "pageAdvance" && state.reason === "authoredBoundary" && state.boundary === "sectionBreak";
  const preserveSectionLeadingSpacing = (followsSectionBreak || followsCarriedSectionBoundary) && block.attrs?.spacingExplicit?.before === true;
  const markerAccountsForBoundary = forcePageBreak || markerAlreadySatisfied || followsAuthoredPageBreak || followsPageBreakingSection;
  return {
    pageAdvance: forcePageBreak ? PAGE_ADVANCE.PHYSICAL : PAGE_ADVANCE.NONE,
    suppressSpaceBefore: markerAccountsForBoundary && !preserveSectionLeadingSpacing,
    state: INITIAL_RENDERED_BREAK_STATE
  };
};
var recordReflowBoundary = (state, crossedPageBoundary) => crossedPageBoundary ? { type: "pageAdvance", reason: "reflowBoundary" } : state;
var reconcileAfterBlock = ({
  state,
  block,
  pageNumberBefore,
  pageNumberAfter,
  previousPage
}) => {
  if (isStructuralBreak(block)) {
    if (pageNumberAfter <= pageNumberBefore) {
      if (state.type === "pageAdvance" && state.reason === "authoredBoundary") {
        if (block.kind !== "sectionBreak") {
          return state.boundary === "sectionBreak" ? {
            type: "pageAdvance",
            reason: "authoredBoundary",
            boundary: "sectionBreak",
            nextHardBreak: "advance"
          } : state;
        }
        if (state.boundary === "sectionBreak") {
          return state;
        }
        return {
          type: "pageAdvance",
          reason: "authoredBoundary",
          boundary: "sectionBreak",
          nextHardBreak: "advance"
        };
      }
      return INITIAL_RENDERED_BREAK_STATE;
    }
    if (block.kind === "sectionBreak") {
      return {
        type: "pageAdvance",
        reason: "authoredBoundary",
        boundary: "sectionBreak",
        nextHardBreak: "coalesce"
      };
    }
    return {
      type: "pageAdvance",
      reason: "authoredBoundary",
      boundary: "hardBreak"
    };
  }
  if (block.kind === "paragraph" && isPaginationEmptyParagraph(block)) {
    return state;
  }
  if (block.kind === "paragraph" && block.runs.some((run) => run.kind === "renderedPageBreak")) {
    return INITIAL_RENDERED_BREAK_STATE;
  }
  if (pageNumberAfter <= pageNumberBefore) {
    return state.type === "pageAdvance" && state.reason === "authoredBoundary" ? INITIAL_RENDERED_BREAK_STATE : state;
  }
  const blockContinuedAcrossBoundary = previousPage?.fragments.some(({ blockId }) => blockId === block.id);
  return {
    type: "pageAdvance",
    reason: blockContinuedAcrossBoundary ? "reflowBoundary" : "ordinary"
  };
};
var isPaginationEmptyParagraph = (block) => !hasVisibleEmptyParagraphDecoration(block) && block.runs.every((run) => {
  if (run.kind === "text") {
    return run.text.trim().length === 0;
  }
  return run.kind === "tab" || run.kind === "lineBreak";
});
var hasVisibleEmptyParagraphDecoration = (block) => {
  if (block.attrs?.listMarker !== undefined && block.attrs.listMarker.length > 0 && block.attrs.listMarkerHidden !== true) {
    return true;
  }
  if (block.attrs?.shading) {
    return true;
  }
  return Object.values(block.attrs?.borders ?? {}).some((border) => border !== undefined && paintsCssBorder(border.style) && border.width !== 0);
};
var pageHasVisibleBodyContent = (page, blocksById) => {
  for (const fragment of page.fragments) {
    if (fragment.kind !== "paragraph") {
      return true;
    }
    const block = blocksById.get(String(fragment.blockId));
    if (block?.kind !== "paragraph" || !isPaginationEmptyParagraph(block)) {
      return true;
    }
  }
  return false;
};
var pageStartsWithPreviousParagraphContinuation = (page, previousBlock) => {
  if (previousBlock?.kind !== "paragraph") {
    return false;
  }
  return page.fragments.some((fragment) => fragment.kind === "paragraph" && String(fragment.blockId) === String(previousBlock.id) && fragment.continuesFromPrev === true);
};
var isStructuralBreak = (block) => block.kind === "pageBreak" || block.kind === "columnBreak" || block.kind === "sectionBreak";
export {
  INITIAL_RENDERED_BREAK_STATE,
  PAGE_ADVANCE,
  reconcileAfterBlock,
  reconcileBreakBeforeBlock,
  recordReflowBoundary
};
