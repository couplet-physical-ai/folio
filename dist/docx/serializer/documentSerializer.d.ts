import type { Document, DocumentBody } from "../../types/document.js";
import type { SaveDiagnosticOptions } from "../saveDiagnostics.js";
import type { SerializedPart } from "../selectiveXmlPatch.js";
import { type ReplayFragmentValidation } from "../storyBlockReplay.js";
import { type StructuralPatchResult } from "../structuralXmlPatch.js";
/**
 * Serialize a DocumentBody to document.xml body content
 *
 * @param body - The document body to serialize
 * @returns XML string for the body element (without body tags)
 */
export declare function serializeDocumentBody(body: DocumentBody): string;
/**
 * Serialize a complete Document to valid document.xml
 *
 * @param doc - The document to serialize
 * @param sourceBindings - Root `xmlns:*` of the part being replaced, so a
 *   prefix only the source document bound keeps its URI
 * @returns Complete XML string for document.xml
 */
export type DocumentBodyAuthorityOptions = {
    /** Canonical saves preserve trusted source blocks; default saves serialize the model. */
    bodyAuthority?: "canonical" | "model" | undefined;
};
type DocumentSourceOptions = SaveDiagnosticOptions & DocumentBodyAuthorityOptions & {
    xml?: string | undefined;
    fragmentValidation?: ReplayFragmentValidation | undefined;
    structuralReplay?: "empty-source" | undefined;
};
type SerializedDocumentPart = SerializedPart & {
    structuralPatch?: Extract<StructuralPatchResult, {
        type: "patched";
    }>;
};
export declare function serializeDocument(doc: Document, sourceBindings?: ReadonlyMap<string, string>, source?: DocumentSourceOptions): string;
/**
 * {@link serializeDocument}, with the body replay that wrote the part when a
 * canonical save replayed it onto its source: a selective save then routes
 * its changed paragraphs from what the replay replaced.
 */
export declare function serializeDocumentPart(doc: Document, sourceBindings?: ReadonlyMap<string, string>, source?: DocumentSourceOptions): SerializedDocumentPart;
/**
 * Serialize just the document body (useful for partial updates)
 *
 * @param body - The document body to serialize
 * @returns XML string for the w:body element
 */
export declare function serializeDocumentBodyElement(body: DocumentBody): string;
/**
 * Check if document has any content
 */
export declare function hasDocumentContent(doc: Document): boolean;
/**
 * Check if document has sections
 */
export declare function hasDocumentSections(doc: Document): boolean;
/**
 * Check if document has section properties
 */
export declare function hasSectionProperties(doc: Document): boolean;
/**
 * Get document content count (paragraphs + tables)
 */
export declare function getDocumentContentCount(doc: Document): number;
/**
 * Get paragraph count in document
 */
export declare function getDocumentParagraphCount(doc: Document): number;
/**
 * Get table count in document
 */
export declare function getDocumentTableCount(doc: Document): number;
/**
 * Create an empty document
 */
export declare function createEmptyDocument(): Document;
/**
 * Create a simple document with text content
 */
export declare function createSimpleDocument(paragraphs: {
    text: string;
    styleId?: string;
}[]): Document;
export {};
