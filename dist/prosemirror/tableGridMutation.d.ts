import type { Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { TableMap } from "prosemirror-tables";
type RemoveTableRowOptions = {
    map: TableMap;
    table: PMNode;
    tableStart: number;
};
/**
 * Remove one row, keeping every vertical merge that touches it whole: a merge
 * reaching through the row from above closes one row sooner, and a cell that
 * starts in the row and spans down moves into the row below, one row shorter.
 *
 * `prosemirror-tables` exports the same operation as `removeRow`, but its walk
 * across the row skips a cell's extra columns without moving its map index
 * along with them, so after a cell wider than one column it reads the wrong
 * slots: a merge reaching through the row further right is never shortened,
 * and the table is left one row shorter than that merge.
 */
export declare const removeTableRow: (tr: Transaction, { map, table, tableStart }: RemoveTableRowOptions, row: number) => void;
/** A placeholder for an absent grid position is not a cell a row can keep. */
export declare const rowHoldsNoCells: (row: PMNode, besides?: PMNode) => boolean;
/**
 * The placeholder a new column's place in a row falls to, if any. Nothing can
 * stand after what a row omits at its end or before what it omits at its start:
 * a cell there would move on save, so the omission grows instead.
 */
export declare const omittedSlotTakingColumn: (map: TableMap, table: PMNode, row: number, column: number) => number | null;
/**
 * Size what rows omit to the width their cells now reach. A column whose cells
 * went takes the same column out of a row that omits it; removing a tracked
 * column's last cell does not otherwise reach such a row.
 */
export declare const reconcileOmittedGridSlots: (tr: Transaction, tablePosition: number, previousTable: PMNode, removedColumn: number) => void;
/** Whether a batch of structural deletions may have emptied rows. */
export type RowsEmptiedInBatch = {
    pending: boolean;
};
export declare const ROW_CLEANUP_PENDING = "pending";
type MarkRowEmptiedInBatchOptions = {
    tr: Transaction;
    rowPosition: number;
    emptied: RowsEmptiedInBatch;
};
/** A transient row attribute follows node moves; conversion never serializes it. */
export declare const markRowEmptiedInBatch: ({ tr, rowPosition, emptied, }: MarkRowEmptiedInBatchOptions) => void;
type MarkRowsEmptiedInBatchOptions = {
    tr: Transaction;
    tablePosition: number;
    previousTable: PMNode;
    emptied: RowsEmptiedInBatch;
};
/** Column removal keeps row indices stable: mark only newly cell-less rows. */
export declare const markRowsEmptiedInBatch: ({ tr, tablePosition, previousTable, emptied, }: MarkRowsEmptiedInBatchOptions) => void;
/**
 * Close the rows an immediate structural edit left without cells. A row written
 * with none is no row this edit emptied, and it stays.
 */
export declare const removeRowsWithoutCells: (tr: Transaction, tablePosition: number, previousTable: PMNode) => void;
type ReconcileTableGridAfterColumnRemovalOptions = {
    tr: Transaction;
    tablePosition: number;
    previousTable: PMNode;
    removedColumn: number;
};
/**
 * Keep the editable table grid aligned with a physical column removal.
 *
 * `prosemirror-tables` owns cell topology, but Folio separately retains the
 * authored `w:tblGrid` widths and source XML on the table node. A topology
 * edit that leaves those attrs untouched serializes a new row shape against
 * the old grid; reopening then has to interpret surviving cells as spans.
 */
export declare const reconcileTableGridAfterColumnRemoval: ({ tr, tablePosition, previousTable, removedColumn, }: ReconcileTableGridAfterColumnRemovalOptions) => void;
type ReconcileTableGridAfterColumnInsertionOptions = {
    tr: Transaction;
    tablePosition: number;
    previousTable: PMNode;
    insertedColumn: number;
};
/**
 * The same for a physical column insertion: the new grid column takes the
 * width of the column beside it, and the table grows by it.
 *
 * Without it the table keeps the grid it had, so every row spans one column
 * more than `w:tblGrid` declares.
 */
export declare const reconcileTableGridAfterColumnInsertion: ({ tr, tablePosition, previousTable, insertedColumn, }: ReconcileTableGridAfterColumnInsertionOptions) => void;
/** The width a column inserted at `insertedColumn` takes: its left neighbour's, when the grid is known. */
export declare const insertedColumnWidth: (table: PMNode, insertedColumn: number) => number | undefined;
type InsertTableColumnOptions = {
    tr: Transaction;
    tablePosition: number;
    /** The grid column the new column takes; the columns from it on move right. */
    column: number;
    /** The grid column whose cells the new cells copy their formatting from. */
    templateColumn: number;
    /** A new, empty cell shaped after `template`, the row's cell in the template column. */
    createCell: (template: PMNode | null) => PMNode;
};
/**
 * Insert a grid column, walking the table map: each row gains a cell at the
 * column's place in the grid (after any cell a merge from a row above holds
 * there), a cell merged across that place widens instead, and `w:tblGrid`
 * gains the column.
 */
export declare const insertTableColumn: ({ tr, tablePosition, column, templateColumn, createCell, }: InsertTableColumnOptions) => void;
/**
 * Remove grid columns [`left`, `right`), walking the table map: a cell only
 * in them goes, a cell merged across them narrows, `w:tblGrid` loses them,
 * and a row left without a cell of its own goes too.
 */
export declare const removeTableColumns: (tr: Transaction, tablePosition: number, left: number, right: number) => void;
export {};
