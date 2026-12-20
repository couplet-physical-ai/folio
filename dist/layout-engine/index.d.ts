/**
 * Layout Engine - Main Entry Point
 *
 * Converts blocks + measures into positioned fragments on pages.
 */
import type { FlowBlock, Layout, LayoutOptions, Measure } from "./types.js";
export * from "./types.js";
export { createPaginator } from "./paginator.js";
export type { PageState, PaginatorOptions, Paginator } from "./paginator.js";
export { computeKeepNextChains, planKeepNextGroup, hasKeepLines, hasPageBreakBefore, } from "./keep-together.js";
export type { KeepNextChain, KeepNextGroupInput, KeepNextGroupPlan, } from "./keep-together.js";
export { resolveSectionHeaderFooterRefs } from "./headerFooterRefs.js";
export { scheduleSectionBreak, applyPendingToActive, createInitialSectionState, getEffectiveMargins, getEffectivePageSize, getEffectiveColumns, } from "./section-breaks.js";
export type { SectionState, BreakDecision } from "./section-breaks.js";
export { assertExhaustiveFlowBlock, findPageIndexContainingPmPos, } from "./pmPageIndex.js";
export { collectSectionConfigs } from "./sectionLayout.js";
export type { SectionLayoutConfig } from "./sectionLayout.js";
export { getHeaderRowsHeight } from "./tableLayout.js";
/**
 * Apply contextual spacing suppression (OOXML §17.3.1.9).
 *
 * Contextual spacing applies independently to each paragraph: suppress the
 * current paragraph's spaceAfter when it opts in, and the next paragraph's
 * spaceBefore when it opts in, provided both paragraphs share a style. Two
 * absent style ids both refer to the document's default paragraph style.
 *
 * This mutates the block attrs in-place before layout runs.
 */
export declare function applyContextualSpacing(blocks: FlowBlock[]): void;
/**
 * Layout a document: convert blocks + measures into pages with positioned fragments.
 *
 * A reference discovered after the first column has already been placed can shrink the
 * shared body band below earlier-column fragments. Retry those documents with the observed
 * reservations as page floors so every column participates in the same footnote geometry.
 */
export declare function layoutDocument(blocks: FlowBlock[], measures: Measure[], options: LayoutOptions): Layout;
