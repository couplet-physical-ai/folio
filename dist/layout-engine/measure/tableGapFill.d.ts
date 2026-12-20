/**
 * The gaps `w:tblCellSpacing` (§17.4.43) leaves around the cells of a row,
 * which the table's shading (§17.4.32), or the row's `w:tblPrEx` exception to
 * it, fills. A cell keeps its own fill or none: an unshaded cell shows what
 * lies behind the table, so the gaps are painted as rectangles around the
 * cells rather than as one fill under them.
 */
import { type TableCellGrid, type TableCellPlacements } from "./tableCellGrid.js";
/** A filled rectangle, from the table's left edge and the row's top. */
export type TableGapRect = {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
};
export type TableRowGapRectsOptions = {
    readonly rowCount: number;
    readonly rowIndex: number;
    /** The row the call shows merged cells down to (`tableCellShownRowSpan`). */
    readonly lastRow: number;
    /** Row tops over the whole table: `rows.length + 1` entries. */
    readonly rowTops: readonly number[];
    readonly grid: TableCellGrid;
    readonly placements: TableCellPlacements;
    readonly columnWidths: readonly number[];
    readonly cellSpacing: number | undefined;
    readonly bidi: boolean;
};
/**
 * The gaps of one row: its band from the slot of its first cell to the slot of
 * its last one, the full row height (which holds the spacing above and below
 * the cells), less every cell box that reaches into it. Columns a row skips by
 * `w:gridBefore` or `w:gridAfter` take no fill. A cell merged down from an
 * earlier row stays a hole in every row it crosses.
 */
export declare const tableRowGapRects: ({ rowCount, rowIndex, lastRow, rowTops, grid, placements, columnWidths, cellSpacing, bidi, }: TableRowGapRectsOptions) => TableGapRect[];
