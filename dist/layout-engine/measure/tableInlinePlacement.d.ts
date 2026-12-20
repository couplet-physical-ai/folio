import { type TableBlock } from "../types.js";
type TableInlinePlacement = {
    alignment: "center";
} | {
    alignment: "left" | "right";
    offset: number;
};
type LeadingCellTable = Pick<TableBlock, "bidi" | "indentCompatibility" | "rows">;
type LeadingEdgeTable = LeadingCellTable & Pick<TableBlock, "indent" | "justification">;
/**
 * Distance the leading border is pulled back so the leading cell's text lands
 * on `w:tblInd`. Zero unless the document uses the pre-Word-2013 indent
 * semantics, where the indent measures to that text edge rather than to the
 * border. Only the leading, indent-bearing edge compensates; centered and
 * trailing-edge tables are placed by their border box.
 */
export declare const resolveLegacyTableLeadingCellInset: (table: LeadingCellTable) => number;
/** Resolve an inline table's horizontal anchor without losing RTL leading-edge semantics. */
export declare const resolveTableInlinePlacement: (table: LeadingEdgeTable, rowJustification?: TableBlock["justification"]) => TableInlinePlacement;
type InlineAvailableWidthTable = LeadingEdgeTable & Pick<TableBlock, "floating">;
/**
 * Horizontal width remaining between an inline table's leading border and the
 * trailing edge of its containing frame. Positive leading indents narrow the
 * budget; negative offsets and floating, centered, or trailing-aligned tables
 * keep the full frame width.
 */
export declare const resolveTableInlineAvailableWidth: (table: InlineAvailableWidthTable, frameWidth: number) => number;
type ResolveTableInlineOffsetOptions = {
    table: LeadingEdgeTable;
    rowJustification?: TableBlock["justification"];
    frameWidth: number;
    tableWidth: number;
};
/** Resolve a table's physical inline offset within its current content frame. */
export declare const resolveTableInlineOffset: ({ table, rowJustification, frameWidth, tableWidth, }: ResolveTableInlineOffsetOptions) => number;
export {};
