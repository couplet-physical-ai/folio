import type { Node as PMNode } from "prosemirror-model";
import { TableMap } from "prosemirror-tables";
import type { TableRectangle } from "./table-mutation-plan.js";
export type TableBoundary = {
    before: number;
    after: number;
};
export type TableRowTarget = {
    table: PMNode;
    tableStart: number;
    tablePosition: number;
    rowIndex: number;
    rowPosition: number;
};
export type TableCellTarget = {
    tablePosition: number;
    cellPosition: number;
    cellEndPosition: number;
    leftColumnIndex: number;
    rightColumnIndex: number;
    topRowIndex: number;
    bottomRowIndex: number;
};
/**
 * The boundary a block-adjacent insertion escapes to: the outermost table the
 * anchor sits in, so the new block lands as a peer of that table at document
 * level.
 *
 * The nearest table is the wrong answer once tables nest. Escaping one level
 * out of a table inside a cell leaves the insertion in the enclosing cell,
 * which is still "inside a table" and is never what a block-level insertion
 * meant.
 */
export declare const findOutermostTableBoundary: (doc: PMNode, blockFrom: number) => TableBoundary | null;
export declare const findEnclosingTableRow: (doc: PMNode, blockFrom: number) => TableRowTarget | null;
export declare const findEnclosingTableCell: (doc: PMNode, blockFrom: number) => TableCellTarget | null;
export declare const tableRectangleCutsMergedCell: (map: TableMap, rectangle: TableRectangle) => boolean;
