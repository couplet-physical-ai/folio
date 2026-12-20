import { type Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { type TableRectangle } from "./table-mutation-plan.js";
type TableCellRectangleMutationOptions = {
    tr: Transaction;
    tablePosition: number;
    table: PMNode;
    rectangle: TableRectangle;
};
type TrackedTableCellRectangleMutationOptions = TableCellRectangleMutationOptions & {
    revisionId: number;
    author: string;
    date: string;
};
export declare const mergeTableRectangle: ({ tr, tablePosition, table, rectangle, }: TableCellRectangleMutationOptions) => Transaction | null;
export declare const mergeTrackedVerticalTableCells: ({ tr, tablePosition, table, rectangle, revisionId, author, date, }: TrackedTableCellRectangleMutationOptions) => Transaction | null;
export declare const splitTableRectangle: ({ tr, tablePosition, table, rectangle, }: TableCellRectangleMutationOptions) => Transaction | null;
export declare const splitTrackedVerticalTableCell: ({ tr, tablePosition, table, rectangle, revisionId, author, date, }: TrackedTableCellRectangleMutationOptions) => Transaction | null;
/** A cell holding one empty paragraph: all a tracked merge may fold away. */
export declare const isEmptyTableCell: (cell: PMNode) => boolean;
export {};
