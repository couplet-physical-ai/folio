import { type TaggedErrorClass } from "better-result";
declare const DocxParseErrorBase: TaggedErrorClass<"DocxParseError">;
import type { Document, MediaFile } from "../types/document.js";
import type { DocxInput } from "../utils/docxInput.js";
import { type DocumentSourceBody } from "./headerFooterVerbatim.js";
import { type PreviewBudgetOverrides } from "./previewBudget.js";
import type { DocxUnzipOptions } from "./unzip.js";
/**
 * Progress callback for tracking parsing stages
 */
export type ProgressCallback = (stage: string, percent: number) => void;
/**
 * Host hook for converting media the browser cannot render natively
 * (EMF/WMF/TIFF) into a displayable `data:` or `blob:` URL. Receives the
 * parsed {@link MediaFile} (original bytes on `.data`); return the replacement
 * URL, or `null`/`undefined` to keep the built-in handling. Built-in handling
 * extracts embedded PNG/JPEG previews and renders a bounded filled-path EMF
 * subset; this hook covers remaining formats and unsupported vector records.
 */
export type MediaResolver = (file: MediaFile) => Promise<string | null | undefined>;
/**
 * Parsing options
 */
export type ParseOptions = {
    /** Progress callback for tracking parsing stages */
    onProgress?: ProgressCallback;
    /** Whether to preload fonts (default: true) */
    preloadFonts?: boolean;
    /** Whether to parse headers/footers (default: true) */
    parseHeadersFooters?: boolean;
    /** Whether to parse footnotes/endnotes (default: true) */
    parseNotes?: boolean;
    /** Whether to detect template variables (default: true) */
    detectVariables?: boolean;
    /** Password for Agile-encrypted .docx files (Office 2010+). */
    password?: string | undefined;
    /** Security limits for DOCX ZIP extraction */
    unzipLimits?: DocxUnzipOptions;
    /** Optional async hook to override display URLs for non-browser media. */
    mediaResolver?: MediaResolver;
};
/**
 * Parse a DOCX file into a complete Document model
 *
 * @param input - DOCX file as ArrayBuffer, Uint8Array, Blob, or File
 * @param options - Parsing options
 * @returns Promise resolving to Document
 * @throws {Error} if parsing fails
 */
export declare function parseDocx(input: DocxInput, options?: ParseOptions): Promise<Document>;
/**
 * {@link parseDocx}, charging the package's previews against `previewBudget`
 * in place of the default per-kind allowances.
 */
export declare function parseDocxWithPreviewBudget(input: DocxInput, options: ParseOptions, previewBudget: PreviewBudgetOverrides, 
/**
 * How the save keeps the parsed body to compare against: a copy, as any
 * caller that may write the document in place needs, or the body itself,
 * for a caller that never writes it (see {@link DocumentSourceBody}).
 */
sourceBody?: DocumentSourceBody): Promise<Document>;
/** DOCX parsing failure: malformed package, unsupported feature, or
 *  upstream parser exception. Wraps the original cause for diagnostics. */
export declare class DocxParseError extends DocxParseErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
/**
 * Quick parse - parse a DOCX without font loading
 * Useful for quick content extraction or when fonts aren't needed
 */
export declare function quickParseDocx(buffer: ArrayBuffer): Promise<Document>;
/**
 * Full parse - parse everything including fonts
 */
export declare function fullParseDocx(buffer: ArrayBuffer, onProgress?: ProgressCallback): Promise<Document>;
/**
 * Get template variables from a DOCX without full parsing
 * Faster than full parse when you only need variables
 */
export declare function getDocxVariables(buffer: ArrayBuffer): Promise<string[]>;
/**
 * Get document summary without full parsing
 */
export declare function getDocxSummary(buffer: ArrayBuffer): Promise<{
    hasDocument: boolean;
    hasStyles: boolean;
    hasTheme: boolean;
    hasNumbering: boolean;
    headerCount: number;
    footerCount: number;
    mediaCount: number;
    variableCount: number;
}>;
export {};
