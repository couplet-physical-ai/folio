import type { TableCell } from "../types/document.js";
export type TableCellMergeChange = Extract<NonNullable<TableCell["structuralChange"]>, {
    type: "tableCellMerge";
}>;
export declare const getTableCellMergeChange: (value: unknown) => TableCellMergeChange | null;
