/**
 * Pasting table cells into a table: the pasted cells overwrite the cells they
 * land on, merges the pasted block cuts through are split first, and the table
 * grows when the block reaches past its edge. A paste into a cell selection
 * fills every selected cell instead and leaves the table's shape alone.
 *
 * `prosemirror-tables` ships the same operation as its `handlePaste`, but its
 * merge splitting inserts the lower half of a vertical merge at a position
 * relative to the table rather than to the document, so in any table that does
 * not open the document the new cell lands inside an earlier cell and the
 * paste either throws or leaves rows that no longer tile the grid. Its split
 * halves also copy every attribute of the cell they came from, so both halves
 * claim the same source cell and the same stored merge continuation.
 *
 * With suggestions on, the paste is tracked: each overwritten cell keeps its
 * content as a deletion before the pasted content, a vertical merge the block
 * cuts through is split as a tracked cell merge, and the rows and cells the
 * table grows by are tracked insertions, so rejecting every change gives the
 * table back. A horizontal merge has no tracked split, so one the block cuts
 * through is split directly, as the structural table commands do.
 */
import { Fragment, type Node as PMNode, Slice } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import { CellSelection, type Rect } from "prosemirror-tables";
/** A rectangular block of cells, one fragment of cells per row. */
export type PastedCells = {
    width: number;
    height: number;
    rows: Fragment[];
};
/** What a tracked paste records its changes as. */
export type TableCellPasteRevision = {
    revisionId: number;
    author: string;
    date: string;
};
export type TableCellPasteHooks = {
    /**
     * The revision a split merge, a grown row or a grown column is tracked
     * under; untracked when absent.
     */
    revision?: TableCellPasteRevision;
    /**
     * Replace the content of the cell at `cellPos` with `slice`. Untracked
     * pastes replace it outright; a tracked paste keeps the old content as a
     * deletion.
     */
    replaceCellContent?: CellContentReplacer;
};
export type CellContentReplacer = (tr: Transaction, cellPos: number, slice: Slice) => void;
/**
 * A pasted slice whose table cells are new cells: a copy of a cell must not
 * claim the source cell's identity, revisions, or the continuation cells its
 * merge stored, whatever the paste lands on.
 */
export declare const pastedSliceWithNewTableCells: (slice: Slice) => Slice;
/** The cells a slice holds, or null when it holds none (it is not table content). */
export declare const pastedCells: (slice: Slice) => PastedCells | null;
/**
 * The range of a cell's content a paste replaces. A block of whole paragraphs
 * (a pasted cell's content) replaces all of it; open content (text, or
 * paragraphs cut from a longer run) goes from the start of the first paragraph
 * to the end of the last, so it takes on the cell's paragraph formatting the
 * way a paste into a paragraph does.
 */
export declare const cellPasteRange: (cell: PMNode, cellPos: number, slice: Slice) => {
    from: number;
    to: number;
};
/**
 * Paste a block of cells into the table at `tableStart` from (`top`, `left`):
 * grow the table to hold it, split the merges its edges cut through, then give
 * each cell the block covers its pasted cell. Where the block's cells have the
 * table's shapes the table keeps its cells, with their formatting and
 * identity, and takes the pasted content; otherwise the block's cells replace
 * them, except in a tracked paste, which keeps the table's shape. Selects the
 * pasted block.
 */
export declare const insertTableCells: (tr: Transaction, tableStart: number, { top, left }: Pick<Rect, "top" | "left">, cells: PastedCells, { revision, replaceCellContent, }?: TableCellPasteHooks) => Transaction;
/**
 * Paste into every cell of a cell selection: each takes the pasted cell at its
 * place in the block, the block repeating to cover the selection, or the
 * pasted content itself when it holds no cells. The table keeps its shape.
 */
export declare const fillSelectedCells: (tr: Transaction, selection: CellSelection, slice: Slice, { replaceCellContent }?: TableCellPasteHooks) => Transaction;
/**
 * Paste `slice` into the table the selection is in: into every selected cell
 * of a cell selection, or, when the slice holds cells, as a block of cells
 * from the cell holding the cursor. False otherwise, so the paste falls
 * through to the ordinary one.
 */
export declare const pasteTableCells: (state: EditorState, slice: Slice, dispatch?: (tr: Transaction) => void, hooks?: TableCellPasteHooks) => boolean;
