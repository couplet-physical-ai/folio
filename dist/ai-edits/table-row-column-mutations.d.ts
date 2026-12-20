import type { Mark, Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { TableMap } from "prosemirror-tables";
import { type RowsEmptiedInBatch } from "../prosemirror/tableGridMutation.js";
import { type TableRowTarget } from "./table-targets.js";
import { type TableStructureRevision } from "./table-template.js";
export type TableRowInsertion = {
    tableStart: number;
    rowPosition: number;
    rowType: PMNode["type"];
    cells: readonly PMNode[];
    /**
     * The character formatting each cell's text takes, by cell: the first run
     * of the neighbouring row's cell in that column, empty without one.
     */
    runMarks: readonly (readonly Mark[])[];
    rowspanUpdates: readonly number[];
    /**
     * The table's column count, which is not `cells.length`: a column can have
     * no cell in this row at all, when a `rowspan` from a row above reaches down
     * through it. A template row has to span all of it.
     *
     * `cellTexts` is sized against `cells.length` instead, because the nth text
     * fills the nth cell the row has: a text past the last one has nowhere to
     * go, and is refused rather than dropped.
     */
    columnCount: number;
};
export type TableRowDeletion = Omit<TableRowTarget, "table">;
export type TableColumnInsertion = {
    tablePosition: number;
    columnIndex: number;
};
export type TableColumnDeletion = TableColumnInsertion;
type TableRowColumnMutationResult = {
    type: "applied";
    transaction: Transaction;
    revisionId: number | null;
    /** Every revision written: a column change writes one per cell. */
    revisionIds: readonly number[];
} | {
    type: "unsupported";
};
type TableColumnInsertionResult = TableRowColumnMutationResult | {
    type: "payloadDoesNotFit";
    message: string;
};
type DescribeUnplacedCellTextsOptions = {
    cellTexts: readonly string[] | undefined;
    /** Cells the new row or column actually has. */
    capacity: number;
    target: "row" | "column";
};
/**
 * Name the `cellTexts` a new row or column has no cell for, or `null` when
 * every one of them has a place.
 *
 * A row is narrower than the table where a vertical merge from above reaches
 * through it, and a column is shorter than the table where a horizontal merge
 * spans across it; the merged cell takes that slot, so the texts are counted
 * against the cells that are really built. Anything past the last one would
 * be dropped by an operation reported as applied.
 */
export declare const describeUnplacedCellTexts: ({ cellTexts, capacity, target, }: DescribeUnplacedCellTextsOptions) => string | null;
export declare const getTableColumnCoordinateKey: ({ tablePosition, columnIndex, }: TableColumnInsertion) => string;
type FindTableColumnInsertionOptions = {
    doc: PMNode;
    blockFrom: number;
    position: "after" | "before";
};
export declare const findTableColumnInsertion: ({ doc, blockFrom, position, }: FindTableColumnInsertionOptions) => (TableColumnInsertion & {
    boundaryPosition: number;
}) | null;
type FindTableRowInsertionOptions = FindTableColumnInsertionOptions;
export declare const findTableRowInsertion: ({ doc, blockFrom, position, }: FindTableRowInsertionOptions) => TableRowInsertion | null;
type ApplyTableRowInsertionOptions = {
    tr: Transaction;
    insertion: TableRowInsertion;
    cellTexts: readonly string[] | undefined;
    revision: TableStructureRevision | null;
    /**
     * The row to place, when the caller has one — a comparison adding a row the
     * target document already holds. Its `w:trPr` and per-cell `w:tcPr` travel
     * with it; `cellTexts` builds the row from the neighbouring one when it is
     * absent or does not fit this table's grid.
     */
    template?: PMNode;
};
export declare const applyTableRowInsertion: ({ tr, insertion, cellTexts, revision, template, }: ApplyTableRowInsertionOptions) => TableRowColumnMutationResult;
export type MarkTableRowContentOptions = {
    tr: Transaction;
    rowPosition: number;
    kind: "insertion" | "deletion";
    revision: TableStructureRevision;
};
/**
 * Mark the runs inside a row whose structural revision was just written.
 *
 * Word records a tracked row insertion or deletion twice: on the row
 * (`w:trPr/w:ins` | `w:trPr/w:del`) AND around every run in its cells
 * (`w:ins` | `w:del`, the latter with `w:delText`). A consumer that reads only
 * run-level revisions — which is most of them — keeps a deleted row's text on
 * accept and an inserted row's text on reject when the row marker stands
 * alone, so the two must always be written together.
 *
 * Two kinds of run stay unmarked. A run that already carries a revision of the
 * same kind keeps it, because overwriting would drop the earlier revision; a
 * pending insertion inside a deleted row is marked deleted as well (`w:ins >
 * w:del`), as `deleteBlock` marks one inside a deleted paragraph, so every
 * reader leaves it out with the rest of the row. A cell that spans into the
 * row below survives the deletion — `removeTableRow` moves it down and
 * shortens its span — so marking its text would delete content the accepted
 * document must still hold.
 */
export declare const markTableRowContent: ({ tr, rowPosition, kind, revision, }: MarkTableRowContentOptions) => void;
type ApplyTableColumnInsertionOptions = {
    tr: Transaction;
    insertion: TableColumnInsertion;
    cellTexts: readonly string[] | undefined;
    revision: TableStructureRevision | null;
};
export declare const applyTableColumnInsertion: ({ tr, insertion, cellTexts, revision, }: ApplyTableColumnInsertionOptions) => TableColumnInsertionResult;
type ApplyTableColumnInsertionsOptions = ApplyTableColumnInsertionOptions & {
    /** How many adjacent columns go in at the insertion, left to right. */
    columnCount: number;
};
/**
 * `columnCount` adjacent columns at `insertion`, each inserted right of the
 * one before it, with revision ids of its own. `cellTexts` are in reading
 * order: row by row, left to right within a row.
 */
export declare const applyTableColumnInsertions: ({ tr, insertion, columnCount, cellTexts, revision, }: ApplyTableColumnInsertionsOptions) => TableColumnInsertionResult;
type ApplyTableColumnDeletionOptions = {
    tr: Transaction;
    deletion: TableColumnDeletion;
    insertedColumnCount: number;
    revision: TableStructureRevision | null;
    /** Where to defer closing rows the deletion leaves without cells, when it runs in a batch. */
    emptiedRows?: RowsEmptiedInBatch;
};
export declare const applyTableColumnDeletion: ({ tr, deletion, insertedColumnCount, revision, emptiedRows, }: ApplyTableColumnDeletionOptions) => TableRowColumnMutationResult | PendingTableChange;
type ApplyTableRowDeletionOptions = {
    tr: Transaction;
    deletion: TableRowDeletion;
    revision: TableStructureRevision | null;
};
/**
 * A tracked row or column deletion over a row or cell already pending
 * insertion or deletion reports that pending change: each holds one such
 * record.
 */
type PendingTableChange = {
    type: "pendingTableChange";
    message: string;
};
type TableRowDeletionResult = TableRowColumnMutationResult | PendingTableChange;
export declare const applyTableRowDeletion: ({ tr, deletion, revision, }: ApplyTableRowDeletionOptions) => TableRowDeletionResult;
/**
 * Split one cell's text into the paragraphs it describes, one string each.
 *
 * A cell holds paragraphs, not lines: a line break starts a new one, and a
 * blank line is a blank paragraph, exactly as `text: ""` is for an insertion.
 *
 * This is deliberately not the prose rule `insertAfterBlock` follows, where a
 * blank line between two model-written clauses is formatting noise and is
 * dropped. A cell's text is read off a cell that HAS those paragraphs, so
 * dropping one would lose a block that was there.
 */
export declare const splitCellParagraphTexts: (text: string) => string[];
/** The rows a column inserted at `columnIndex` gives a cell of its own, in order. */
export declare const getInsertedPhysicalColumnRows: (map: TableMap, table: PMNode, columnIndex: number) => number[];
export {};
