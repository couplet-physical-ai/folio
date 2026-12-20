/**
 * A footnote taller than the room its page leaves continues on the next page.
 *
 * The note's reference line keeps its page as long as the note's first lines
 * fit below it, and the note fills what is left of the page. What remains opens
 * the next page's note area, ahead of that page's own notes, and the body there
 * moves up to make room. A note never breaks through a line: each page shows a
 * window of the note between two line bottoms, and widow/orphan control in the
 * note's paragraphs keeps two of their lines on each side of a break. A page
 * whose area opens with the rest of a note opens it with the
 * `w:continuationSeparator` story (§17.11.23) instead of the `w:separator` one.
 */
import type { FootnoteContent, FootnoteSeparatorBand, FootnoteWindow, Layout, Page } from "./types.js";
type NoteContent = Pick<FootnoteContent, "measures" | "height"> & Partial<Pick<FootnoteContent, "blocks">>;
/** What each note's reference reserves on a page of this content height. */
export declare const footnoteReservationHeights: (heights: ReadonlyMap<number, number>, contentHeight: number) => Map<number, number>;
/** One block of a note, in the note's own heights. */
export type NoteBlockExtent = {
    /** Below each line of a paragraph or each row of a table; none otherwise. */
    readonly partBottoms: readonly number[];
    readonly bottom: number;
};
/**
 * Where each of a note's blocks ends, and each of its lines or rows: the
 * heights a window of the note is cut at.
 */
export declare const footnoteBlockExtents: (content: NoteContent) => NoteBlockExtent[];
/** Every height a window of the note may end at, ascending, the note's end last. */
export declare const footnoteBreakOffsets: (content: NoteContent) => number[];
/** Whether a page's window of a note shows the line, row or block ending at `bottom`. */
export declare const footnoteWindowShows: (window: FootnoteWindow, bottom: number) => boolean;
/**
 * The least of each note that must fit below its reference for the reference
 * line to keep its page: the note's first lines up to its first allowed cut,
 * counted as `heights` counts the whole note (with the entry's own margin).
 */
export declare const footnoteHeadHeights: (contentById: ReadonlyMap<number, NoteContent>, heights: ReadonlyMap<number, number>) => Map<number, number>;
type PlanOptions = {
    pages: readonly Page[];
    contentById: ReadonlyMap<number, NoteContent>;
    /** Pages already added past the last body page for a note's rest. */
    trailingPages?: number;
    /**
     * The band of the `w:continuationSeparator` story, which opens the area of
     * a page that continues a note; absent, such a page opens with its own band.
     */
    continuationSeparator?: FootnoteSeparatorBand | undefined;
};
export type FootnoteContinuationPlan = {
    /** A page number's notes and their height, for each page the plan changes. */
    pages: Map<number, {
        ids: number[];
        windows: FootnoteWindow[];
        height: number;
        /** The continuation band the area opens with, when it continues a note. */
        separator: FootnoteSeparatorBand | undefined;
    }>;
    /** The note demand a carried note gives a page before the body is placed. */
    carriedHeights: Map<number, number>;
    /** Pages the rest of a note still needs beyond the ones laid out. */
    extraPages: number;
    /** How many pages past the last body page the layout should add. */
    trailingPages: number;
};
/** Where each note's windows fall, given how the body laid out. */
export declare const planFootnoteContinuation: ({ pages, contentById, trailingPages, continuationSeparator, }: PlanOptions) => FootnoteContinuationPlan;
/** Whether a layout was made with what this plan asks for. */
export declare const footnoteContinuationSettled: (used: {
    carriedHeights: ReadonlyMap<number, number> | undefined;
    trailingPages: number;
}, plan: FootnoteContinuationPlan) => boolean;
/** The pages with a plan's note windows. */
export declare const applyFootnoteContinuation: (pages: readonly Page[], plan: FootnoteContinuationPlan) => Page[];
type SettleOptions = {
    /** The layout made with `used`. */
    layout: Layout;
    contentById: ReadonlyMap<number, NoteContent>;
    /** The band of the `w:continuationSeparator` story, when it was measured. */
    continuationSeparator?: FootnoteSeparatorBand | undefined;
    /** What the layout was made with. */
    used: {
        carriedHeights: Map<number, number> | undefined;
        trailingPages: number;
    };
    /** Lays the document out again with these carried notes and trailing pages. */
    relayout: (carriedHeights: Map<number, number> | undefined, trailingPages: number) => Layout;
};
/**
 * Lays the document out until its notes' windows settle, then gives each page
 * its windows. The editor and the headless layout share this loop, so both
 * continue a note on the same pages.
 */
export declare const settleFootnoteContinuation: ({ layout, contentById, continuationSeparator, used, relayout, }: SettleOptions) => {
    layout: Layout;
    changed: boolean;
};
export {};
