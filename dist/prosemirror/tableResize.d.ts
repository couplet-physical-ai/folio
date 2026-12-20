/**
 * Table-resize commands and width-read helpers shared by the React and Vue
 * adapters. A resize is a command the adapter runs through the editor, so the
 * canonical session applies it as table edits; the gesture state machines
 * (which DOM handle is grabbed, pixel deltas, listener wiring) stay in each
 * adapter.
 *
 * Widths and heights are stored in twips (1/20 of a point) on the PM doc,
 * matching OOXML's `w:tblGrid` and `w:tcW` units.
 */
import type { Command } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/** 1px ≈ 15 twips at 96dpi (20 twips/pt × 72pt/in ÷ 96px/in). */
export declare const TWIPS_PER_PIXEL = 15;
/** Minimum column width (~0.2"). */
export declare const MIN_CELL_WIDTH_TWIPS = 300;
/** Minimum row height (~0.14"). */
export declare const MIN_ROW_HEIGHT_TWIPS = 200;
type RowResizeDeltaOptions = {
    currentHeight: number;
    delta: number;
    minimumHeight: number;
};
export declare function clampRowResizeDelta({ currentHeight, delta, minimumHeight, }: RowResizeDeltaOptions): number;
/** Read the [left, right] column widths at `colIndex` in the table starting at `pmStart`. */
export declare function readColumnWidths(view: EditorView, pmStart: number, colIndex: number): {
    left: number;
    right: number;
} | null;
/**
 * Read the row height (in twips) for `rowIndex` in the table starting at
 * `pmStart`. Returns null if the row has no explicit height — the caller
 * can fall back to measuring the rendered DOM cell.
 */
export declare function readRowHeight(view: EditorView, pmStart: number, rowIndex: number): number | null;
/** Read the last-column width (the one being resized from the table's right edge). */
export declare function readColumnWidthAt(view: EditorView, pmStart: number, colIndex: number): number | null;
/** A column-pair resize, preserving each spanning cell's full grid width. */
export declare const columnResizeCommand: (opts: {
    pmStart: number;
    colIdx: number;
    newLeft: number;
    newRight: number;
}) => Command;
/** A row resize: the row's `height`, at least that tall. */
export declare const rowResizeCommand: (opts: {
    pmStart: number;
    rowIdx: number;
    newHeight: number;
}) => Command;
/** A right-edge resize, including cells that span the resized column. */
export declare const rightEdgeResizeCommand: (opts: {
    pmStart: number;
    colIdx: number;
    newWidth: number;
}) => Command;
export {};
