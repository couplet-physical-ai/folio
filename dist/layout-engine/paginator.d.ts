/**
 * Paginator - manages page state during layout
 *
 * Tracks the current page, cursor position, and available space.
 * Creates new pages when content doesn't fit.
 */
import type { ColumnLayout, FootnoteSeparatorBand, Fragment, Page, PageHeaderFooterRefs, PageMargins, SectionPageNumbering } from "./types.js";
/** The body column a page always keeps: one point, in CSS pixels. */
export declare const MIN_BODY_COLUMN_HEIGHT: number;
/**
 * Current state of a page being laid out.
 */
export type PageState = {
    /** The page being built. */
    page: Page;
    /** Current Y position (cursor) from page top. */
    cursorY: number;
    /** Current column index (0-based). */
    columnIndex: number;
    /** Top margin of content area. */
    topMargin: number;
    /**
     * Bottom boundary of usable body content area.
     * Equals `pageBottom - footnoteHeight`. Recomputed when footnote
     * demand grows (a line carrying a fn ref is placed on this page).
     */
    contentBottom: number;
    /** Raw bottom of content area (page height - bottom margin); excludes fn area. */
    rawContentBottom: number;
    /** Total height reserved for footnotes on this page (grows as refs are placed). */
    footnoteHeight: number;
    /** Static reservation supplied by a layout retry. */
    footnoteHeightFloor: number;
    /** Footnote demand discovered while placing reference-bearing content. */
    footnoteDemandHeight: number;
    /** Accumulated trailing spacing (space after previous block). */
    trailingSpacing: number;
};
/**
 * Options for creating a paginator.
 */
export type PaginatorOptions = {
    /** Page size (width, height). */
    pageSize: {
        w: number;
        h: number;
    };
    /** Page margins. */
    margins: PageMargins;
    /** Swap left/right margins on even physical pages. */
    mirrorMargins?: boolean;
    /**
     * Margins applied only to the very first page (page 1) of the paginator.
     * Used when a `<w:titlePg/>`-enabled section needs different margins for
     * its title page (typically extended top margin to clear an overflowing
     * first-page header) vs. its body pages. Pages 2+ use `margins`.
     */
    firstPageMargins?: PageMargins;
    /** Per-section body margins used on even authored page numbers. */
    sectionEvenPageMargins?: (PageMargins | undefined)[];
    /** Per-section body margins used on the first page of a `w:titlePg` section. */
    sectionFirstPageMargins?: (PageMargins | undefined)[];
    /** Page-number policy for the initial section. */
    pageNumbering?: SectionPageNumbering;
    /** Column configuration (optional). */
    columns?: ColumnLayout;
    /** Per-page footnote reserved heights (pageNumber → height in pixels). */
    footnoteReservedHeights?: Map<number, number>;
    /**
     * Note demand a page starts with (pageNumber → height in pixels, separator
     * included): the rest of a note continued from an earlier page. The page's
     * own notes add to it.
     */
    footnoteCarriedHeights?: Map<number, number>;
    /**
     * The measured `w:separator` footnote story each footnote area opens with.
     * Absent, {@link DEFAULT_FOOTNOTE_SEPARATOR_BAND}.
     */
    footnoteSeparator?: FootnoteSeparatorBand;
    /** Header/footer refs by section index. */
    sectionHeaderFooterRefs?: PageHeaderFooterRefs[];
    /** Callback when a new page is created. */
    onNewPage?: (state: PageState) => void;
};
type ForcePageBreakOptions = {
    coalesceBlankPage?: boolean;
    /**
     * A paragraph starting at the top of the page this break opens drops its
     * leading spacing, as on a page that overflow opened: set for a run-level
     * `w:br w:type="page"`, and for `w:pageBreakBefore` where compatibility
     * settings say so.
     */
    dropsLeadingSpacing?: boolean;
};
/**
 * Content that opens every page created while a flow continues from an
 * earlier page (a note area's continuation separator). Called with the new
 * page's state and the first column's box; returns the height it placed,
 * which the page's flow then starts below.
 */
export type PageTopContinuation = (state: PageState, x: number, width: number) => number;
export declare const SECTION_START_PLACEMENT: {
    readonly CONTINUOUS: "continuous";
    readonly NEXT_PAGE: "nextPage";
};
type SectionStartPlacement = (typeof SECTION_START_PLACEMENT)[keyof typeof SECTION_START_PLACEMENT];
type StartSectionOptions = {
    sectionIndex: number;
    pageNumbering?: SectionPageNumbering;
    placement?: SectionStartPlacement;
};
/** Calculate active column widths, preferring authored unequal widths. */
export declare function calculateColumnWidths(pageWidth: number, leftMargin: number, rightMargin: number, columns: ColumnLayout): number[];
/** Resolve every column's absolute page X in one pass. */
export declare function calculateColumnLefts(leftMargin: number, columnWidths: readonly number[], columns: ColumnLayout): number[];
type ResolveColumnLeftOptions = {
    leftMargin: number;
    columnWidths: readonly number[];
    columns: ColumnLayout;
    columnIndex: number;
};
/** Resolve an active column's absolute page X from the shared width/gap model. */
export declare function resolveColumnLeft({ leftMargin, columnWidths, columns, columnIndex, }: ResolveColumnLeftOptions): number;
/**
 * Creates a paginator for managing page layout state.
 */
export declare function createPaginator(options: PaginatorOptions): {
    /** All pages created so far. */
    readonly pages: Page[];
    /** All page states. */
    states: PageState[];
    /** Column width in pixels (use getColumnWidth() for current value after updates). */
    readonly columnWidth: number;
    /** Height the footnote separator story takes on a page that cites a note. */
    readonly footnoteSeparatorHeight: number;
    /** Get current column layout (returns copy to prevent external mutation). */
    readonly columns: {
        count: number;
        gap: number;
        equalWidth?: boolean;
        widths?: number[];
        gaps?: number[];
        separator?: boolean;
    };
    /** Get current state. */
    getCurrentState: () => PageState;
    /** Get available height in current column. */
    getAvailableHeight: () => number;
    /** Full content height of a fresh page in the active section. */
    getContentHeight: () => number;
    /** Get content width for the active section. */
    getContentWidth: () => number;
    /** Check if height fits in current column. */
    fits: (height: number) => boolean;
    /** Ensure height fits, advancing if needed. */
    ensureFits: {
        (height: number): PageState;
        (options: {
            requiredHeight: number;
            freshColumnHeight?: number;
        }): PageState;
    };
    isAtFreshColumnRegion: () => boolean;
    /** Add a fragment to current page. */
    addFragment: (fragment: Fragment, height: number, spaceBefore?: number, spaceAfter?: number) => {
        state: PageState;
        x: number;
        y: number;
    };
    /** Add an already-positioned fragment without advancing normal flow. */
    addUnflowedFragment: (fragment: Fragment) => PageState;
    /** Reserve additional footnote area on the current page. */
    addFootnoteHeight: (additionalHeight: number, footnoteIds?: number[]) => void;
    /** Force a page break. */
    forcePageBreak: (breakOptions?: ForcePageBreakOptions) => PageState;
    /** Reuse the current sheet while advancing authored page ordinals. */
    coalescePageBreak: () => PageState;
    /** Reuse an already blank current page for the active section/layout. */
    retargetCurrentBlankPage: () => boolean;
    /** Force a column break. */
    forceColumnBreak: () => PageState;
    /** Get X position for column. */
    getColumnX: (columnIndex: number) => number;
    /** Update column layout (for section breaks). */
    updateColumns: (newColumns: ColumnLayout) => void;
    /** Update page size/margins for subsequent pages. */
    updatePageLayout: (newPageSize?: {
        w: number;
        h: number;
    }, newMargins?: PageMargins, applyImmediately?: boolean) => void;
    /** Mark the next created page as the first page of a new section. */
    startSection: ({ sectionIndex, pageNumbering, placement, }: StartSectionOptions) => void;
    /** Set (or clear) the content that opens each page a flow continues onto. */
    setPageTopContinuation: (continuation: PageTopContinuation | undefined) => void;
};
export type Paginator = ReturnType<typeof createPaginator>;
export {};
