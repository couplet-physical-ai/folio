/**
 * Placement of a `w:tblpPr` positioned table.
 *
 * Wrap-zone extraction and final floating-table placement must agree on X.
 * Resolution order per `w:tblpPr` (§17.4.57): a `tblpXSpec` keyword supersedes
 * any `tblpX` offset ("that value is ignored"), then the explicit `tblpX`
 * offset, then the table's own `w:jc` justification, then the left margin.
 * `inside`/`outside` follow the physical page number. The result stays
 * signed when the table is wider than its
 * anchor frame; final placement owns the physical-page clamp.
 *
 * @packageDocumentation
 */
import type { FloatingTablePosition, FlowBlock, TableBlock } from "../types.js";
export declare const hasRaisedTableWrap: (block: FlowBlock) => boolean;
export type FacingTableOffsets = ReadonlyMap<FlowBlock["id"], number>;
export declare const isFacingTable: (block: FlowBlock) => boolean;
export declare const isTextAnchoredTable: (block: FlowBlock | undefined) => boolean;
type FloatingTablePageXOptions = {
    anchor: FloatingTablePosition;
    table: Pick<TableBlock, "bidi" | "indentCompatibility" | "justification" | "rows">;
    tableWidth: number;
    marginWidth: number;
    pageWidth: number;
    marginLeft: number;
    textFrameWidth: number;
    textFrameLeft: number;
    pageNumber?: number;
};
/**
 * X of the table's left edge relative to the content-box left edge, px.
 */
export declare function resolveFloatingTableX(anchor: FloatingTablePosition, justification: TableBlock["justification"], tableWidth: number, contentWidth: number, pageNumber?: number): number;
/**
 * Absolute page X after resolving the selected anchor frame and constraining
 * the table to the physical page.
 */
export declare function resolveFloatingTablePageX({ anchor, table, tableWidth, marginWidth, pageWidth, marginLeft, textFrameWidth, textFrameLeft, pageNumber, }: FloatingTablePageXOptions): number;
type FloatingTableWrapOptions = {
    /** Left edge of the table's exclusion box relative to the frame left, px. */
    exclusionLeft: number;
    /** Right edge of the table's exclusion box relative to the frame left, px. */
    exclusionRight: number;
    /** Width of the text frame being wrapped against, px. */
    frameWidth: number;
};
/** Use the same single wrapping strip for normal, raised and painted tables.
 * A table wider than half the frame can start in its left half but leave
 * room for text only on its left. */
export declare function resolveFloatingTableWrapMargins({ exclusionLeft, exclusionRight, frameWidth, }: FloatingTableWrapOptions): {
    leftMargin: number;
    rightMargin: number;
};
type FloatingTableYOptions = {
    anchor: FloatingTablePosition | undefined;
    tableHeight: number;
    pageHeight: number;
    marginTop: number;
    marginBottom: number;
};
type FloatingTableY = {
    frame: "anchor" | "page";
    top: number;
};
/**
 * Resolve body table Y for measurement and pagination. A vertical alignment
 * supersedes a numeric offset. Text-relative alignments pin to the anchor
 * paragraph's top. With no explicit position the table follows the cursor.
 */
export declare function resolveFloatingTableY({ anchor, tableHeight, pageHeight, marginTop, marginBottom, }: FloatingTableYOptions): FloatingTableY | undefined;
export {};
