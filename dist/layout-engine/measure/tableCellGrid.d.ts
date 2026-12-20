import type { CellBorderSpec, TableBlock, TableCell, TableRow } from "../types.js";
import type { TableRowAbove } from "./measureTypes.js";
export type TableCellGrid = {
    occupiedColumnsByRow: ReadonlyMap<number, ReadonlySet<number>>;
    sourceCellsByRow: ReadonlyMap<number, ReadonlyMap<number, TableCell>>;
    sourceColumnsByCell: ReadonlyMap<TableCell, number>;
    sourceRowByCell: ReadonlyMap<TableCell, number>;
    /** Rows that paint nothing (`TableRow.hidden`). */
    hiddenRows: ReadonlySet<number>;
};
export type TableCellPlacement = {
    sourceColumn: number;
    columnSpan: number;
    left: number;
    width: number;
};
export type TableCellPlacements = ReadonlyMap<TableCell, TableCellPlacement>;
type BuildTableCellPlacementsOptions = {
    grid: TableCellGrid;
    columnWidths: readonly number[];
    bidi: boolean;
    /** `w:tblCellSpacing` in pixels; see {@link getTableCellSpacingInsetsX}. */
    cellSpacing?: number | undefined;
};
export type TableCellSpacingInsets = {
    readonly start: number;
    readonly end: number;
};
export type TableCellSpacingInsetsY = {
    readonly top: number;
    readonly bottom: number;
};
/**
 * Logical inline insets of a cell box inside its grid slot under
 * `w:tblCellSpacing` (§17.4.43). The spacing separates every cell from its
 * neighbours and from the table edge: each cell keeps one unit on each side of
 * its slot, and a slot at the table's leading or trailing grid edge keeps one
 * more for the edge itself.
 */
export declare const getTableCellSpacingInsetsX: (cellSpacing: number | undefined, sourceColumn: number, columnSpan: number, columnCount: number) => TableCellSpacingInsets;
/**
 * Block-direction insets of a cell box inside the rows it spans, the
 * `w:tblCellSpacing` counterpart of {@link getTableCellSpacingInsetsX}: one
 * unit above and below every cell, plus one more at the table's first and
 * last rows.
 */
export declare const getTableCellSpacingInsetsY: (cellSpacing: number | undefined, rowIndex: number, rowSpan: number, rowCount: number) => TableCellSpacingInsetsY;
/** Bottom margins extend the exact height of the row where the cells end. */
export declare const getExactTableRowBottomMargins: (rows: readonly TableRow[]) => readonly number[];
export declare const getTableGridColumnCount: (table: TableBlock) => number;
/**
 * Every reader takes a cell's rows from here, and a hidden row paints none
 * of its cells: a merge a hidden row starts must already show from the
 * first shown row it covers ({@link tableRowsShowingHiddenMergeStarts}).
 */
export declare const buildTableCellGrid: (rows: readonly TableRow[], columnCount: number) => TableCellGrid;
/**
 * The rows with each merge a hidden row (`w:trPr/w:hidden`) starts moved to
 * the first shown row it covers. A hidden row paints nothing, so the merge
 * shows from there: its content, its top edge and the rows left of its span.
 * A merge continues only through a cell at its column, never through a row's
 * `gridBefore`, so the moved cell takes its own column in the shown row.
 */
export declare const tableRowsShowingHiddenMergeStarts: (rows: readonly TableRow[], columnCount: number) => TableRow[];
export declare const getFirstAvailableColumn: (grid: TableCellGrid, rowIndex: number, startingColumn: number) => number;
export declare const getSourceCellAt: (grid: TableCellGrid, rowIndex: number, columnIndex: number) => TableCell | undefined;
/**
 * Whether `cell` spans a shown row after `rowIndex`. A page that shows the
 * cell only down to `rowIndex` cuts it short there, and the cut shows no
 * bottom: a repeated header does, which stops at its own rows.
 */
export declare const tableCellSpansShownRowAfter: (grid: TableCellGrid, cell: TableCell, rowIndex: number) => boolean;
type TableCellShownRowSpanOptions = {
    readonly cell: TableCell;
    /** The row the cell starts in. */
    readonly rowIndex: number;
    /** The last row the call shows. */
    readonly lastRow: number;
};
/**
 * How many rows of `cell`'s span a call shows: a repeated header shows its
 * cells only down to its own last row.
 */
export declare const tableCellShownRowSpan: ({ cell, rowIndex, lastRow, }: TableCellShownRowSpanOptions) => number;
export declare const getSourceCellColumn: (grid: TableCellGrid, cell: TableCell) => number | undefined;
/** Resolve all source cells to canonical logical columns and physical boxes. */
export declare const buildTableCellPlacements: ({ grid, columnWidths, bidi, cellSpacing, }: BuildTableCellPlacementsOptions) => TableCellPlacements;
/**
 * Effective top border of a cell: for a vertically merged cell (`w:vMerge`),
 * the top edge belongs to the restart member (index `0`).
 */
export declare const effectiveCellTopBorder: (cell: TableCell | undefined) => CellBorderSpec | undefined;
/**
 * Effective bottom border of a cell: for a vertically merged cell (`w:vMerge`),
 * the bottom edge belongs to the last spanned member.
 */
export declare const effectiveCellBottomBorder: (cell: TableCell | undefined) => CellBorderSpec | undefined;
type TableCellTopEdgeOptions = {
    /** `w:tblCellSpacing` separates the cells, so no edge is shared. */
    readonly bordersSeparated: boolean;
    /** The cell's row is the first its fragment paints. */
    readonly opensFragment: boolean;
    readonly aboveCell: TableCell | undefined;
};
/**
 * Whether a cell paints its own top edge: a shared edge belongs to the cell
 * above, which paints it when it has a visible bottom border.
 */
export declare const tableCellPaintsTopEdge: ({ bordersSeparated, opensFragment, aboveCell, }: TableCellTopEdgeOptions) => boolean;
/**
 * The {@link tableCellPaintsTopEdge} neighbour of a cell in `column` under
 * `rowAbove`. A cell above shares the edge only where the page shows its
 * bottom: in flow every row between it and the row below is hidden, but a
 * repeated header cuts short a cell that spans on into the body
 * ({@link tableCellSpansShownRowAfter}).
 */
export declare const tableCellNeighbourAbove: (grid: TableCellGrid, rowAbove: TableRowAbove, column: number) => Pick<TableCellTopEdgeOptions, "opensFragment" | "aboveCell">;
/**
 * Effective left or right border of a cell alongside `rowIndex`. For a
 * vertically merged cell (`w:vMerge`), each spanned row contributes its own
 * side border.
 */
export declare const effectiveCellSideBorderAt: (grid: TableCellGrid, cell: TableCell | undefined, side: "left" | "right", rowIndex: number) => CellBorderSpec | undefined;
export type TableCellSideSegment = {
    readonly rowIndex: number;
    /** Offset from the top of the cell box (after `spacingTop`). */
    readonly topOffset: number;
    readonly height: number;
    readonly left: CellBorderSpec | undefined;
    readonly right: CellBorderSpec | undefined;
    readonly drawLeft: boolean;
};
type BuildTableCellSideSegmentsOptions = {
    readonly cell: TableCell;
    readonly rowIndex: number;
    readonly rowSpan: number;
    readonly rowTops: readonly number[];
    readonly spacingTop: number;
    readonly boxHeight: number;
    readonly grid: TableCellGrid;
    readonly leftNeighborColumn: number;
    readonly isFirstColumn: boolean;
    readonly bordersSeparated: boolean;
};
/**
 * Partition a vertically merged cell's left and right edges into one segment
 * per spanned row, aligned to the shared row grid and clamped to the cell's
 * box `[0, boxHeight]` so borders and shading share the exact same grid edges
 * with and without `w:tblCellSpacing`.
 */
export declare const buildTableCellSideSegments: ({ cell, rowIndex, rowSpan, rowTops, spacingTop, boxHeight, grid, leftNeighborColumn, isFirstColumn, bordersSeparated, }: BuildTableCellSideSegmentsOptions) => readonly TableCellSideSegment[];
/**
 * The border bands layout reserves inside a cell box, above and below its
 * content. Their sum is the row-height reservation; the content box
 * (`tableCellContentBox.ts`) reads each band, so the two cannot disagree.
 */
export type TableCellBorderInsets = {
    readonly top: number;
    readonly bottom: number;
};
type TableCellBorderInsetsOptions = {
    readonly grid: TableCellGrid;
    readonly cell: TableCell | undefined;
    /**
     * The row above as the cell's page shows it: a fragment's reader passes
     * its own, measurement the unbroken table's (`tableRowsAboveInFlow`).
     */
    readonly rowAbove: TableRowAbove;
    readonly bordersSeparated: boolean;
};
export declare const getTableCellBorderInsets: ({ grid, cell, rowAbove, bordersSeparated, }: TableCellBorderInsetsOptions) => TableCellBorderInsets;
/**
 * Each row's row above in the table laid out on one page: the nearest row
 * shown above it, since a hidden row paints no edge to share.
 */
export declare const tableRowsAboveInFlow: (rows: readonly TableRow[]) => TableRowAbove[];
/**
 * The band each edge a cell shows paints inside its box, whichever element
 * paints it: the cell itself, a separate bottom rule, a merged cell's per-row
 * side segment (its first row stands for the cell) or a side rule centred on
 * the grid line. Content placement reads them, so it cannot depend on how a
 * painter draws an edge.
 */
export type TableCellEdgeBands = {
    readonly top: number;
    readonly bottom: number;
    readonly left: number;
    readonly right: number;
};
type TableCellEdgeBandsOptions = {
    readonly cell: TableCell;
    /** The top and bottom bands, as the cell's page reserves them. */
    readonly insets: TableCellBorderInsets;
    /** No neighbour on the left owns the shared edge, so the cell shows its own. */
    readonly drawLeft: boolean;
    readonly sideSegments: readonly TableCellSideSegment[] | undefined;
};
export declare const getTableCellEdgeBands: ({ cell, insets, drawLeft, sideSegments, }: TableCellEdgeBandsOptions) => TableCellEdgeBands;
type CollapsedInteriorLeftInsetOptions = {
    readonly bordersSeparated: boolean;
    readonly isFirstColumn: boolean;
    readonly drawLeft: boolean;
    readonly bidi: boolean;
    readonly ownLeftBorder: CellBorderSpec | undefined;
};
/**
 * Horizontal content inset on the right cell of a collapsed interior edge:
 * clears only the cell's own `w:left`/`w:insideV` width (never the left
 * neighbor's right border), and clears nothing in `w:bidiVisual` tables.
 */
export declare const collapsedInteriorLeftBorderInset: ({ bordersSeparated, isFirstColumn, drawLeft, bidi, ownLeftBorder, }: CollapsedInteriorLeftInsetOptions) => number;
export {};
