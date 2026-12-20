/**
 * Table model operations — framework-agnostic types and pure functions over the
 * folio document model's `Table`, `TableRow`, and `TableCell` shapes.
 *
 * Extracted from the React `table-types` module (originally the TableToolbar) so
 * the cell-selection manager and any adapter can share one implementation of the
 * add/delete row/column, merge, and split math. Pure data in, pure data out — no
 * ProseMirror, no DOM, no React.
 */
import type { BorderStyle, Table, TableAlignment, TableCell, TableWidthType } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
export type TablePropertiesCommand = {
    width?: number | null;
    widthType?: TableWidthType | null;
    justification?: TableAlignment | null;
};
export declare const TABLE_PROPERTY_JUSTIFICATIONS: readonly TableAlignment[];
export declare const toTablePropertyJustification: (value: string | null | undefined) => NonNullable<TablePropertiesCommand["justification"]>;
export type TableAction = "addRowAbove" | "addRowBelow" | "addColumnLeft" | "addColumnRight" | "deleteRow" | "deleteColumn" | "mergeCells" | "splitCell" | "deleteTable" | "selectTable" | "selectRow" | "selectColumn" | "borderAll" | "borderOutside" | "borderInside" | "borderNone" | "borderTop" | "borderBottom" | "borderLeft" | "borderRight" | {
    type: "cellFillColor";
    color: string | null;
} | {
    type: "borderColor";
    color: string;
} | {
    type: "borderWidth";
    size: number;
} | {
    type: "cellBorder";
    side: "top" | "bottom" | "left" | "right" | "all";
    style: BorderStyle;
    size: number;
    color: string;
} | {
    type: "cellVerticalAlign";
    align: "top" | "center" | "bottom";
} | {
    type: "cellMargins";
    margins: {
        top?: number;
        bottom?: number;
        left?: number;
        right?: number;
    };
} | {
    type: "cellTextDirection";
    direction: string | null;
} | {
    type: "toggleNoWrap";
} | {
    type: "rowHeight";
    height: number | null;
    rule?: "auto" | "atLeast" | "exact";
} | {
    type: "toggleHeaderRow";
} | {
    type: "distributeColumns";
} | {
    type: "autoFitContents";
} | {
    type: "tableProperties";
    props: TablePropertiesCommand;
} | {
    type: "openTableProperties";
} | {
    type: "applyTableStyle";
    styleId: string;
};
export type TableSelection = {
    tableIndex: number;
    rowIndex: number;
    columnIndex: number;
    selectedCells?: {
        startRow: number;
        startCol: number;
        endRow: number;
        endCol: number;
    };
};
export type TableContext = {
    /** The selected table as the document holds it: read it, never write it. */
    table: DeepReadonly<Table>;
    selection: TableSelection;
    hasMultiCellSelection: boolean;
    canSplitCell: boolean;
    rowCount: number;
    columnCount: number;
};
export declare const getColumnCount: (table: DeepReadonly<Table>) => number;
/** The cell at a grid position: a writable table gives a writable cell. */
export declare const getCellAt: <Cell extends DeepReadonly<TableCell>>(table: {
    readonly rows: readonly {
        readonly cells: readonly Cell[];
    }[];
}, rowIndex: number, columnIndex: number) => Cell | null;
export declare const createTableContext: (table: DeepReadonly<Table>, selection: TableSelection) => TableContext;
export declare const addRow: (table: Table, atIndex: number, position?: "before" | "after") => Table;
export declare const deleteRow: (table: Table, rowIndex: number) => Table;
export declare const addColumn: (table: Table, atIndex: number, position?: "before" | "after") => Table;
export declare const deleteColumn: (table: Table, columnIndex: number) => Table;
export declare const mergeCells: (table: Table, selection: TableSelection) => Table;
export declare const splitCell: (table: Table, rowIndex: number, columnIndex: number) => Table;
