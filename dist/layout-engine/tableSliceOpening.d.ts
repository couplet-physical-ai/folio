/**
 * The opening a later slice of a split table band adds to the band's
 * opening so far. The cells whose top is where the band resumes, and that
 * showed nothing, open under what the slice's page shows above them. The
 * cells crossing the cut keep their row above, and their unshown content
 * moves down by what the opening grew inside them, so nothing an earlier
 * page showed moves.
 *
 * A table nested in a crossing cell that the cut crosses opens by the same
 * rule in its own coordinates (located top-down from the holding cut), and
 * what it grows, the holding cell grows by (sized bottom-up), as space after
 * the nested table.
 */
import type { TableFragmentOpening, TableRowAbove } from "./measure/measureTypes.js";
import { type TableBandRow, type TableGeometrySource } from "./tableRowBreak.js";
import type { TableMeasure } from "./types.js";
/**
 * How the fragment above the cut showed each cell: everything above the cut,
 * or, where a cell line band cut through some cell's line, only each cell's
 * whole lines.
 */
export type TableSliceShown = "throughCut" | "wholeLines";
type TableSliceOpeningOptions = {
    /** The table's measure before any opening. */
    readonly measure: TableMeasure;
    readonly before: TableFragmentOpening | undefined;
    /** The band as `before` lays it out. */
    readonly band: {
        readonly source: TableGeometrySource;
        readonly rows: readonly TableBandRow[];
    };
    readonly bandStart: number;
    /** Where the band resumes after the cut. */
    readonly nextTop: number;
    /** Lines ending at or above this were shown by an earlier fragment. */
    readonly shownThrough: number;
    readonly shown: TableSliceShown;
    /** What the slice's page shows above the cells it opens. */
    readonly rowAbove: TableRowAbove;
};
export declare function tableSliceOpening({ measure, before, band, bandStart, nextTop, shownThrough, shown, rowAbove, }: TableSliceOpeningOptions): TableFragmentOpening | undefined;
export {};
