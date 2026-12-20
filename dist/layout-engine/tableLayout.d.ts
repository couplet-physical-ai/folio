/**
 * Places measured tables onto pages: row splitting across pages, repeated
 * header rows, rendered-break and tracked-change row handling, row footnote
 * collection, and floating table placement.
 */
import { createPaginator } from "./paginator.js";
import type { LayoutOptions, TableBlock, TableMeasure } from "./types.js";
/**
 * Calculate total height of header rows from their measures.
 */
export declare function getHeaderRowsHeight(measure: TableMeasure, headerRowCount: number): number;
type LayoutTableOptions = {
    block: TableBlock;
    measure: TableMeasure;
    paginator: ReturnType<typeof createPaginator>;
    footnoteHeightById: LayoutOptions["footnoteHeightById"];
    headerGroupStart: LayoutOptions["tableHeaderGroupStart"];
};
/** Layout a table block onto pages. */
export declare function layoutTable({ block, measure, paginator, footnoteHeightById, headerGroupStart, }: LayoutTableOptions): void;
/**
 * Layout a floating table (anchored) without advancing the cursor.
 */
export declare function layoutFloatingTable(block: TableBlock, measure: TableMeasure, paginator: ReturnType<typeof createPaginator>): void;
export {};
