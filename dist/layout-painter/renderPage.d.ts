/**
 * Page Renderer
 *
 * Renders a single page from Layout data to DOM elements.
 * Each page contains positioned fragments within a content area.
 */
import type { RunningStyleReferences } from "../fields/runningStyleReferences.js";
import { type DocumentFontFacts } from "../fonts/documentFontFacts.js";
import type { FootnoteContent, FootnoteSeparatorBand, FootnoteWindow, HeaderFooterContent, ImageRun, Page } from "../layout-engine/types.js";
import type { BorderSpec, PreviewDescriptor, Theme, Watermark } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type AnchoredImagePosition, type PageGeometry } from "./anchoredImagePosition.js";
import type { BlockLookup } from "./index.js";
import type { RenderContext } from "./renderUtils.js";
/**
 * Page-level floating image that has been extracted from paragraphs.
 * These are positioned absolutely within the page's content area.
 */
export type PageFloatingImage = {
    src: string;
    preview?: PreviewDescriptor;
    width: number;
    height: number;
    alt?: string;
    transform?: string;
    /**
     * Opacity in [0, 1] from `<a:alphaModFix amt>`. Undefined / 1 means fully
     * opaque. eigenpal #424 (opacity render pipeline).
     */
    opacity?: number;
    brightness?: number;
    contrast?: number;
    /** Which side: 'left' for left margin, 'right' for right margin */
    side: "left" | "right";
    /** X position relative to content area (0 = left edge of content) */
    x: number;
    /** Y position relative to content area (0 = top of content) */
    y: number;
    /** Wrap distances */
    distTop: number;
    distBottom: number;
    distLeft: number;
    distRight: number;
    /** ProseMirror start position for click-to-select */
    pmStart?: number;
    /** ProseMirror end position */
    pmEnd?: number;
    /** OOXML wrapText: which side(s) TEXT flows on */
    wrapText?: "bothSides" | "left" | "right" | "largest";
    /** Wrap type (square, tight, through, topAndBottom, behind, inFront) */
    wrapType?: string;
    /**
     * Whether this image creates a text-wrap exclusion zone (line widths shrink
     * around it). False for `behind`/`inFront` (wrapNone) and `topAndBottom`.
     */
    affectsTextWrap: boolean;
    /**
     * Whether this image paints behind body text. True only for `wrapType ===
     * "behind"` — the page-level layer is split into a behind-text and
     * above-text layer so wrapNone semantics survive in the DOM.
     */
    behindDoc: boolean;
};
type FloatingTableBandOptions = {
    contentX: number;
    tableWidth: number;
    contentWidth: number;
    distLeft: number;
    distRight: number;
};
export declare const floatingTableReservesBand: ({ contentX, tableWidth, contentWidth, distLeft, distRight, }: FloatingTableBandOptions) => boolean;
/**
 * CSS class names for page elements
 */
export declare const PAGE_CLASS_NAMES: {
    page: string;
    content: string;
    header: string;
    footer: string;
};
export type { RenderContext } from "./renderUtils.js";
export declare const getDefaultPageFontFamily: () => string;
export type { HeaderFooterContent } from "../layout-engine/types.js";
/**
 * A single footnote item ready for rendering at page bottom.
 */
export type FootnoteRenderItem = {
    /** Stable story id used by editable-note surfaces. */
    noteId?: number;
    /** Display number (e.g. "1", "2") */
    displayNumber: string;
    /** Plain text content */
    text?: string;
    /** Pre-measured structured footnote content. */
    content?: Pick<FootnoteContent, "blocks" | "measures" | "height">;
};
/**
 * Options for rendering a page
 */
/** Everything a replacement page renderer is handed. */
export type PaintPageRequest = {
    readonly page: Page;
    readonly context: RenderContext;
    readonly options: RenderPageOptions;
};
export type RenderPageOptions = {
    embeddedFontFamilyMap?: ReadonlyMap<string, string>;
    documentFontFacts?: DocumentFontFacts;
    /** Document to create elements in (default: window.document) */
    document?: Document;
    runningStyleReferences?: RunningStyleReferences;
    /** Section index -> page count in that section, for SECTIONPAGES fields. */
    sectionPageCounts?: ReadonlyMap<number, number>;
    /** Custom page class name */
    pageClassName?: string;
    /** Show page borders (for debugging) */
    showBorders?: boolean;
    /** Background color for pages */
    backgroundColor?: string;
    /** Drop shadow on pages */
    showShadow?: boolean;
    /** Show the effective body-content boundary for each page. */
    showMarginGuides?: boolean;
    /** CSS color used for margin guides. */
    marginGuideColor?: string;
    /** Header content to render (used for all pages, or pages 2+ when titlePg is set). */
    headerContent?: HeaderFooterContent;
    /** Footer content to render (used for all pages, or pages 2+ when titlePg is set). */
    footerContent?: HeaderFooterContent;
    /** Header content by part relationship id, used for section-scoped rendering. */
    headerContentByRId?: ReadonlyMap<string, HeaderFooterContent>;
    /** Footer content by part relationship id, used for section-scoped rendering. */
    footerContentByRId?: ReadonlyMap<string, HeaderFooterContent>;
    /** Header content for the first page only (when titlePg is set). */
    firstPageHeaderContent?: HeaderFooterContent;
    /** Footer content for the first page only (when titlePg is set). */
    firstPageFooterContent?: HeaderFooterContent;
    /** Whether different first page headers/footers are enabled (w:titlePg). */
    titlePg?: boolean;
    /** Distance from page top to header content. */
    headerDistance?: number;
    /** Distance from page bottom to footer content. */
    footerDistance?: number;
    /** Block lookup for rendering actual content. */
    blockLookup?: BlockLookup;
    /** OOXML page borders from section properties. */
    pageBorders?: {
        top?: BorderSpec;
        bottom?: BorderSpec;
        left?: BorderSpec;
        right?: BorderSpec;
        display?: "allPages" | "firstPage" | "notFirstPage";
        offsetFrom?: "page" | "text";
        zOrder?: "front" | "back";
    };
    /** Theme for resolving border colors. */
    theme?: DeepReadonly<Theme> | null;
    /** Footnotes to render at the bottom of this page. */
    footnoteArea?: FootnoteRenderItem[];
    /**
     * Document watermark to paint behind page content. Applies to every
     * page that doesn't have a more specific match in
     * `watermarkByHeaderRId` — the right shape for single-header
     * documents.
     */
    watermark?: Watermark;
    /**
     * Per-header-rId watermarks. When a section uses titlePg, even/odd,
     * or section-scoped headers, each page's active header may carry a
     * different watermark; this map lets `applySectionHeaderFooterOptions`
     * select the right one without painting one header's watermark over
     * the others.
     */
    watermarkByHeaderRId?: ReadonlyMap<string, Watermark>;
    /**
     * Resolved image src for a picture watermark. The renderer cannot
     * resolve `imageRId` itself — relationship-id → asset URL belongs to
     * the package layer; without a resolved src a picture watermark is
     * silently skipped.
     */
    watermarkImageSrc?: string;
    /**
     * Paints the page in place of this module, returning the finished element.
     *
     * The one seam a second page renderer needs: everything around it (page
     * shells, virtualization, the fingerprint comparison, the intersection
     * observer, the painted event) is a page-container concern rather than a
     * painting one, and stays shared. Returning `null` falls back to this
     * module for that page, so a renderer that cannot express a page yields
     * rather than painting it wrong.
     */
    paintPage?: (request: PaintPageRequest) => HTMLElement | null;
};
export { emuToPixels, isFloatingImageRun } from "./renderUtils.js";
/**
 * Page geometry needed to translate OOXML `relativeFrom` anchors into
 * painter coordinates. All values are in CSS pixels. Mirrors the upstream
 * (eigenpal docx-editor) `PageGeometry` shape introduced in #424 so the
 * anchor math stays identical across the two codebases.
 */
export type { PageGeometry } from "./anchoredImagePosition.js";
export type { AnchoredImagePosition } from "./anchoredImagePosition.js";
/**
 * Resolve the on-page coordinates of an anchored floating image.
 *
 * Pure function — no DOM, no side effects — so the math is unit-testable
 * without spinning up a full page render. Used by
 * `extractFloatingImagesFromParagraph` for body anchors; mirrors the
 * upstream painter helper introduced in eigenpal #424.
 *
 * The OOXML position is `posOffset` (EMUs from the relativeFrom origin)
 * XOR `align` (symbolic top|center|bottom / left|center|right). When
 * neither is present, the spec means "anchor at the band origin"; for
 * paragraph/line that's the paragraph itself, otherwise the band origin
 * picked by `relativeFrom`.
 */
export declare function resolveAnchoredImagePosition(imgRun: ImageRun, fragmentY: number, geometry: PageGeometry): AnchoredImagePosition;
/**
 * Render floating images into a page-level layer.
 *
 * `layerMode === "behind"` paints below body text (used for `behindDoc`
 * wrapNone images, e.g. full-page letterhead backgrounds). `"front"` paints
 * above text (default for `inFront` wrapNone and side-wrapping images).
 */
export declare function renderFloatingImagesLayer(floatingImages: PageFloatingImage[], doc: Document, layerMode?: "front" | "behind"): HTMLElement;
/**
 * Calculate the painter's actual footnote-area height in pixels:
 * separator slot + per-footnote content (or fallback line) + per-footnote
 * `marginBottom` spacing the painter applies in `renderFootnoteArea`. Used
 * to clamp the paginator's reservation if it under-estimated, so dense
 * stacks never overflow past the page bottom. Mirrors the upstream helper
 * from eigenpal/docx-editor#485, extended for folio's fallback rendering
 * and any wrapper margin so the helper matches the painted stack.
 */
export declare function calculateFootnoteAreaRenderHeight(footnotes: FootnoteRenderItem[], windows?: readonly FootnoteWindow[], separator?: FootnoteSeparatorBand): number;
/**
 * How much of the column the rule over a page's footnotes spans: a third for
 * the separator, all of it for the continuation separator that opens an area
 * whose first note continues from an earlier page.
 */
export declare function footnoteAreaSeparatorWidthFraction(firstNoteId: number | undefined, windows: readonly FootnoteWindow[] | undefined): number;
/**
 * Render the footnote area at the bottom of a page.
 * Includes a separator line (a third of the width, the full width when the
 * area opens with a continued note) and footnote entries.
 */
export declare function renderFootnoteArea(footnotes: FootnoteRenderItem[], contentWidth: number, doc: Document, context: RenderContext, windows?: readonly FootnoteWindow[], separatorBand?: FootnoteSeparatorBand): HTMLElement;
/**
 * Render a single page to DOM
 *
 * @param page - The page to render
 * @param context - Rendering context
 * @param options - Rendering options
 * @returns The page DOM element
 */
export declare function renderPage(page: Page, context: RenderContext, options?: RenderPageOptions): HTMLElement;
/**
 * Which header and footer part a page selects, by `w:titlePg` and
 * `w:evenAndOddHeaders`. Exported because a second consumer needs to tell "this
 * page selects no part" from "this page selects a part nobody supplied", and
 * recomputing the rule to answer that is how the two would come to disagree
 * about which header a page carries. `undefined` means the page selects none.
 */
export declare function selectSectionHeaderFooterRIds(page: Page): {
    headerRId: string | undefined;
    footerRId: string | undefined;
};
export declare function applySectionHeaderFooterOptions(page: Page, pageOptions: RenderPageOptions, options: RenderPageOptions): boolean;
/**
 * Compute a fingerprint string for a page that changes when its content changes.
 * Used to detect which pages need re-rendering on incremental updates.
 */
export declare function computePageFingerprint(page: Page, blockLookup?: BlockLookup, footnotes?: readonly FootnoteRenderItem[]): string;
/**
 * Render multiple pages to a container with virtualization for large documents.
 *
 * For documents with fewer than VIRTUALIZATION_THRESHOLD pages, all pages
 * are rendered eagerly. For larger documents, only pages near the visible
 * viewport are fully rendered — off-screen pages are lightweight shells
 * with correct dimensions to preserve scroll position.
 *
 * An IntersectionObserver watches page elements and populates/clears
 * content as pages scroll into and out of view.
 */
export declare function renderPages(pages: Page[], container: HTMLElement, options?: RenderPageOptions & {
    pageGap?: number;
    footnotesByPage?: Map<number, FootnoteRenderItem[]>;
}): void;
export declare const PAINTER_PAINTED_EVENT: "painter:painted";
export type PainterPaintedDetail = {
    container: HTMLElement;
    pageCount: number;
};
/**
 * Paint `shell` and its buffer neighbours now, ahead of the observer, so a
 * navigation can scroll straight onto painted content instead of passing blank
 * shells. No-op for containers `renderPages` did not virtualize.
 */
export declare function renderPagesAround(container: HTMLElement, shell: HTMLElement): void;
/**
 * Force every virtualized page shell in `container` to be fully rendered.
 *
 * Virtualization keeps off-screen pages as empty shells, so cloning the pages
 * container for print (or any DOM snapshot) yields blank pages past the visible
 * band. Callers that need every page populated — print, export-to-HTML, pdf
 * snapshot — should call this first.
 *
 * No-op for small documents (rendered eagerly) or containers that were never
 * managed by `renderPages`. Returns the number of shells populated by this
 * call (useful for tests).
 *
 * Ported from eigenpal/docx-editor `layout-painter/renderPage/virtualization.ts`.
 */
export declare function renderAllPagesNow(container: HTMLElement): number;
/**
 * Find the page shell whose layout fragments cover (or are nearest
 * before) a given ProseMirror position. Returns null if the
 * container has no virtualization state — callers should fall back
 * to the cheaper run-level DOM query in that case.
 *
 * Uses the layout-side Page records (always present even when a
 * page's content hasn't rendered yet under virtualization), so the
 * caller can scroll to the correct page shell and let the
 * IntersectionObserver populate it on demand. This avoids the
 * "many clicks to arrive" failure mode where a per-run DOM query
 * only finds runs in the currently-rendered buffer and steps the
 * viewport one buffer at a time.
 */
export declare function findPageShellForPmPos(container: HTMLElement, pmPos: number): {
    element: HTMLElement;
    isExact: boolean;
} | null;
