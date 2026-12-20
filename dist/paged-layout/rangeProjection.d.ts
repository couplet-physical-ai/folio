/**
 * Shared range → paged-canvas rectangle projection.
 *
 * Folio's editor lives off-screen, so features that paint over the
 * document (anonymization highlights, template-directive widgets)
 * must project their `{ from, to }` PM ranges onto container-space
 * rectangles. This mirrors the SelectionOverlay flow: prefer real
 * painted-DOM rects (correct for indents, tabs, justified text, line
 * wraps) and fall back to the layout-coordinate `selectionToRects`
 * projection only for ranges whose DOM spans aren't mounted yet
 * (initial paint, off-screen pages).
 */
import { type OpStory } from "@stll/docx-core/ops";
import type { SelectionRect } from "../layout-bridge/engine/selectionRects.js";
import type { FlowBlock, Layout, Measure } from "../layout-engine/types.js";
/**
 * An editor range to paint. `story` names the editor document `from` and `to`
 * count in; the body when absent. Only body ranges fall back to the layout
 * where their spans are not painted yet.
 */
export type ProjectableRange = {
    from: number;
    to: number;
    story?: OpStory;
};
export type ProjectedRange<T extends ProjectableRange> = {
    range: T;
    rects: SelectionRect[];
};
export type RangeProjectionContext = {
    pagesContainer: HTMLElement;
    zoom: number;
    layout: Layout | null;
    blocks: FlowBlock[];
    measures: Measure[];
};
/**
 * Stable text-column left edge in container space: the minimum painted run-span
 * left on the first page. Gutter widgets (e.g. the block-directive rail) anchor
 * to this instead of a single re-projected range's `rects[0].x`, which can flip
 * horizontally between paint passes while content above reflows. The page's
 * left margin is fixed, so this value holds steady as text is edited.
 */
export declare const measureContentLeft: (pagesContainer: HTMLElement, zoom: number) => number | null;
/**
 * One page's body-content vertical extent in container space. `.layout-page-content`
 * is inset by the page margins, so its box excludes the header/footer and the
 * inter-page gap — exactly the region a gutter rail is allowed to paint over.
 */
export type PageContentBand = {
    /** 0-based page index (from `data-page-number` minus one). */
    pageIndex: number;
    /** Top of the body content area, container space. */
    top: number;
    /** Bottom of the body content area, container space. */
    bottom: number;
};
/**
 * Left-margin geometry the block-directive rails need in one measurement pass:
 * the text-column left edge (rail anchor), the usable left-margin width (gutter
 * budget), and each page's body-content band (so a rail can be clipped per page
 * instead of running across page breaks). Measured O(pages), never per-range.
 */
export type DirectiveGutterGeometry = {
    /** Text-column left edge, container space. Rails anchor here. */
    contentLeft: number;
    /** Usable left-margin width: `contentLeft - pageLeftEdge`. Drives the budget. */
    marginWidth: number;
    /** Per-page body-content vertical bands, in document order. */
    pageBands: PageContentBand[];
};
export declare const measureDirectiveGutter: (pagesContainer: HTMLElement, zoom: number) => DirectiveGutterGeometry | null;
/**
 * Computed text style of the painted run at a PM position. Overlays
 * that paint substituted text over the pages (template fill preview,
 * AI suggestion replacement) copy these so the injected text matches
 * the surrounding run instead of the overlay container's base font.
 */
export type ProjectedRunFont = {
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    fontStyle: string;
    letterSpacing: string;
    color: string;
};
/**
 * Sample the painted-run text style at each position in a single walk
 * over the rendered run spans. Positions outside the rendered buffer
 * (virtualized pages) simply stay absent from the result; callers fall
 * back to the overlay's inherited font.
 */
export declare const collectRunFontsAtPmPositions: (pagesContainer: HTMLElement, positions: readonly number[]) => Map<number, ProjectedRunFont>;
export declare const projectRangesToRects: <T extends ProjectableRange>(ranges: readonly T[], ctx: RangeProjectionContext) => Promise<ProjectedRange<T>[]>;
