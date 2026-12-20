/**
 * Create Document Utility
 *
 * Provides functions to create new documents programmatically.
 */
import { type DocumentPreset, type DocumentStyleSet } from "../style-sets/types.js";
import type { Document, Style } from "../types/document.js";
/** Heading properties used when an edit needs a missing built-in definition. */
export declare const defaultHeadingStyle: (styleId: string) => Style | undefined;
/**
 * Options for creating an empty document
 */
type CreateEmptyDocumentBaseOptions = {
    /** Page width in twips (default: 12240 = 8.5 inches) */
    pageWidth?: number;
    /** Page height in twips (default: 15840 = 11 inches) */
    pageHeight?: number;
    /** Page orientation (default: 'portrait') */
    orientation?: "portrait" | "landscape";
    /** Top margin in twips (default: 1440 = 1 inch) */
    marginTop?: number;
    /** Bottom margin in twips (default: 1440 = 1 inch) */
    marginBottom?: number;
    /** Left margin in twips (default: 1440 = 1 inch) */
    marginLeft?: number;
    /** Right margin in twips (default: 1440 = 1 inch) */
    marginRight?: number;
    /** Initial text content (default: empty string) */
    initialText?: string;
};
type CreateEmptyDocumentStyleOptions = {
    /** Reusable formatting resources for the new document. */
    styleSet?: DocumentStyleSet;
    preset?: never;
} | {
    /** Style resources plus page-level defaults for the new document. */
    preset: DocumentPreset;
    styleSet?: never;
};
export type CreateEmptyDocumentOptions = CreateEmptyDocumentBaseOptions & CreateEmptyDocumentStyleOptions;
type CreateDocumentWithTextOptions = Omit<CreateEmptyDocumentBaseOptions, "initialText"> & CreateEmptyDocumentStyleOptions;
/**
 * Create an empty document with a single paragraph
 *
 * @param options - Optional configuration for the document
 * @returns A new empty Document object
 *
 * @example
 * ```ts
 * // Create a blank document
 * const doc = createEmptyDocument();
 *
 * // Create with custom margins
 * const doc = createEmptyDocument({
 *   marginTop: 720,  // 0.5 inch
 *   marginBottom: 720,
 * });
 *
 * // Create with initial text
 * const doc = createEmptyDocument({
 *   initialText: 'Hello, World!'
 * });
 * ```
 */
export declare function createEmptyDocument(options?: CreateEmptyDocumentOptions): Document;
/**
 * Create a document with a single paragraph containing the given text
 *
 * @param text - The text content for the document
 * @param options - Optional configuration for the document
 * @returns A new Document object with the specified text
 */
export declare function createDocumentWithText(text: string, options?: CreateDocumentWithTextOptions): Document;
export {};
