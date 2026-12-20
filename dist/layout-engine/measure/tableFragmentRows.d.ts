/**
 * What a table fragment shows of each of its rows. Pagination records a split
 * band's visible part once, in the band's coordinates (`topClip`,
 * `bottomClip`, `cellLineBand` on {@link TableFragment}), and the row a
 * continuation opens with (`opening`); every reader (the painters, hit
 * testing, selection, field placement) takes the fragment's rows from here.
 */
import type { TableBlock, TableCell, TableFragment, TableMeasure, TableRowMeasure } from "../types.js";
import type { TableFragmentOpening, TableNestedOpenings, TableRowAbove } from "./measureTypes.js";
import { type TableCellContentBox } from "./tableCellContentBox.js";
import { type PlacedTableCellMeasure } from "./tableCellFlow.js";
import { type TableCellGrid } from "./tableCellGrid.js";
import { type VisibleBand } from "./tableVisibleBand.js";
declare const pagePlacedRows: unique symbol;
declare const nestedPlacedRows: unique symbol;
/** A row as a placement lays it out: its cells with the space it inserted. */
type PlacedTableRowMeasure = Omit<TableRowMeasure, "cells"> & {
    cells: PlacedTableCellMeasure[];
};
type PlacedRows = Omit<TableMeasure, "rows"> & {
    rows: PlacedTableRowMeasure[];
    /** Each row's row above where the table runs unbroken. */
    readonly rowsAboveInFlow: readonly TableRowAbove[];
};
/**
 * A table's measure as pagination lays out its rows on a page: a
 * continuation's opening rows at the heights pagination gave them. Only this
 * module makes one, so a reader cannot place rows from the bare measure.
 */
export type TablePagePlacedMeasure = PlacedRows & {
    readonly [pagePlacedRows]: true;
    readonly placement: "page";
    readonly opening: TableFragmentOpening | undefined;
};
/**
 * A table laid out inside a cell or text box: no page places it, only the
 * box holding it slices it, and a cut through that box opens it as the
 * holding table's fragment records.
 */
export type NestedTablePlacedMeasure = PlacedRows & {
    readonly [nestedPlacedRows]: true;
    readonly placement: "nested";
    readonly opening: TableFragmentOpening | undefined;
};
export type TablePlacedMeasure = TablePagePlacedMeasure | NestedTablePlacedMeasure;
/** No table nested in a placed table's cells opens. */
export declare const NO_NESTED_OPENINGS: TableNestedOpenings;
type OpenedTableMeasureOptions = {
    readonly block: TableBlock;
    readonly measure: TableMeasure;
    readonly opening: TableFragmentOpening | undefined;
};
/**
 * The rows of a table nested in a cell or text box, as the opening the
 * holding table's fragment records for it places them.
 */
export declare const nestedTableMeasure: (options: OpenedTableMeasureOptions) => NestedTablePlacedMeasure;
/** The rows a page lays out, with the heights a continuation's opening gives. */
export declare const openedTableMeasure: (options: OpenedTableMeasureOptions) => TablePagePlacedMeasure;
type TableFragmentMeasureOptions = {
    readonly fragment: TableFragment;
    readonly block: TableBlock;
    readonly measure: TableMeasure;
};
/** The rows as `fragment` lays them out. */
export declare const tableFragmentMeasure: ({ fragment, block, measure, }: TableFragmentMeasureOptions) => TablePagePlacedMeasure;
type TablePlacedCellOptions = {
    readonly measure: TablePlacedMeasure;
    /** The row the cell starts at. */
    readonly rowIndex: number;
    readonly column: number;
};
/**
 * The row whose cells share a cell's top edge where the placement lays it
 * out: what the page shows above it when the fragment opens the cell, else
 * the row above in the table. Both the painters and the reservation
 * (`getTableCellBorderInsets`) read it.
 */
export declare const tablePlacedCellAbove: ({ measure, rowIndex, column, }: TablePlacedCellOptions) => TableRowAbove;
type TablePlacedCellContentBoxOptions = {
    readonly measure: TablePlacedMeasure;
    readonly grid: TableCellGrid;
    readonly cell: TableCell;
    /** The row the cell starts at. */
    readonly rowIndex: number;
    readonly measuredHeight: number;
    /** The cell box: the rows it spans less the cell spacing. */
    readonly boxHeight: number;
    readonly bordersSeparated: boolean;
};
/**
 * A cell's content box where the placement lays it out: its top edge band
 * owned as the placement opens it. Every reader placing a cell's content
 * takes it from here.
 */
export declare const tablePlacedCellContentBox: ({ measure, grid, cell, rowIndex, measuredHeight, boxHeight, bordersSeparated, }: TablePlacedCellContentBoxOptions) => TableCellContentBox;
export type TableFragmentRowClip = VisibleBand & {
    /** Each cell's lines to show, by cell index, when the cut runs per cell. */
    readonly cells?: readonly VisibleBand[];
};
/** Height of rows `[fromRow, toRow)`: a merged cell's slot when it starts at `fromRow`. */
export declare const tableRowsHeight: (measure: TableMeasure, fromRow: number, toRow: number) => number;
/**
 * Each row's visible part in its own coordinates, indexed from
 * `fragment.fromRow`; undefined for a fragment that shows its rows whole. A
 * row the band shows nothing of gets an extent outside it.
 */
export declare function tableFragmentRowClips(fragment: TableFragment, measure: TablePlacedMeasure): readonly TableFragmentRowClip[] | undefined;
export {};
