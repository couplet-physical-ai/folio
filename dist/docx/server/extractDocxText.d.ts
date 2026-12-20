import { type DocxArchiveOptions } from "./boundedArchive.js";
/** Document part containing an extracted paragraph. */
export type DocxParagraphSource = "header" | "body" | "footer";
/**
 * Role of an emitted markdown table row.
 *
 * - `cells` — a `w:tr` rendered as a pipe row, including the first row when the
 *   table declares it as its header.
 * - `syntheticHeader` — the empty header row emitted for a table that declares
 *   no header row; GFM has no headerless table.
 * - `delimiter` — the `| --- |` line GFM requires under the header.
 */
export type DocxTableRowKind = "cells" | "syntheticHeader" | "delimiter";
/** Source paragraph inside a structured table cell. */
export type ExtractedDocxTableCellParagraph = {
    text: string;
    style?: string;
    bold?: boolean;
    fontSize?: number;
    alignment?: "left" | "center" | "right" | "both";
};
/** Source paragraphs contained by one physical table cell. */
export type ExtractedDocxTableCell = {
    /** Source `w:p` records in document order; empty padding cells have no entries. */
    paragraphs: readonly ExtractedDocxTableCellParagraph[];
};
/** Table membership of a paragraph whose `text` is a markdown table row. */
export type DocxTableRowPosition = {
    /** 0-based index of the source `w:tbl`, in extraction order across all parts. */
    table: number;
    kind: "cells";
    /** Source cells aligned to the rendered GFM columns. */
    cells: readonly ExtractedDocxTableCell[];
} | {
    /** 0-based index of the source `w:tbl`, in extraction order across all parts. */
    table: number;
    kind: "syntheticHeader" | "delimiter";
};
/** Paragraph text and lightweight formatting metadata from a DOCX archive. */
export type ExtractedDocxParagraph = {
    index: number;
    text: string;
    source: DocxParagraphSource;
    style?: string;
    bold?: boolean;
    fontSize?: number;
    alignment?: "left" | "center" | "right" | "both";
    /**
     * Present only when `text` is a markdown table row rendered from a `w:tbl`,
     * absent for ordinary prose paragraphs. Consumers that join `text` across
     * paragraphs need no change; consumers that want to regroup a table's rows,
     * or drop the rows GFM forced into existence, can key off this.
     */
    tableRow?: DocxTableRowPosition;
};
/** Accepted-revision paragraph text extracted in deterministic part order. */
export type ExtractedDocxText = {
    paragraphs: ExtractedDocxParagraph[];
    charCount: number;
    view: "accepted";
};
/** Options for {@link extractDocxText}. */
export type ExtractDocxTextOptions = {
    /** Archive limits, applied before and while each part is inflated. */
    readonly archive?: DocxArchiveOptions;
};
/** Extract paragraph text and formatting metadata from a DOCX archive. */
export declare const extractDocxText: (bytes: ArrayBuffer | Uint8Array, options?: ExtractDocxTextOptions) => Promise<ExtractedDocxText>;
