/**
 * TableSelectionManager
 *
 * Framework-agnostic class for managing table cell selection state.
 * Extracted from the React `useTableSelection` hook.
 *
 * Handles:
 * - Cell selection via data-attribute queries on the DOM
 * - Table document operations (add/delete rows/columns, merge/split)
 */
import type { Document, Table } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import { type TableAction, type TableContext } from "../utils/tableOperations.js";
import { Subscribable } from "./Subscribable.js";
import type { CellCoordinates } from "./types.js";
/** Data attributes for table elements in the rendered DOM */
export declare const TABLE_DATA_ATTRIBUTES: {
    readonly TABLE_INDEX: "data-table-index";
    readonly ROW_INDEX: "data-row";
    readonly COLUMN_INDEX: "data-col";
    readonly TABLE_CELL: "data-table-cell";
};
/**
 * Find table cell coordinates from a click target by walking up the DOM
 * and reading data attributes.
 */
export declare function findTableFromClick(target: EventTarget | null, container?: HTMLElement | null): CellCoordinates | null;
/** Get a table from the document by index. */
export declare function getTableFromDocument(doc: Document, tableIndex: number): Table | null;
/** Update a table in the document immutably. */
export declare function updateTableInDocument(doc: Document, tableIndex: number, newTable: Table): Document;
/** Delete a table from the document immutably. */
export declare function deleteTableFromDocument(doc: Document, tableIndex: number): Document;
/**
 * Tracked table-selection state: the selected cell coordinates plus the derived
 * {@link TableContext} (and the resolved table) for the current document.
 */
export type TableSelectionState = {
    context: TableContext | null;
    /** The selected table as the document holds it: read it, never write it. */
    table: DeepReadonly<Table> | null;
    tableIndex: number | null;
    rowIndex: number | null;
    columnIndex: number | null;
};
/**
 * Outcome of dispatching a structural {@link TableAction} against a document.
 *  - `noop`: nothing to apply here (no live selection, or a border/selection
 *    action that the toolbar handles directly).
 *  - `deleted`: the table was removed and the selection cleared.
 *  - `updated`: the table was mutated; the selection now tracks the new table.
 */
export type TableActionResult = {
    type: "noop";
} | {
    type: "deleted";
    document: Document;
} | {
    type: "updated";
    document: Document;
    context: TableContext;
};
export declare class TableSelectionManager extends Subscribable<TableSelectionState> {
    constructor();
    /**
     * Track cell coordinates before a document model is available. This supports
     * adapter pointer state without fabricating a table context; callers that
     * need structural operations should use {@link selectCell} with a document.
     */
    selectCellCoordinates(coords: CellCoordinates): void;
    /**
     * Select a cell within `doc`. Resolves the table at `coords.tableIndex` and
     * derives the full {@link TableContext}. Returns the context, or `null` (and
     * clears the selection) when that table no longer exists.
     */
    selectCell(doc: ReadonlyDocument, coords: CellCoordinates): TableContext | null;
    /** Clear the current selection. */
    clearSelection(): void;
    /** Check if a specific cell is the current selection. */
    isCellSelected(tableIndex: number, rowIndex: number, columnIndex: number): boolean;
    /**
     * Dispatch a structural table action against `doc`. Mutating actions
     * (add/delete row or column, merge, split, delete table) return the resulting
     * document and re-track the selection against it; border-style and selection
     * actions are routed through the toolbar's own handlers and resolve to `noop`.
     * `doc` is never written: the action edits a copy of it, so the result shares
     * nothing with the model it started from.
     */
    handleAction(doc: ReadonlyDocument, action: TableAction): TableActionResult;
}
