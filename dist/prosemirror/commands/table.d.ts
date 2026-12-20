/**
 * ProseMirror Table Commands — thin re-exports from extension system
 *
 * Table context detection, insert/delete operations, borders, cell styling.
 * All implementations live in extensions/nodes/TableExtension.ts; this file
 * re-exports for backward compatibility.
 */
import type { EditorState, Transaction } from "prosemirror-state";
import type { BorderPreset, TableBorderPreset } from "../extensions/nodes/TableExtension.js";
import type { TableBorderCommandSpec, TableCellBorderCommandSpec, TableCellMarginsCommand, TablePropertiesCommand, TableStyleCommand } from "../extensions/types.js";
export type { TableContextInfo, BorderPreset, TableBorderPreset, } from "../extensions/nodes/TableExtension.js";
export { getTableContext, isInTable } from "../extensions/nodes/TableExtension.js";
export declare function insertTable(rows: number, cols: number): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function addRowAbove(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function addRowBelow(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function deleteRow(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function addColumnLeft(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function addColumnRight(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function deleteColumn(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function deleteTable(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function selectTable(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function selectRow(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function selectColumn(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function mergeCells(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function splitCell(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function setCellBorder(side: "top" | "bottom" | "left" | "right" | "all", spec: TableCellBorderCommandSpec | null, clearOthers?: boolean): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setTableBorderPreset(preset: TableBorderPreset): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setTableBorders(preset: BorderPreset, borderSpec?: TableBorderCommandSpec): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function removeTableBorders(state: EditorState, dispatch?: (tr: Transaction) => void): boolean;
export declare function setAllTableBorders(state: EditorState, dispatch?: (tr: Transaction) => void, borderSpec?: TableBorderCommandSpec): boolean;
export declare function setOutsideTableBorders(state: EditorState, dispatch?: (tr: Transaction) => void, borderSpec?: TableBorderCommandSpec): boolean;
export declare function setInsideTableBorders(state: EditorState, dispatch?: (tr: Transaction) => void, borderSpec?: TableBorderCommandSpec): boolean;
export declare function setCellVerticalAlign(align: "top" | "center" | "bottom"): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setCellMargins(margins: TableCellMarginsCommand): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setCellTextDirection(direction: string | null): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function toggleNoWrap(): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setRowHeight(height: number | null, rule?: "auto" | "atLeast" | "exact"): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function toggleHeaderRow(): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function distributeColumns(): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function autoFitContents(): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setTableProperties(props: TablePropertiesCommand): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function applyTableStyle(styleData: TableStyleCommand): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setCellFillColor(color: string | null): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setTableBorderColor(color: string): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export declare function setTableBorderWidth(size: number): (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
