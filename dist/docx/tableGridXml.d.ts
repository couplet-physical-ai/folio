/**
 * The `w:tblGrid` a table's model writes when no capture stands in for it.
 * The serializer writes it; the parser keeps a capture only when the source
 * grid differs from it, so a table without one reads back as it was written.
 */
import { inferredTableColumnCount, MAX_TABLE_GRID_COLUMNS as MAX_GRID_COLUMNS } from "@stll/docx-core/model";
import type { Table } from "../types/document.js";
/**
 * The most grid columns a table declares. Far above what any editor lays out,
 * it bounds a grid built from a source's skipped-column
 * and span counts, which a file can state at any size.
 */
export { MAX_GRID_COLUMNS };
/**
 * Columns the grid has to declare: the widest row's total of skipped columns
 * and spans, because a grid narrower than a row leaves cells with no column
 * to sit in. At most {@link MAX_GRID_COLUMNS}.
 */
export declare const gridColumnCount: typeof inferredTableColumnCount;
/** The number of grid columns the live table writes, independent of its snapshot. */
export declare const liveGridColumnCount: (table: Table) => number;
/**
 * `w:tblGrid` from the model.
 *
 * `w:tblGrid` is required on every `w:tbl` and `w:w` is optional on a
 * `w:gridCol`, so a table whose column widths were never measured (one the
 * comparison creates, say) still declares a grid, just without widths.
 * `w:tblGridChange` records the grid a reviewer replaced. It is history, so
 * no width in the model derives it, and a rebuilt grid that leaves it out
 * accepts the reviewer's change without saying so. The schema declares it
 * after every `w:gridCol`, so it is appended.
 */
export declare const modelTableGrid: (table: Table) => string;
