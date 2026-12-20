/**
 * Document Conversion Utilities
 *
 * Bidirectional conversion between Document (DOCX) and ProseMirror document.
 */
export { toProseDoc, createEmptyDoc, headerFooterToProseDoc, } from "./toProseDoc.js";
export type { ToProseDocOptions } from "./toProseDoc.js";
export { fromProseDoc, proseDocToBlocks } from "./fromProseDoc.js";
export type { FromProseDocOptions, ProjectionReuse } from "./fromProseDoc.js";
export { assertValidProseMirrorDocument, formatProseMirrorDocumentIssues, validateProseMirrorDocument, } from "../validation.js";
export type { ProseMirrorDocumentValidationIssue, ValidateProseMirrorDocumentResult, } from "../validation.js";
