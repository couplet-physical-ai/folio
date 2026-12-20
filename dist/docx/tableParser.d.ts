import { tableColumnWidthFields } from "@stll/docx-core/model";
import type { BlockContent, CellMargins, ConditionalFormatStyle, FloatingTableProperties, MediaFile, PositionedBookmarkMarker, PositionedMoveRangeMarker, PreservedChild, RelationshipMap, Table, TableBorders, TableCell, TableCellBlock, TableCellFormatting, TableFormatting, TableGridChange, TableLook, TableMeasurement, TablePreservedMarkup, TablePropertyExceptionFormatting, TableRow, TableRowFormatting, Theme } from "../types/document.js";
/**
 * Table Parser - Parse tables with full OOXML structure
 *
 * OOXML tables consist of:
 * - w:tbl - Table element
 * - w:tblPr - Table properties (width, borders, style)
 * - w:tblGrid - Column width definitions
 * - w:tr - Table rows
 * - w:trPr - Row properties (height, header)
 * - w:tc - Table cells
 * - w:tcPr - Cell properties (width, borders, merge)
 *
 * Cell merging:
 * - Horizontal: w:gridSpan (how many grid columns this cell spans)
 * - Vertical: w:vMerge (restart = start of merge, continue = continuation)
 *
 * OOXML Reference:
 * - w:tbl contains w:tblPr, w:tblGrid, and w:tr elements
 * - w:tr contains w:trPr and w:tc elements
 * - w:tc contains w:tcPr and content (paragraphs, tables)
 */
import type { DeepReadonly } from "../types/documentModel.js";
import { type OwnedElsewhere } from "./containerChildren.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Sanity cap on `w:gridSpan` (and the derived table column count). Word's
 * practical column limit is 63; a hostile/corrupt value here would blow up
 * every downstream structure sized by column count (TableMap, border grids,
 * cell-grid arrays).
 */
export declare const MAX_TABLE_COLUMNS = 63;
/**
 * Parse a table measurement (width, height, etc.)
 *
 * @param element - Element with w:w and w:type attributes
 * @returns Parsed measurement or undefined
 */
export declare function parseTableMeasurement(element: XmlElement | null): TableMeasurement | undefined;
/**
 * Parse a single border specification
 *
 * @param element - Border element (w:top, w:bottom, etc.)
 * @returns Parsed border or undefined
 */
/**
 * Parse table borders (w:tblBorders or w:tcBorders)
 *
 * @param bordersElement - The borders container element
 * @returns Parsed borders or undefined
 */
export declare function parseTableBorders(bordersElement: XmlElement | null): TableBorders | undefined;
/**
 * Parse cell margins (w:tblCellMar or w:tcMar)
 *
 * @param marginsElement - The margins container element
 * @returns Parsed margins or undefined
 */
export declare function parseCellMargins(marginsElement: XmlElement | null): CellMargins | undefined;
/**
 * Read a `w:tblLook` (the only reader; `styleParser` calls this one).
 *
 * What the author wrote, and nothing more: `w:val` verbatim and each flag as
 * stated, absent, `false` or `true`. Folding `w:val`'s bits into the flags here
 * would forget which of the two the document said, and writing the result back
 * would invent attributes the author never had. `resolveTableLook` owns the
 * other direction.
 *
 * @param lookElement - The w:tblLook element
 * @returns Parsed table look or undefined
 */
export declare function parseTableLook(lookElement: XmlElement | null): TableLook | undefined;
/**
 * Parse floating table properties (w:tblpPr)
 *
 * @param tblpPrElement - The w:tblpPr element
 * @returns Parsed floating properties or undefined
 */
export declare function parseFloatingTableProperties(tblpPrElement: XmlElement | null): FloatingTableProperties | undefined;
export declare function parseTableProperties(tblPrElement: XmlElement | null): TableFormatting | undefined;
/**
 * Parse a row's table property exceptions (`w:tblPrEx`).
 *
 * The nine children are the table's own, read by the same handlers, so an
 * exception and the property it overrides can never be read into two different
 * shapes. `w:tblPrExChange` is a revision rather than a property and is read by
 * {@link parseTablePropertyExceptionChanges}.
 */
export declare function parseTablePropertyExceptions(tblPrExElement: XmlElement | null): TablePropertyExceptionFormatting | undefined;
export declare function isTableCellMergeRevisionValue(value: unknown): value is "continue" | "rest";
export declare function isTableCellMergeRevisionContinuation(value: "continue" | "rest" | undefined): boolean;
/**
 * Parse table row properties (w:trPr)
 *
 * @param trPrElement - The w:trPr element
 * @returns Parsed row formatting
 */
export declare function parseTableRowProperties(trPrElement: XmlElement | null): TableRowFormatting | undefined;
/**
 * Parse conditional format style (for table style conditional formatting)
 *
 * @param cnfElement - The w:cnfStyle element
 * @returns Parsed conditional format or undefined
 */
export declare function parseConditionalFormatStyle(cnfElement: XmlElement | null): ConditionalFormatStyle | undefined;
/**
 * Parse table cell properties (w:tcPr)
 *
 * @param tcPrElement - The w:tcPr element
 * @returns Parsed cell formatting
 */
export declare function parseTableCellProperties(tcPrElement: XmlElement | null): TableCellFormatting | undefined;
/**
 * Record a `CT_SdtRow` / `CT_SdtCell` on the rows or cells it wrapped.
 *
 * Both are transparent: what they hold is ordinary rows and cells, and the
 * control adds properties and an end mark. folio keeps the children modelled
 * and puts the control on each of them rather than modelling a wrapper
 * between them, because a table's children are rows and a row's are cells,
 * and neither has a node to spare for something that is not one.
 *
 * Outermost first, so a control inside a control — a bound row inside a
 * repeating section — comes back nested the way it was written. The
 * recursion reads the inner one first, so the outer prepends.
 */
type TablePreservedChild = NonNullable<TablePreservedMarkup["children"]>[number];
/**
 * Parse table cell content, including nested block controls.
 *
 * @param tcElement - The w:tc element
 * @param styles - Style definitions
 * @param theme - Theme for color/font resolution
 * @param numbering - Numbering definitions for lists
 * @param rels - Relationships for hyperlinks
 * @param media - Media files for images
 * @returns Array of content blocks
 */
type TableParseOptions = {
    inHeaderFooter?: boolean;
    rootXmlns?: Record<string, string>;
    /** The ledger of the package this table belongs to; a table read on its own has none. */
    previews?: PreviewLedger;
    context?: ParseContext | undefined;
};
/** What a table's rows, cells and blocks read: the ledger is settled where the walk enters. */
type TableScope = TableParseOptions & {
    previews: PreviewLedger;
};
/** The parts and maps a table's content is read against. */
type TableParseResources = {
    styles: StyleMap | null;
    theme: DeepReadonly<Theme> | null;
    numbering: NumberingMap | null;
    rels: RelationshipMap | null;
    media: Map<string, MediaFile> | null;
};
/** One cell's block sequence, or a block control's inside it, as it is read. */
type CellChildrenWalk = {
    resources: TableParseResources;
    options: TableScope;
    modelled: TableCellBlock[];
    captured: PreservedChild[];
};
export declare const CELL_CONTENT_HANDLERS: {
    readonly tcPr: OwnedElsewhere<"block-content", "tcPr">;
    readonly sectPr: "capture";
    readonly altChunk: "capture";
    readonly commentRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly commentRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly customXmlDelRangeEnd: "capture";
    readonly customXmlDelRangeStart: "capture";
    readonly customXmlInsRangeEnd: "capture";
    readonly customXmlInsRangeStart: "capture";
    readonly customXmlMoveFromRangeEnd: "capture";
    readonly customXmlMoveFromRangeStart: "capture";
    readonly customXmlMoveToRangeEnd: "capture";
    readonly customXmlMoveToRangeStart: "capture";
    readonly del: "capture";
    readonly ins: "capture";
    readonly moveFrom: "capture";
    readonly moveTo: "capture";
    readonly permEnd: "capture";
    readonly permStart: "capture";
    readonly proofErr: "capture";
    readonly moveFromRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveFromRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveToRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveToRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly p: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, options, modelled, }: CellChildrenWalk) => void;
    readonly tbl: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, options, modelled, }: CellChildrenWalk) => void;
    readonly sdt: (child: XmlElement, { resources, options, modelled }: CellChildrenWalk) => "capture" | undefined;
    readonly customXml: (child: XmlElement, { resources, options, modelled }: CellChildrenWalk) => void;
    readonly bookmarkStart: (child: XmlElement, { modelled }: CellChildrenWalk) => void;
    readonly bookmarkEnd: (child: XmlElement, { modelled }: CellChildrenWalk) => void;
};
/**
 * Parse a table cell (w:tc)
 *
 * @param tcElement - The w:tc element
 * @param styles - Style definitions
 * @param theme - Theme for color/font resolution
 * @param numbering - Numbering definitions for lists
 * @param rels - Relationships for hyperlinks
 * @param media - Media files for images
 * @returns Parsed table cell
 */
export declare function parseTableCell(tcElement: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options?: TableParseOptions): TableCell;
/** One row's children, or a cell-level content control's, as they are read. */
type RowChildrenWalk = {
    resources: TableParseResources;
    options: TableScope;
    row: TableRow;
    bookmarks: PositionedBookmarkMarker[];
    moveRangeMarkers: PositionedMoveRangeMarker[];
    preservedChildren: TablePreservedChild[];
    sourceOrder: {
        next: number;
    };
    customXmlIdentity: {
        next: number;
    };
};
type PositionRowMoveRange = (child: XmlElement, walk: RowChildrenWalk) => void;
export declare const ROW_CONTENT_HANDLERS: {
    readonly commentRangeEnd: "capture";
    readonly commentRangeStart: "capture";
    readonly customXmlPr: "capture";
    readonly customXmlDelRangeEnd: "capture";
    readonly customXmlDelRangeStart: "capture";
    readonly customXmlInsRangeEnd: "capture";
    readonly customXmlInsRangeStart: "capture";
    readonly customXmlMoveFromRangeEnd: "capture";
    readonly customXmlMoveFromRangeStart: "capture";
    readonly customXmlMoveToRangeEnd: "capture";
    readonly customXmlMoveToRangeStart: "capture";
    readonly del: "capture";
    readonly ins: "capture";
    readonly moveFrom: "capture";
    readonly moveFromRangeEnd: PositionRowMoveRange;
    readonly moveFromRangeStart: PositionRowMoveRange;
    readonly moveTo: "capture";
    readonly moveToRangeEnd: PositionRowMoveRange;
    readonly moveToRangeStart: PositionRowMoveRange;
    readonly permEnd: "capture";
    readonly permStart: "capture";
    readonly proofErr: "capture";
    readonly tr: (child: XmlElement, { options }: RowChildrenWalk) => "capture";
    readonly trPr: OwnedElsewhere<"row-content", "trPr">;
    readonly tblPrEx: OwnedElsewhere<"row-content", "tblPrEx">;
    readonly tc: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, options, row, }: RowChildrenWalk) => void;
    readonly sdt: (child: XmlElement, walk: RowChildrenWalk) => "capture" | undefined;
    readonly customXml: (child: XmlElement, walk: RowChildrenWalk) => "capture" | undefined;
    readonly bookmarkStart: (child: XmlElement, { row, bookmarks }: RowChildrenWalk) => void;
    readonly bookmarkEnd: (child: XmlElement, { row, bookmarks }: RowChildrenWalk) => void;
};
/**
 * Parse a table row (w:tr)
 *
 * @param trElement - The w:tr element
 * @param styles - Style definitions
 * @param theme - Theme for color/font resolution
 * @param numbering - Numbering definitions for lists
 * @param rels - Relationships for hyperlinks
 * @param media - Media files for images
 * @returns Parsed table row
 */
export declare function parseTableRow(trElement: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options?: TableParseOptions): TableRow;
export declare const parseTableGridWidthFields: (grid: XmlElement | null, inferColumnCount?: () => number) => ReturnType<typeof tableColumnWidthFields>;
/** Parse the numeric layout widths in twips from the live `w:tblGrid`. */
export declare function parseTableGrid(tblGridElement: XmlElement | null): number[] | undefined;
/**
 * The grid a `w:tblGridChange` snapshots, from the change's own `w:tblGrid`.
 *
 * {@link parseTableGrid} reads the *live* grid, where a column with no `w:w`
 * is a column folio has no width for and a grid of nothing but those is no
 * grid at all. A snapshot is a record of what stood, so every `w:gridCol`
 * survives whether or not it stated a width, and `undefined` is what says the
 * column stated none.
 */
export declare function parseTableGridChange(gridElement: XmlElement): TableGridChange | undefined;
/** One table's children, or a row-level content control's, as they are read. */
type TableChildrenWalk = {
    resources: TableParseResources;
    options: TableScope;
    table: Table;
    rowsWithGridOffsets: Set<number>;
    bookmarks: PositionedBookmarkMarker[];
    preservedChildren: TablePreservedChild[];
    customXmlIdentity: {
        next: number;
    };
};
export declare const TABLE_CONTENT_HANDLERS: {
    readonly bookmarkStart: (child: XmlElement, { table, bookmarks }: TableChildrenWalk) => void;
    readonly bookmarkEnd: (child: XmlElement, { table, bookmarks }: TableChildrenWalk) => void;
    readonly commentRangeEnd: "capture";
    readonly commentRangeStart: "capture";
    readonly customXmlPr: "capture";
    readonly customXmlDelRangeEnd: "capture";
    readonly customXmlDelRangeStart: "capture";
    readonly customXmlInsRangeEnd: "capture";
    readonly customXmlInsRangeStart: "capture";
    readonly customXmlMoveFromRangeEnd: "capture";
    readonly customXmlMoveFromRangeStart: "capture";
    readonly customXmlMoveToRangeEnd: "capture";
    readonly customXmlMoveToRangeStart: "capture";
    readonly del: "capture";
    readonly ins: "capture";
    readonly moveFrom: "capture";
    readonly moveFromRangeEnd: "capture";
    readonly moveFromRangeStart: "capture";
    readonly moveTo: "capture";
    readonly moveToRangeEnd: "capture";
    readonly moveToRangeStart: "capture";
    readonly permEnd: "capture";
    readonly permStart: "capture";
    readonly proofErr: "capture";
    readonly tblPr: OwnedElsewhere<"table-content", "tblPr">;
    readonly tblGrid: OwnedElsewhere<"table-content", "tblGrid">;
    readonly tr: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, options, table, rowsWithGridOffsets, }: TableChildrenWalk) => void;
    readonly sdt: (child: XmlElement, walk: TableChildrenWalk) => "capture" | undefined;
    readonly customXml: (child: XmlElement, walk: TableChildrenWalk) => "capture" | undefined;
};
/**
 * Parse a table element (w:tbl)
 *
 * @param tblElement - The w:tbl element
 * @param styles - Style definitions
 * @param theme - Theme for color/font resolution
 * @param numbering - Numbering definitions for lists
 * @param rels - Relationships for hyperlinks
 * @param media - Media files for images
 * @returns Parsed table
 */
export declare function parseTable(tblElement: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options?: TableParseOptions): Table | undefined;
/**
 * Get the number of columns in a table
 *
 * Uses the table grid if available, otherwise counts cells in first row.
 *
 * @param table - The table to measure
 * @returns Number of columns
 */
export declare function getTableColumnCount(table: Table): number;
/**
 * Get the number of rows in a table
 *
 * @param table - The table to measure
 * @returns Number of rows
 */
export declare function getTableRowCount(table: Table): number;
/**
 * Check if a cell is part of a vertical merge
 *
 * @param cell - The cell to check
 * @returns true if cell continues a vertical merge
 */
export declare function isCellMergeContinuation(cell: TableCell): boolean;
/**
 * Check if a cell starts a vertical merge
 *
 * @param cell - The cell to check
 * @returns true if cell starts a vertical merge
 */
export declare function isCellMergeStart(cell: TableCell): boolean;
/**
 * Check if a cell spans multiple columns
 *
 * @param cell - The cell to check
 * @returns true if cell spans multiple columns
 */
export declare function isCellHorizontallyMerged(cell: TableCell): boolean;
/**
 * Check if table has header row
 *
 * @param table - The table to check
 * @returns true if first row is marked as header
 */
export declare function hasHeaderRow(table: Table): boolean;
/**
 * Get all header rows from a table
 *
 * @param table - The table to search
 * @returns Array of header rows
 */
export declare function getHeaderRows(table: Table): TableRow[];
/**
 * Check if table is a floating table
 *
 * @param table - The table to check
 * @returns true if table has floating properties
 */
export declare function isFloatingTable(table: Table): boolean;
export {};
