import type { FolioAIEditSnapshot } from "../ai-edits/types.js";
/** Painted geometry for one AI-snapshot block in scroll-content coordinates. */
export type BlockRect = {
    blockId: string;
    /** One-based painted page number. */
    page: number;
    /** Pixels from the scroll root's content origin. */
    top: number;
    /** Pixels from the scroll root's content origin. */
    left: number;
    width: number;
    height: number;
};
export type ReadBlockRectsOptions = {
    blockIds: readonly string[];
    snapshot: FolioAIEditSnapshot;
    pagesContainer: HTMLElement;
    scrollRoot: HTMLElement;
};
/**
 * Measure painted snapshot blocks relative to one editor's scroll root.
 *
 * Missing snapshot ids and blocks on unpainted virtual pages are omitted. Each
 * requested block is measured at most once; painted elements are collected in
 * one DOM query per relevant page.
 */
export declare const readBlockRects: ({ blockIds, snapshot, pagesContainer, scrollRoot, }: ReadBlockRectsOptions) => ReadonlyMap<string, BlockRect>;
/** Subscribe to instance-scoped painted-page changes. */
export declare const onPaintedLayoutChange: (pagesContainer: HTMLElement, listener: () => void) => (() => void);
