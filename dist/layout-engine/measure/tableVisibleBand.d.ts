/**
 * What a clipped table row shows. A row that continues across flow regions is
 * painted once per region and clipped to that region's slice of it, so a nested
 * row or table wholly outside the slice can stay unbuilt. Both painters share
 * these rules.
 */
import type { TableBlock, TableRow } from "../types.js";
/** A vertical span in the coordinates of whatever is being painted. */
export type VisibleBand = {
    readonly top: number;
    readonly bottom: number;
};
/** The same band in the coordinates of a child that starts at `origin`. */
export declare const bandFromOrigin: (band: VisibleBand, origin: number) => VisibleBand;
/** The part of `band` that `clip` leaves, empty at `clip`'s nearer edge. */
export declare const intersectBands: (band: VisibleBand, clip: VisibleBand) => VisibleBand;
export declare const isOutsideBand: (band: VisibleBand | undefined, top: number, bottom: number) => boolean;
/**
 * Whether text spanning `[top, bottom)` paints nothing in `band`: the band is
 * empty, or the text lies wholly above or below it. The display list skips
 * text by this test, and field placement finds the page a line paints on by
 * it, so the two agree on every slice of a split row.
 */
export declare const isTextOutsideBand: (band: VisibleBand, top: number, bottom: number) => boolean;
/**
 * Where a row's paint ends: a merged cell belongs to the row that opens it and
 * reaches through every row it spans. `rowTops` has `rows.length + 1` entries.
 */
export declare const tableRowPaintBottom: (row: TableRow, rowIndex: number, rowTops: readonly number[]) => number;
/**
 * Row tops as a continuation's repeated header rows paint them. The header
 * ends at its last row: a merged cell that spans on into the body stops
 * there, since the page shows its own body rows below.
 */
export declare const repeatedHeaderRowTops: (rowTops: readonly number[], headerRowCount: number) => readonly number[];
/** Floating cell content can paint outside the row it is anchored in. */
export declare function tableHasFloatingCellContent(block: TableBlock): boolean;
