import type { ValidateDocumentModelIssue, ValidateDocumentModelResult } from "@stll/docx-core";
import type { Document } from "../types/document.js";
export declare class DocxModelValidationError extends Error {
    readonly issues: ValidateDocumentModelIssue[];
    constructor(context: string, issues: ValidateDocumentModelIssue[]);
}
export declare const validateFolioDocumentModel: (document: Document) => ValidateDocumentModelResult;
export declare const assertValidFolioDocumentModel: (document: Document, context: string) => void;
export declare const formatDocumentModelIssues: (issues: ValidateDocumentModelIssue[]) => string[];
