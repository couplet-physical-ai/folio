import type { CellBorderSpec, TableBlock, TableFragment } from "../types.js";
import { type TableCellPlacements } from "./tableCellGrid.js";
import { type TablePlacedMeasure } from "./tableFragmentRows.js";
type TableFragmentBottomBorder = {
    readonly left: number;
    readonly width: number;
    readonly border: CellBorderSpec;
};
type TableFragmentBottomBordersOptions = {
    readonly fragment: TableFragment;
    readonly block: TableBlock;
    readonly measure: TablePlacedMeasure;
    readonly placements?: TableCellPlacements;
};
export declare const tableFragmentBottomBorders: ({ fragment, block, measure, placements: suppliedPlacements, }: TableFragmentBottomBordersOptions) => readonly TableFragmentBottomBorder[];
export {};
