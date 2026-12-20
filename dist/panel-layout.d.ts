/**
 * One layout model for the editor's side panels: the page is centred between
 * a start track (the document outline) and an end track (the comments).
 *
 * The editor measures the width it has once, and this module decides how
 * each panel is presented. Every track the page shares the row with is
 * counted here, so the page, the outline and the comments cannot overlap.
 * Explicitly opening the outline gives it a clamped track beside the viewport;
 * comments keep their existing column-or-drawer behavior.
 *
 * Space goes to the page first, then the outline rail, then the comments
 * column, then the full outline column:
 *
 * - comments: a column when the page, the comments and the outline rail fit;
 *   otherwise a drawer.
 * - outline: a column when it fits beside the page and comments; otherwise a
 *   rail of heading ticks when that fits, or a toolbar toggle for the opened track.
 *
 * The tier names the result: `wide` when every panel has its full column,
 * `medium` when the outline is a rail, `narrow` when a panel is a drawer.
 * The thresholds derive from the page width (at the current zoom) and the
 * panel widths below, never from fixed breakpoints: a zoomed-out page or a
 * landscape section moves them.
 */
/** Widths, in CSS pixels, every tier is derived from. */
export declare const PANEL_METRICS: {
    /** The outline column in the `wide` tier, border included. */
    readonly outlineColumnWidth: 256;
    /** The outline rail in the `medium` tier, border included. */
    readonly outlineRailWidth: 32;
    /** Minimum width and height of a shared panel control. */
    readonly controlMinimumSize: 32;
    /** A comment card column. */
    readonly commentsWidth: 280;
    /** Space between the page edge and the comment cards, and after them. */
    readonly commentsGap: 12;
    /** Canvas kept clear on either side of the page. */
    readonly pageMargin: 20;
    /** An outline or comments drawer, capped by the width it opens over. */
    readonly drawerWidth: 304;
};
/** Width the comments take beside the page: gap, cards, gap. */
export declare const COMMENTS_TRACK_WIDTH: number;
export type PanelLayoutTier = "wide" | "medium" | "narrow";
/** How the outline is shown: a column, tick rail, drawer, or explicitly opened track. */
export type OutlinePresentation = "none" | "column" | "rail" | "drawer" | "expanded";
/** How the comments are shown: a column beside the page, a drawer, or not at all. */
export type CommentsPresentation = "hidden" | "column" | "drawer";
export type PanelLayoutInput = {
    /** Width of the row the outline track and the scroll viewport share, scrollbar excluded. */
    availableWidth: number;
    /** Width of the widest page at the current zoom. */
    pageWidth: number;
    /** Whether the document outline is absent, available, or explicitly opened. */
    outline: "absent" | "available" | "expanded";
    /** Whether the user (or the auto-open) wants the comments shown. */
    comments: "closed" | "open";
};
export type PanelLayout = {
    tier: PanelLayoutTier;
    outline: OutlinePresentation;
    comments: CommentsPresentation;
    /** Width of the outline track at the page's start (outside the scroll viewport). */
    outlineTrackWidth: number;
    /** Width reserved after the page inside the scroll viewport for the comments. */
    commentsGutter: number;
    /** Scroll viewport width: the available width less the outline track. */
    contentWidth: number;
    /** Comments column start in the scroll viewport; null unless a column at a known width. */
    commentsColumnStart: number | null;
    /** Smallest available width for each tier, for the same page and panels. */
    thresholds: {
        wide: number;
        medium: number;
    };
};
/**
 * The smallest available width for each tier with the comments wanted as
 * given: `wide` fits every column, `medium` fits the outline rail and the
 * comments column.
 */
export declare const panelLayoutThresholds: ({ pageWidth, outline, comments, }: Omit<PanelLayoutInput, "availableWidth">) => PanelLayout["thresholds"];
/**
 * Where a comments column starts beside the page: a gap after the page's end
 * edge, kept inside the surface it is positioned on. Both values are in that
 * surface's CSS pixels.
 */
export declare const commentsColumnStart: (pageEnd: number, surfaceWidth: number) => number;
/** Decide each panel's presentation for the width the editor has. */
export declare const computePanelLayout: (input: PanelLayoutInput) => PanelLayout;
/** Which drawer is open over the page: at most one at a time. */
export type PanelOverlay = "none" | "outline" | "comments";
/**
 * The outline presentation a layout is asked for: an opened outline takes a
 * track of its own beside the page rather than a drawer over it.
 */
export declare const requestedOutline: (overlay: PanelOverlay, outline: PanelLayoutInput["outline"]) => PanelLayoutInput["outline"];
/** An overlay stays open only while its panel is still opened by it. */
export declare const overlayAfterLayout: (overlay: PanelOverlay, layout: Pick<PanelLayout, "outline" | "comments">) => PanelOverlay;
