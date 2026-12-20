import type { CreateHeaderFooterOp, FormattingPatch, RemoveHeaderFooterOp, SetSectionPropsOp } from "@stll/docx-core/ops";
import type { BlockContent, Document, HeaderFooterType, SectionProperties } from "../types/document.js";
export { DOCUMENT_OP_TYPES } from "@stll/docx-core/ops";
export type { DocumentOp, OpStory, TextPosition, FormattingPatch, } from "@stll/docx-core/ops";
export declare const canonicalFinalSectionIndex: (document: Document) => number;
export declare const withCanonicalParagraphIds: (content: BlockContent[], document: Document) => BlockContent[];
type CreateCanonicalHeaderFooterOptions = {
    document: Document;
    position: "header" | "footer";
    referenceType: HeaderFooterType;
    sectionIndex?: number;
};
export declare const createCanonicalHeaderFooterOperation: ({ document, position, referenceType, sectionIndex, }: CreateCanonicalHeaderFooterOptions) => CreateHeaderFooterOp;
type RemoveCanonicalHeaderFooterOptions = {
    document: Document;
    position: "header" | "footer";
    rId: string;
};
/** Remove each explicit binding, leaving inherited sections to inherit the remaining parts. */
export declare const removeCanonicalHeaderFooterOperations: ({ document, position, rId, }: RemoveCanonicalHeaderFooterOptions) => RemoveHeaderFooterOp[];
export declare const createCanonicalSectionPropertiesOperation: (document: Document, patch: FormattingPatch<SectionProperties>) => SetSectionPropsOp;
