import type { CellMargins, TableBorders, TableCellBorders, TableCellFormatting, TableWidthType, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
export type TableCellMarginsAttrs = {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
};
type RenderedCellMarginsOptions = {
    /** The cell's own effective margins. */
    cell: TableCellMarginsAttrs | null | undefined;
    /** The table's (or the row exception's) default cell margins. */
    table: TableCellMarginsAttrs | null | undefined;
};
/**
 * The margin each side of a cell renders with: the cell's own, else the
 * table's, else the built-in default. Layout pads a cell by this, and a
 * comparison of two tables reads it, so a side stated as the default and a
 * side left to it are the same margin.
 */
export declare const renderedCellMargins: ({ cell, table, }: RenderedCellMarginsOptions) => Required<TableCellMarginsAttrs>;
type EffectiveTableCellWidth = {
    type: "none";
} | {
    type: "value";
    source: "direct" | "grid";
    value: number;
    widthType: TableWidthType;
};
type EffectiveTableCellBackground = {
    type: "none";
    source: "none" | "direct" | "style";
} | {
    type: "color";
    source: "direct" | "style";
    rgb: string;
};
type CellVerticalAlign = NonNullable<TableCellFormatting["verticalAlign"]>;
type EffectiveTableCellFormatting = Readonly<{
    width: EffectiveTableCellWidth;
    background: EffectiveTableCellBackground;
    borders: DeepReadonly<TableCellBorders> | undefined;
    margins: TableCellMarginsAttrs | undefined;
    verticalAlign: CellVerticalAlign | undefined;
}>;
export type TableCellPosition = {
    isFirstRow?: boolean;
    isLastRow?: boolean;
    isFirstColumn?: boolean;
    isLastColumn?: boolean;
};
type ResolveEffectiveTableCellFormattingOptions = {
    directFormatting: TableCellFormatting | undefined;
    /** The table style's cell properties for this cell, conditional formats over the whole table's. */
    styleFormatting: DeepReadonly<TableCellFormatting> | undefined;
    /** The table style's whole-table `w:tcPr` alone. */
    wholeTableStyleFormatting: DeepReadonly<TableCellFormatting> | undefined;
    tableBorders: DeepReadonly<TableBorders> | undefined;
    position: TableCellPosition;
    gridWidthPercent: number | undefined;
    defaultMargins: TableCellMarginsAttrs | undefined;
    theme: DeepReadonly<Theme> | null | undefined;
};
/**
 * Resolve the display-facing table-cell cascade without mutating authored
 * OOXML formatting. Source discriminators keep inherited values distinct from
 * direct values that the editor may later override.
 */
export declare const resolveEffectiveTableCellFormatting: ({ directFormatting, styleFormatting, wholeTableStyleFormatting, tableBorders, position, gridWidthPercent, defaultMargins, theme, }: ResolveEffectiveTableCellFormattingOptions) => EffectiveTableCellFormatting;
/**
 * One row's default cell margins: its `w:tblPrEx/w:tblCellMar` over
 * the table's, side by side. A side the exception leaves out keeps the
 * table's; a cell's own `w:tcMar` still sits over the result. Returns
 * `tableDefaults` itself when the row states no margin exception.
 */
export declare const rowExceptionCellMargins: (tableDefaults: TableCellMarginsAttrs | undefined, exception: DeepReadonly<CellMargins> | undefined) => TableCellMarginsAttrs | undefined;
/** A `w:tblCellMar` / `w:tcMar` property set as per-side twips. */
export declare const cellMarginsToAttrs: (margins: DeepReadonly<CellMargins>) => TableCellMarginsAttrs;
export {};
