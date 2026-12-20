/**
 * Bilingual document transform: body -> two-column table, one row per block.
 *
 * The left column keeps every source block untouched; the right column holds a
 * copy of the same block whose numbering and numbered paragraph styles are
 * cloned per language, so both columns count independently (1. / 1. instead of
 * 1. / 2.) and stay live in Word. Right-column paragraphs receive fresh
 * `paraId`s so callers can address each row later (for example to replace the
 * placeholder copy with a translation by block id). Horizontal paragraph
 * geometry is projected into the half-width cells: full-page indents and tab
 * stops otherwise place signature fields outside their column and let prose
 * overlap the translation.
 *
 * Section breaks cannot live inside a table cell, so the body is split at
 * paragraphs carrying `sectionProperties`: each section becomes its own table
 * and the break paragraph stays between the tables. Source tables (parties,
 * signature blocks) can either span both columns for inline translation or be
 * followed by a full-width target copy, depending on `tableLayout`.
 * Structural-only paragraphs are also kept once between tables; they have no
 * independently editable text for a translation row to address.
 */
import { type TaggedErrorClass } from "better-result";
import type { Document } from "../../types/document.js";
export type BilingualRowKind = "paragraph" | "heading" | "listItem";
/** One translatable unit: a source paragraph and its right-column copy. */
export type BilingualParagraphRef = {
    /** `paraId` of the untouched source paragraph (left column). */
    sourceParaId: string | undefined;
    /** `paraId` minted for the right-column copy; stable across re-runs. */
    targetParaId: string;
    /** Plain text of the source paragraph. */
    sourceText: string;
};
export type BilingualRow = ({
    kind: BilingualRowKind;
    /** Equals `targetParaId`; the handle callers use to address the row. */
    rowId: string;
} & BilingualParagraphRef) | {
    kind: "table";
    layout: "inline";
    rowId: string;
    /**
     * Every paragraph inside the table, in document order. The table is not
     * copied, so these are the paragraphs to translate in place.
     */
    paragraphs: BilingualTableParagraphRef[];
} | {
    kind: "table";
    layout: "stacked";
    /** Equals the first target paragraph id. */
    rowId: string;
    /** Source/target paragraph pairs in table document order. */
    paragraphs: BilingualParagraphRef[];
};
export type BilingualTableParagraphRef = {
    paraId: string | undefined;
    sourceText: string;
};
export type BilingualBorders = "none" | "grid";
export declare const BILINGUAL_TABLE_LAYOUTS: readonly ["inline", "stacked"];
export type BilingualTableLayout = (typeof BILINGUAL_TABLE_LAYOUTS)[number];
export type CreateBilingualDocumentOptions = {
    /**
     * Suffix for cloned style ids and names (for example `"en"` turns
     * `Heading1` into `Heading1-en`). Must be a non-empty token of letters,
     * digits, or `-`.
     */
    targetStyleSuffix: string;
    /** Table borders; legal practice is usually `"none"`. Default `"none"`. */
    borders?: BilingualBorders;
    /**
     * Layout for source tables. `"inline"` keeps one full-width table whose
     * paragraphs are translated in place. `"stacked"` keeps the source table
     * and adds an independently addressable target copy below it. Default
     * `"inline"`.
     */
    tableLayout?: BilingualTableLayout;
    /**
     * Paragraph handles exposed by Folio's canonical AI-edit snapshot for the
     * source DOCX. Only these paragraphs may become translation rows.
     */
    editableParagraphIds: ReadonlySet<string>;
};
export type CreateBilingualDocumentResult = {
    document: Document;
    rows: BilingualRow[];
    /** Non-fatal fidelity notes (for example an unresolvable numbering style link). */
    warnings: string[];
};
declare const InvalidBilingualDocumentOptionsErrorBase: TaggedErrorClass<"InvalidBilingualDocumentOptionsError">;
export declare class InvalidBilingualDocumentOptionsError extends InvalidBilingualDocumentOptionsErrorBase<{
    message: string;
    option: "tableLayout" | "targetStyleSuffix";
}> {
}
export declare function createBilingualDocument(source: Document, options: CreateBilingualDocumentOptions): CreateBilingualDocumentResult;
/**
 * Re-derive the row manifest from a document produced by
 * {@link createBilingualDocument}. A dedicated table-style discriminator keeps
 * ordinary two-column source tables from being mistaken for bilingual output;
 * the expected row structure is validated as a second check. Rows are returned
 * in document order.
 */
export declare function readBilingualDocument(document: Document, editableParagraphIds: ReadonlySet<string>): BilingualRow[];
export {};
