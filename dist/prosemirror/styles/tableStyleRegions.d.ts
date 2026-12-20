/**
 * Which regions of a table style (`w:tblStylePr`) apply to a cell.
 *
 * The load path layers each cell's conditional formatting from these regions,
 * and the live editor resolves a paragraph an edit creates inside a cell from
 * the same list, so both read one cell the same way.
 */
import type { ResolvedTableLook } from "../../docx/tableLook.js";
import type { ConditionalFormatStyle } from "../../types/index.js";
export type TableStyleRegion = "wholeTable" | "band1Horz" | "band2Horz" | "band1Vert" | "band2Vert" | "firstCol" | "lastCol" | "firstRow" | "lastRow" | "nwCell" | "neCell" | "swCell" | "seCell";
type TableStyleHeaderOptions = {
    look: ResolvedTableLook;
    totalRows: number;
    repeats: (rowIndex: number) => boolean;
};
/**
 * The first-row style covers row zero and any consecutive repeating rows
 * that follow it. This region does not control which rows repeat on pages.
 */
export declare const tableStyleHeaderRows: ({ look, totalRows, repeats, }: TableStyleHeaderOptions) => number;
export type TableRowStyleRegion = "wholeTable" | "band1Horz" | "band2Horz" | "firstRow" | "lastRow";
export type TableRowPlacement = {
    look: ResolvedTableLook;
    rowIndex: number;
    totalRows: number;
    /** Number of leading rows in the first-row style region. */
    headerRows: number;
    rowConditionalFormat?: ConditionalFormatStyle | undefined;
};
/**
 * The row-level regions of a table style (`w:tblStylePr`) that apply to one
 * row, lowest precedence first: whole table, horizontal banding, first row,
 * then last row (ECMA-376 §17.7.6).
 */
export declare const tableRowStyleRegions: ({ look, rowIndex, totalRows, headerRows, rowConditionalFormat: rowCnf, }: TableRowPlacement) => TableRowStyleRegion[];
export type TableCellPlacement = {
    look: ResolvedTableLook;
    rowIndex: number;
    totalRows: number;
    /** Number of leading rows in the first-row style region. */
    headerRows: number;
    /** The first grid column the cell covers. */
    column: number;
    colspan: number;
    totalColumns: number;
    rowConditionalFormat?: ConditionalFormatStyle | undefined;
    cellConditionalFormat?: ConditionalFormatStyle | undefined;
};
/**
 * The regions that apply to one cell, lowest precedence first: the whole
 * table, banding, columns, rows, then corners (ECMA-376 §17.7.6). A cell's or
 * row's `w:cnfStyle` overrides what its position implies.
 */
export declare const tableCellStyleRegions: ({ look, rowIndex, totalRows, headerRows, column, colspan, totalColumns, rowConditionalFormat: rowCnf, cellConditionalFormat: cellCnf, }: TableCellPlacement) => TableStyleRegion[];
export {};
