import { type TableBlock, type TableCell } from "../types.js";
import { type TableCellGrid } from "./tableCellGrid.js";
export declare const tableCellKeepsNoWrap: (table: TableBlock, cell: TableCell) => boolean;
export type MeasureCellContentWidthOptions = {
    cell: TableCell;
    currentContentWidth: number;
    mode: "unwrapped" | "minimum-content";
};
type ExpandAutoFitColumnsOptions = {
    table: TableBlock;
    grid: TableCellGrid;
    columnWidths: number[];
    availableWidth: number;
    measureContentWidth: (options: MeasureCellContentWidthOptions) => number;
};
export declare const expandAutoFitColumns: ({ table, grid, columnWidths, availableWidth, measureContentWidth, }: ExpandAutoFitColumnsOptions) => {
    widths: number[];
    mode: "grid" | "intrinsic";
};
export {};
