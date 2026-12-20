import type { FlowBlock, Page } from "./types.js";
export type RenderedBreakState = {
    type: "noPageAdvance";
} | {
    type: "pageAdvance";
    reason: "ordinary" | "reflowBoundary";
} | {
    type: "pageAdvance";
    reason: "authoredBoundary";
    boundary: "hardBreak";
} | {
    type: "pageAdvance";
    reason: "authoredBoundary";
    boundary: "sectionBreak";
    nextHardBreak: "coalesce" | "advance";
};
export declare const INITIAL_RENDERED_BREAK_STATE: RenderedBreakState;
type ReconcileBeforeBlockOptions = {
    state: RenderedBreakState;
    block: FlowBlock;
    previousBlock: FlowBlock | undefined;
    page: Page;
    blocksById: ReadonlyMap<string, FlowBlock>;
    hasExplicitPageBreak: boolean;
    renderedBreakNeedsSnap: boolean;
};
export declare const PAGE_ADVANCE: {
    readonly COALESCED: "coalesced";
    readonly NONE: "none";
    readonly PHYSICAL: "physical";
};
type PageAdvance = (typeof PAGE_ADVANCE)[keyof typeof PAGE_ADVANCE];
type BreakDecision = {
    pageAdvance: PageAdvance;
    suppressSpaceBefore: boolean;
    state: RenderedBreakState;
};
/**
 * Reconcile an authored or cached break before laying out one block.
 *
 * Cached markers describe a boundary at a paragraph, not an ordinal page.
 * Natural reflow may therefore satisfy the marker before layout reaches it.
 * Every marker consumes the accumulated advance state so later markers make
 * independent decisions.
 */
export declare const reconcileBreakBeforeBlock: ({ state, block, previousBlock, page, blocksById, hasExplicitPageBreak, renderedBreakNeedsSnap, }: ReconcileBeforeBlockOptions) => BreakDecision;
export declare const recordReflowBoundary: (state: RenderedBreakState, crossedPageBoundary: boolean) => RenderedBreakState;
type ReconcileAfterBlockOptions = {
    state: RenderedBreakState;
    block: FlowBlock;
    pageNumberBefore: number;
    pageNumberAfter: number;
    previousPage: Page | undefined;
};
/** Record page movement and carry authored boundaries across pagination-empty paragraphs. */
export declare const reconcileAfterBlock: ({ state, block, pageNumberBefore, pageNumberAfter, previousPage, }: ReconcileAfterBlockOptions) => RenderedBreakState;
export {};
