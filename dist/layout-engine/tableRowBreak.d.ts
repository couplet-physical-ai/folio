/**
 * Table row-break geometry. Ported from eigenpal/docx-editor#698 (folio subset).
 *
 * Table rows may break across flow regions unless `cantSplit` is set. When a
 * permitted row exceeds the current region, the portion that fits stays and
 * the rest continues in the next region, broken between whole text lines and
 * never through a glyph. This also prevents oversized rows from overflowing
 * one page and clipping content (upstream #570).
 *
 * This computes, per row, the safe break offsets (the y of every line bottom in
 * the row's cells) so the paginator can snap a break to the deepest whole line
 * that still fits. A nested table contributes the lines and row bottoms of its
 * own rows, so it continues across regions like the table that holds it.
 *
 * A vertically merged cell (`w:vMerge`, §17.4.84) ties the rows it covers into
 * one band: the band breaks like a single row, between whole lines of every
 * cell in it, the merged cell included, and at its inner row boundaries. All
 * geometry of a band is relative to the top of its first row.
 */
import type { TableFragmentOpening, TableGapAnchor } from "./measure/measureTypes.js";
import { type TableCellGrid } from "./measure/tableCellGrid.js";
import { type TablePlacedMeasure } from "./measure/tableFragmentRows.js";
import { type VisibleBand } from "./measure/tableVisibleBand.js";
import { type FieldRun, type TableBlock, type TableMeasure, type TableRow } from "./types.js";
type RenderedRowBreakHint = {
    offset: number;
    lineAdvance: number;
};
export declare const BREAK_OFFSET_EPSILON = 0.01;
/**
 * A table's source, its rows as one placement lays them out (a continuation's
 * opening, or the table unbroken) and the grid its cells sit on.
 */
export type TableGeometrySource = {
    readonly block: TableBlock;
    readonly measure: TablePlacedMeasure;
    readonly grid: TableCellGrid;
};
export declare const tableGeometrySource: (block: TableBlock, measure: TableMeasure, opening?: TableFragmentOpening) => TableGeometrySource;
/**
 * The exclusive end row of the band each row belongs to: the row alone, or
 * every row that a chain of overlapping vertical merges ties together.
 */
export declare function tableRowBandEnds(block: TableBlock): number[];
/** A table nested in a cell, where the cell's placement lays it out. */
export type TableCellNestedTable = {
    readonly table: TableGeometrySource;
    readonly measure: TableMeasure;
    /** Its top, from the top of the holding cell's row. */
    readonly top: number;
};
/** The tables nested in one cell of a row, as its placement lays them out. */
export declare function tableCellNestedTables(table: TableGeometrySource, rowIndex: number, cellIndex: number): TableCellNestedTable[];
/**
 * Where the content of a cell that a cut at `from` (from its row's top) left
 * unshown starts: the first paragraph line or block ending below the cut,
 * for a gap that moves it and everything after it. A paragraph's first line
 * anchors at the paragraph, so the gap sits in its leading spacing; a
 * floating text box paints outside the flow and anchors nothing. When the
 * cut left nothing unshown, or the cell's text is turned, the gap sits
 * after all of it.
 */
export declare function tableCellGapAnchor({ table, rowIndex, cellIndex, from, }: {
    readonly table: TableGeometrySource;
    readonly rowIndex: number;
    readonly cellIndex: number;
    readonly from: number;
}): TableGapAnchor;
/** Where a field run of a table row is painted. */
export type TableRowFieldLine = {
    readonly kind: "line";
    /** The row's cell the run is in, directly or in a table nested in it. */
    readonly cellIndex: number;
    /** Its text, from the row top, in the coordinates of the row's clips. */
    readonly text: VisibleBand;
}
/** Its text lies outside the cell clip of a fixed-height row (§17.4.81). */
 | {
    readonly kind: "clippedAway";
};
/**
 * Where each field run in a row's cells is painted, through tables nested in
 * them. A run in a text box takes the box's extent: a row never breaks
 * through a box.
 */
export declare function tableRowFieldLines(table: TableGeometrySource, rowIndex: number): ReadonlyMap<FieldRun, TableRowFieldLine>;
/** Precomputed break geometry for a table. */
export type TableRowBreakInfo = {
    /** Cumulative y of the top of each row; `rowTops[rows.length]` is the table height. */
    rowTops: number[];
    /**
     * The exclusive end row of each row's band (see {@link tableRowBandEnds}).
     * Pagination places a band as one unit, so it only ever starts at a band's
     * first row; the per-band arrays below are indexed by that row and are
     * empty for the other rows of a band.
     */
    bandEnds: number[];
    /**
     * Per-band sorted, de-duplicated line-bottom offsets (relative to the band
     * top) at which a break is clean. Always includes the band's full height as
     * the final boundary.
     */
    breakOffsets: number[][];
    /**
     * `breakOffsets` plus the line bottoms inside nested rows that stay whole
     * while a flow region can hold them: where to break once none can.
     */
    oversizedBreakOffsets: number[][];
    /** Safe cached page boundaries within each band, relative to the band top. */
    renderedBreakHints: RenderedRowBreakHint[][];
    /** Suppressible leading paragraph whitespace after each matching break offset. */
    continuationSkips: number[][];
};
/** Height of the band starting at `rowIndex`. */
export declare const tableBandHeight: (info: TableRowBreakInfo, rowIndex: number) => number;
/** A row of a band and its extent, relative to the band top. */
export type TableBandRow = {
    row: TableRow;
    top: number;
    bottom: number;
};
/** The rows of the band starting at `rowIndex`, in band coordinates. */
export declare function tableBandRows(block: TableBlock, info: TableRowBreakInfo, rowIndex: number): TableBandRow[];
/**
 * Height of the start of a table that a preceding `w:keepNext` paragraph
 * (§17.3.1.15) must share a page with: the leading header rows (§17.4.49) and
 * the first body band. A band that may break across pages (no `w:cantSplit`,
 * §17.4.6) needs only its first line there; an unbreakable one needs all of it.
 */
export declare function tableKeepNextOpeningHeight(block: TableBlock, measure: TableMeasure): number;
/** Build break geometry for a table from its block + measure. */
export declare function buildTableRowBreakInfo(block: TableBlock, measure: TableMeasure): TableRowBreakInfo;
/**
 * Break geometry of the bands `opening` changes, their rows sized, their
 * cells' top edges owned and their unshown lines moved as it places them.
 * The table's other bands get none: a continuation lays them out as the
 * unbroken table does. A nested table's opening is not keyed by the holding
 * row, so an opening with any rebuilds every band.
 */
export declare function openingBandBreakInfo(block: TableBlock, measure: TableMeasure, opening: TableFragmentOpening): TableRowBreakInfo;
/** A line or atomic block's vertical extent. */
export type LineBand = {
    top: number;
    bottom: number;
};
/**
 * Each cell's whole lines and atomic blocks in the band `[fromRow, toRow)`, by
 * row then cell, relative to the band top.
 */
export declare function bandCellLineBands(table: TableGeometrySource, fromRow: number, toRow?: number): LineBand[][][];
type PerCellRowCutOptions = {
    cellLines: readonly (readonly LineBand[])[];
    bandTop: number;
    shownThrough: number;
    maxSlice: number;
};
/**
 * Cut a row that no shared line boundary lets a page hold. The cut itself runs
 * through some cell's line, which then waits for the next band, so that band
 * starts at the highest such line. Null when no line would finish on this page,
 * or the next band would not start lower than this one, which is a line taller
 * than the page: only clipping can place that.
 */
export declare function perCellRowCut({ cellLines, bandTop, shownThrough, maxSlice, }: PerCellRowCutOptions): {
    cut: number;
    nextTop: number;
} | null;
/** The part of one cell a `cellLineBand` shows, in the band's own coordinates. */
export declare function cellBandFromLines(lines: readonly LineBand[], { shownThrough, cut }: {
    shownThrough: number;
    cut: number;
}): LineBand;
/** Leading empty-paragraph whitespace to consume when a row resumes after `offset`. */
export declare function getRowContinuationSkip(info: TableRowBreakInfo, rowIndex: number, offset: number): number;
/**
 * Given a row and how much of it has already been placed (`fromOffset`), return
 * how many more px can be placed ending on a whole line, without exceeding
 * `maxSlice`. Returns 0 when not even the first line fits.
 */
export declare function snapRowBreak(info: TableRowBreakInfo, rowIndex: number, fromOffset: number, maxSlice: number): number;
/**
 * `snapRowBreak` for a region that starts empty and still cannot hold the next
 * unit: nested rows that stay whole give way so their content stays reachable.
 */
export declare function snapOversizedRowBreak(info: TableRowBreakInfo, rowIndex: number, fromOffset: number, maxSlice: number): number;
export {};
