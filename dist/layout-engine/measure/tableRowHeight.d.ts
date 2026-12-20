/**
 * How tall a table row is. Measurement sizes every row against the unbroken
 * table; pagination sizes the rows a fragment opens cells in again against
 * what its page shows above them and records them on the fragment
 * (`TableFragment.opening`), which every reader takes them from
 * (`tableFragmentMeasure`).
 */
import { type TableBlock, type TableCell, type TableCellMeasure, type TableRow } from "../types.js";
import type { TableCellOpening, TableRowPlacedHeight } from "./measureTypes.js";
import { type TableCellBorderInsets, type TableCellGrid } from "./tableCellGrid.js";
import { type TablePlacedMeasure } from "./tableFragmentRows.js";
export declare const exactTableRowHeight: (row: TableRow | undefined) => number | undefined;
type TableRowBaseHeightOptions = {
    readonly row: TableRow | undefined;
    /** The row's measured cells; each height is content plus padding. */
    readonly cells: readonly TableCellMeasure[];
    readonly sourceCells: readonly (TableCell | undefined)[];
    readonly insets: (cell: TableCell | undefined) => TableCellBorderInsets;
};
export type TableRowBaseHeight = {
    readonly height: number;
    /** What sets it: the tallest cell, or the row's stated minimum. */
    readonly source: "content" | "minimum";
};
/**
 * A row's height before cell spacing and the rows merged cells close, for a
 * row without an exact height: the tallest cell with its border bands, or
 * the row's stated minimum (`atLeast`, or auto with a value), which counts
 * cell padding and border bands outside it. A merged cell sizes the row it
 * closes instead.
 */
export declare const tableRowBaseHeight: ({ row, cells, sourceCells, insets, }: TableRowBaseHeightOptions) => TableRowBaseHeight;
type TableFragmentOpeningOptions = {
    readonly block: TableBlock;
    /** The rows as the placement lays them out before this opening. */
    readonly measure: TablePlacedMeasure;
    readonly grid: TableCellGrid;
    readonly rowIndex: number;
    /** The row's cells the placement opens; its other cells keep the row above. */
    readonly cells: readonly TableCellOpening[];
    /**
     * Whether an exact-height row opening with nothing above may give up the
     * band its height kept for the previous row's bottom edge: not when a cell
     * crossing the cut above the row would lose that space too.
     */
    readonly exactBand: "drops" | "keeps";
};
/**
 * The heights an opening gives a row and the rows its merged cells close,
 * sized against what the page shows above the cells it opens, which
 * measurement could not know. The row grows by what its cells' top bands need
 * beyond its height; an exact-height row keeps its height, less the previous
 * row's bottom band when every cell opens with nothing above and none has a
 * top edge of its own. A merged cell the opening opens grows the last row of
 * its span that can grow, as measurement does. Pagination records the
 * result on the fragment; readers take it from there.
 */
export declare const tableFragmentOpening: ({ block, measure, grid, rowIndex, cells: openedCells, exactBand, }: TableFragmentOpeningOptions) => readonly TableRowPlacedHeight[];
export {};
