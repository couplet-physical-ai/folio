/**
 * Table Extension — 4 node specs + plugins + commands
 *
 * Uses separate NodeExtension instances for each table node type,
 * plus an Extension for plugins and commands.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";
import type { ColorValue } from "../../../types/colors.js";
import type { DeepReadonly } from "../../../types/documentModel.js";
import type { AnyExtension, Extension, NodeExtension } from "../types.js";
export type TableContextInfo = {
    isInTable: boolean;
    table?: PMNode;
    tablePos?: number;
    rowIndex?: number;
    columnIndex?: number;
    rowCount?: number;
    columnCount?: number;
    hasMultiCellSelection?: boolean;
    canSplitCell?: boolean;
    /** Current cell's dominant border color, if any */
    cellBorderColor?: DeepReadonly<ColorValue>;
    /** Current cell's background/fill color (RGB hex without #), if any */
    cellBackgroundColor?: string;
};
declare function getTableContext(state: EditorState): TableContextInfo;
declare function isInTableCell(state: EditorState): boolean;
declare function goToNextCell(): Command;
declare function goToPrevCell(): Command;
/** The row a row-below insertion opens: its table and its row index. */
export type AddedRowTarget = {
    tablePos: number;
    rowIndex: number;
};
/**
 * Where `addRowBelow` puts its row, read before the insertion: under the last
 * row the selection covers (a merged cell covers every row it spans).
 */
export declare const addedRowTarget: (state: EditorState) => AddedRowTarget | undefined;
/**
 * Puts the caret in the first authored cell of a row. Tab in the last cell
 * lands here after the row is added, wherever the insertion left the caret:
 * the canonical commit may already have moved it into the new row, so a
 * relative "next cell" move would skip a cell.
 */
export declare const goToRowStart: ({ tablePos, rowIndex }: AddedRowTarget) => Command;
export declare const TableNodeExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
export declare const TableRowExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
export declare const TableCellExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
export declare const TableHeaderExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
export type BorderPreset = "all" | "outside" | "inside" | "none";
/** Whole-table border presets (Word's "All Borders" / "No Border"). */
export type TableBorderPreset = "all" | "none";
export declare const TablePluginExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
export declare function createTableExtensions(): AnyExtension[];
export { getTableContext, isInTableCell as isInTable, goToNextCell, goToPrevCell, };
