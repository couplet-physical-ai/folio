/**
 * A table's own properties, read and matched across two documents.
 *
 * `w:tblPr`, `w:trPr` and `w:tcPr` are the part of a table no block carries: a
 * paragraph snapshot says which cell it sits in and nothing about the cell's
 * width, span, shading, borders or margins, nor about the row's height or
 * header flag, nor about the table's own width, indent, justification,
 * borders, cell margins, look or style. A comparison that reproduces every
 * word and none of that hands back a table that is not the one it was compared
 * to.
 *
 * Two things happen here. {@link projectTableGeometry} renders those
 * properties as text, so the round-trip self-check sees a lost property the
 * same way it sees a lost paragraph. {@link matchTableGeometry} moves them:
 * where a paired table, row or cell differs from the one it pairs with, the
 * target's properties are written and the previous set is recorded as
 * `w:tblPrChange` / `w:trPrChange` / `w:tcPrChange`, which is what a reject
 * restores.
 *
 * The scope of each is not a hand-kept list. It is exactly the attrs a reject
 * of the matching change element restores, read off the reject patches
 * themselves — so a property that reject can restore is a property the
 * comparison carries and checks, and the three can never drift apart.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { type OpStory, type SetCellPropsOp, type SetRowPropsOp, type SetTablePropsOp } from "@stll/docx-core/ops";
import type { FolioStoryTable } from "./snapshot.js";
/** Where a cell sits: which table, which row of it, which cell of that row. */
export type TableCellCoordinate = {
    tableIndex: number;
    rowIndex: number;
    cellIndex: number;
};
/** One base cell and the target cell it was aligned with. */
export type TableGeometryPairing = {
    base: TableCellCoordinate;
    target: TableCellCoordinate;
};
type MatchTableGeometryOptions = {
    tr: Transaction;
    /** The base story's tables, with the positions the transaction will write at. */
    baseTables: readonly FolioStoryTable[];
    /** The target story's tables, by the same index the pairings name. */
    targetTables: ReadonlyMap<number, PMNode>;
    pairings: readonly TableGeometryPairing[];
    revision: {
        author: string;
        date: string;
        idSeed: number;
    };
};
export type MatchTableGeometryResult = {
    /** First revision id a following batch may allocate. */
    nextRevisionId: number;
    /** Tables, rows and cells whose properties the match moved. */
    matched: number;
};
/**
 * One line per table, in the document order tables are numbered in: the
 * table's own properties, then each row's and each cell's. Nested tables get
 * their own lines rather than being folded into their parent's, so a
 * difference names the table it is in.
 */
export declare const projectTableGeometry: (tables: readonly FolioStoryTable[]) => string[];
export declare const matchTableGeometry: ({ tr, baseTables, targetTables, pairings, revision, }: MatchTableGeometryOptions) => MatchTableGeometryResult;
type TableGeometryOperation = SetTablePropsOp | SetRowPropsOp | SetCellPropsOp;
type MatchTableGeometryOperationsResult = {
    status: "matched";
    operations: readonly TableGeometryOperation[];
    /** First revision id a following batch may allocate. */
    nextRevisionId: number;
}
/** A paired base cell holds no identified paragraph to address it by. */
 | {
    status: "unaddressable";
};
/**
 * {@link matchTableGeometry} as model operations: the same tables, rows and
 * cells, matched in the same order under the same revision ids, each written
 * as a tracked table, row or cell property operation addressed by a
 * paragraph directly in the paired cell. The operation records the
 * element's own previous property set, which is what a reject restores.
 */
export declare const matchTableGeometryOperations: ({ story, baseTables, targetTables, pairings, revision, }: Omit<MatchTableGeometryOptions, "tr"> & {
    story: OpStory;
}) => MatchTableGeometryOperationsResult;
export {};
