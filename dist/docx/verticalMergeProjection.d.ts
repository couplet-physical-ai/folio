import type { Table, TableCell } from "../types/document.js";
/** The reader and revision resolver share which continuation cells remain visible. */
export type RowSpanInfo = {
    rowSpan: number;
    skip: boolean;
    preserveVMergeRestart?: boolean;
    continuationCells?: TableCell[];
};
export declare function calculateRowSpans(table: Table): Map<string, RowSpanInfo>;
/**
 * Whether a cell carries content a vertical-merge continuation must not hide.
 * The reader keeps such a continuation as a cell of its own.
 */
export declare function tableCellHasMeaningfulContent(cell: TableCell): boolean;
