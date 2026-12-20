import { Result } from "better-result";
import { DocumentOpRefusal } from "@stll/docx-core/ops";
import type { Document, Paragraph, StyleDefinitions } from "../types/document.js";
/** Normalized HTML states effective CSS; foreign style names carry no package ownership. */
export declare const flattenClipboardStyleReferences: (paragraphs: readonly Paragraph[]) => void;
type ImportClipboardStylesOptions = {
    destination: Document;
    source: Document;
    paragraphs: readonly Paragraph[];
    /** Styles pasted tables name, imported with their dependencies. */
    tableStyleIds?: readonly string[];
    /**
     * Bodies of copied notes and comments: a style they name that the source
     * does not define (a built-in reference style, say) is left as it is.
     */
    annotationParagraphs?: readonly Paragraph[];
};
type ImportedClipboardStyles = {
    styles: StyleDefinitions | undefined;
    paragraphs: Paragraph[];
    annotationParagraphs: Paragraph[];
    styleIds: ReadonlyMap<string, string>;
    numberingIds: ReadonlySet<number>;
};
/** Import the transitive style/numbering dependencies of the clipboard, retaining destination defaults. */
export declare const importClipboardStyles: ({ destination, source, paragraphs, tableStyleIds, annotationParagraphs, }: ImportClipboardStylesOptions) => Result<ImportedClipboardStyles, DocumentOpRefusal>;
export {};
