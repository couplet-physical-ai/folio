import type { Document, Style } from "../types/document.js";
import type { DocxInput } from "../utils/docxInput.js";
import { type DocumentStyleSet } from "./types.js";
export type ExtractDocumentStyleSetOptions = {
    name: string;
    /** Style IDs selected by the user. Omit to extract every style. */
    styleIds?: readonly string[];
    /** Defaults to the source document's default paragraph style. */
    initialParagraphStyleId?: string;
};
export type DocumentStyleCatalogEntry = {
    styleId: string;
    name: string;
    type: Style["type"];
    role: "default" | "quick" | "available" | "supporting";
    dependencies: string[];
    numberingId?: number;
};
export type DocumentStyleCatalog = {
    defaultParagraphStyleId?: string;
    styles: DocumentStyleCatalogEntry[];
};
export declare const inspectDocumentStyles: (document: Document) => DocumentStyleCatalog;
export declare const inspectDocumentStylesFromDocx: (input: DocxInput) => Promise<DocumentStyleCatalog>;
/**
 * Extract a sanitized style set from a parsed document.
 *
 * Selected styles expand to a dependency closure over basedOn, next, and link
 * references. Only numbering definitions referenced by the resulting styles
 * are retained. No source content or package relationship can enter the result.
 */
export declare const extractDocumentStyleSet: (document: Document, options: ExtractDocumentStyleSetOptions) => DocumentStyleSet;
export declare const extractDocumentStyleSetFromDocx: (input: DocxInput, options: ExtractDocumentStyleSetOptions) => Promise<DocumentStyleSet>;
