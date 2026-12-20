import { type TaggedErrorClass } from "better-result";
import { ZipArchive } from "@stll/docx-core/zip";
/**
 * DOCX Repacker - Repack modified document into valid DOCX
 *
 * Takes a Document with modified content and creates a new DOCX file
 * by updating document.xml while preserving all other files from
 * the original ZIP archive.
 *
 * This ensures round-trip fidelity:
 * - styles.xml, theme1.xml, fontTable.xml remain untouched
 * - Media files preserved
 * - Relationships preserved
 * - Only document.xml is updated with new content
 *
 * OOXML Package Structure:
 * - [Content_Types].xml - Content type declarations
 * - _rels/.rels - Package relationships
 * - word/document.xml - Main document (modified)
 * - word/styles.xml - Styles (preserved)
 * - word/theme/theme1.xml - Theme (preserved)
 * - word/numbering.xml - Numbering (preserved)
 * - word/fontTable.xml - Font table (preserved)
 * - word/settings.xml - Settings (preserved)
 * - word/header*.xml - Headers (preserved)
 * - word/footer*.xml - Footers (preserved)
 * - word/footnotes.xml - Footnotes (preserved)
 * - word/endnotes.xml - Endnotes (preserved)
 * - word/media/* - Media files (preserved)
 * - word/_rels/document.xml.rels - Document relationships (preserved)
 * - docProps/* - Document properties (preserved)
 */
import type { BlockContent, Hyperlink } from "../types/content.js";
import type { Document, StyleDefinitions } from "../types/document.js";
import type { SaveDiagnosticOptions } from "./saveDiagnostics.js";
import { type NotePartPatch } from "./selectiveXmlPatch.js";
import { type DocumentBodyAuthorityOptions } from "./serializer/documentSerializer.js";
import type { RawDocxContent } from "./unzip.js";
declare const DocxPackageFidelityErrorBase: TaggedErrorClass<"DocxPackageFidelityError">;
export declare class DocxPackageFidelityError extends DocxPackageFidelityErrorBase<{
    message: string;
}> {
    constructor(message: string);
}
/**
 * Raised when a save would write a section the editor never authored.
 *
 * Two paragraphs holding the *same* `SectionProperties` object are one
 * section's two halves, not two sections: ProseMirror copies a node's attrs
 * when a command splits it, and the object is passed through by reference and
 * never cloned, so identity is what tells a copy from a second authored break.
 * The paragraph is named because the count alone does not say which of them the
 * save invented.
 */
export declare class DocxDuplicateSectionCarrierError extends DocxPackageFidelityError {
    /** The `w:paraId` of the duplicate carrier, when the package gave it one. */
    readonly paraId: string | null;
    /** Its position among the paragraph-level carriers, in document order. */
    readonly carrierIndex: number;
    /** The position of the carrier it duplicates. */
    readonly duplicatesCarrierIndex: number;
    constructor(options: {
        paraId: string | null;
        carrierIndex: number;
        duplicatesCarrierIndex: number;
    });
}
/**
 * Every serialized section has exactly one model record, and vice versa.
 *
 * A split paragraph's duplicated `w:sectPr` is a section nobody added,
 * repeating the real one's `w:rsidSect` and claiming its revision history too.
 * Two carriers over one record are therefore invalid regardless of whether a
 * separate deletion makes the total section count rise, fall, or stay equal.
 *
 * The count is a separate invariant: `serializeSectionProperties` fails closed
 * to `""` for a record holding settings it cannot write, so carrier uniqueness
 * alone does not prove the package states the sections the model holds.
 */
export declare const assertSectionCarriersMatchModel: ({ doc, serializedSectionCount, }: {
    doc: Document;
    serializedSectionCount: number;
}) => void;
/**
 * A relationships part to add to. A package need not have one for a part that
 * has no relationships yet, so a missing part reads as an empty one: adding to
 * it must create it, never skip the relationship it was asked for.
 */
export declare function readRelsOrStub(zip: ZipArchive, relsPath: string): Promise<string>;
declare const CanonicalImageRelationshipRefusalErrorBase: TaggedErrorClass<"CanonicalImageRelationshipRefusalError">;
/**
 * A picture the save cannot publish: the model and the package disagree on its
 * relationship (`conflict` in the main document part, `unresolved`), its
 * bytes are missing, or its target is unsafe.
 */
export declare class CanonicalImageRelationshipRefusalError extends CanonicalImageRelationshipRefusalErrorBase<{
    message: string;
    part: string;
    relationshipId: string;
    reason: "conflict" | "unresolved" | "missingMedia" | "unsafeTarget";
}> {
}
type PublishCanonicalImageResourcesOptions = {
    /**
     * The save's own copy of the document: a copied picture whose id another
     * binding in its header, footer or note part already holds is published
     * under a fresh id in that part, written onto this copy's picture.
     */
    document: Document;
    zip: ZipArchive;
    compressionLevel: number;
    /**
     * Whether the caller may rebind such a picture. A caller that cannot passes
     * false and receives the parts that need it, to save another way.
     */
    rebind: boolean;
};
/** Publish allocated pictures into each owning story without rebinding canonical ids. */
export declare const publishCanonicalImageResources: ({ document, zip, compressionLevel, rebind, }: PublishCanonicalImageResourcesOptions) => Promise<readonly string[]>;
/** Newly authored text links; the census shares the complete owning-part traversal. */
export declare function collectHyperlinksWithoutRId(blocks: BlockContent[]): Hyperlink[];
/** The selective save boundary must use the same resource census as full repack. */
export declare const hasUnmaterializedInlineResources: (blocks: BlockContent[]) => boolean;
/** Compare against the already loaded source ZIP, without mutating model or package. */
export declare const hasUnmaterializedHyperlinkBindings: (document: Document, zip: ZipArchive) => Promise<boolean>;
/**
 * Options for repacking DOCX
 */
export type RepackOptions = SaveDiagnosticOptions & DocumentBodyAuthorityOptions & {
    /** Compression level (0-9, default: 6) */
    compressionLevel?: number;
    /** Whether to update modification date in docProps/core.xml */
    updateModifiedDate?: boolean;
    /** Custom modifier name for lastModifiedBy */
    modifiedBy?: string;
    /** Changed note paragraphs that must be serialized even without source paraIds. */
    changedNoteParaIds?: ReadonlySet<string>;
};
/**
 * Read an optional `docProps/*` XML entry only when it is both readable from
 * the archive and syntactically valid XML. Malformed, DTD-bearing, or corrupt
 * entries return `undefined` so their original stored bytes pass through
 * unchanged on save.
 */
export declare const readOptionalDocPropsXml: (zip: ZipArchive, path: string) => Promise<string | undefined>;
export declare function repackDocx(doc: Document, options?: RepackOptions): Promise<ArrayBuffer>;
/**
 * Repack a Document using raw content for more control
 *
 * @param doc - Document with modified content
 * @param rawContent - Original raw content from unzipDocx
 * @param options - Optional repack options
 * @returns Promise resolving to DOCX as ArrayBuffer
 */
export declare function repackDocxFromRaw(doc: Document, rawContent: RawDocxContent, options?: RepackOptions): Promise<ArrayBuffer>;
export declare const COMMENTS_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml";
export declare const COMMENTS_EXTENDED_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml";
export declare const COMMENTS_EXTENDED_PART = "word/commentsExtended.xml";
export declare const COMMENTS_EXTENDED_PART_LOWER = "word/commentsextended.xml";
/** How a document part reaches each comment part. */
declare const COMMENT_PART_PACKAGING: {
    readonly comments: {
        readonly contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml";
        readonly relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments";
    };
    readonly commentsExtended: {
        readonly contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml";
        readonly relationshipType: "http://schemas.microsoft.com/office/2011/relationships/commentsExtended";
    };
};
export type CommentPart = {
    kind: keyof typeof COMMENT_PART_PACKAGING;
    /** The part, as the archive names it. */
    path: string;
};
export declare const COMMENTS_RELS_PART = "word/_rels/document.xml.rels";
export declare const withCommentPartContentType: (contentTypesXml: string, { kind, path }: CommentPart) => string;
/** Throws when the document's relationships part is none: the comments it needs would be unreachable. */
export declare const withCommentPartRelationship: (relsXml: string, part: CommentPart) => string;
/**
 * Update only document.xml in a DOCX buffer (minimal changes)
 *
 * @param originalBuffer - Original DOCX as ArrayBuffer
 * @param newDocumentXml - New document.xml content
 * @param options - Optional repack options
 * @returns Promise resolving to DOCX as ArrayBuffer
 */
export declare function updateDocumentXml(originalBuffer: ArrayBuffer, newDocumentXml: string, options?: RepackOptions): Promise<ArrayBuffer>;
/**
 * Update a specific XML file in a DOCX buffer
 *
 * @param originalBuffer - Original DOCX as ArrayBuffer
 * @param path - Path within the ZIP (e.g., "word/styles.xml")
 * @param content - New XML content
 * @param options - Optional repack options
 * @returns Promise resolving to DOCX as ArrayBuffer
 */
export declare function updateXmlFile(originalBuffer: ArrayBuffer, path: string, content: string, options?: RepackOptions): Promise<ArrayBuffer>;
/**
 * Update multiple files in a DOCX buffer
 *
 * @param originalBuffer - Original DOCX as ArrayBuffer
 * @param updates - Map of path -> content for files to update
 * @param options - Optional repack options
 * @returns Promise resolving to DOCX as ArrayBuffer
 */
export declare function updateMultipleFiles(originalBuffer: ArrayBuffer, updates: Map<string, string | ArrayBuffer>, options?: RepackOptions): Promise<ArrayBuffer>;
/**
 * Apply file updates to an already-loaded ZipArchive instance and generate the output.
 * Use this when the zip is already loaded to avoid a redundant decompression pass.
 *
 * This is the selective save's exit, so it owes the package the same passes
 * {@link generateDocxZip} runs: a save that rewrites only the changed
 * paragraphs still has to see the parts it left alone, both to know which
 * revision ids are free and because an out-of-range paragraph id, or a
 * malformed application version, can sit in a part it never touched.
 */
export declare function applyUpdatesToZip(zip: ZipArchive, updates: Map<string, string | ArrayBuffer>, options?: RepackOptions): Promise<ArrayBuffer>;
/**
 * Add a new relationship to document.xml.rels
 *
 * @param originalBuffer - Original DOCX as ArrayBuffer
 * @param relationship - New relationship to add
 * @returns Promise resolving to { buffer: ArrayBuffer, rId: string }
 */
export declare function addRelationship(originalBuffer: ArrayBuffer, relationship: {
    type: string;
    target: string;
    targetMode?: "External" | "Internal";
}): Promise<{
    buffer: ArrayBuffer;
    rId: string;
}>;
/**
 * Add a media file to the DOCX
 *
 * @param originalBuffer - Original DOCX as ArrayBuffer
 * @param filename - Filename for the media (e.g., "image1.png")
 * @param data - Binary data for the media file
 * @param mimeType - MIME type (e.g., "image/png")
 * @returns Promise resolving to { buffer: ArrayBuffer, rId: string, path: string }
 */
export declare function addMedia(originalBuffer: ArrayBuffer, filename: string, data: ArrayBuffer, mimeType: string): Promise<{
    buffer: ArrayBuffer;
    rId: string;
    path: string;
}>;
/**
 * A header/footer is "unmaterialized" when it lives in the package map but its
 * rId has no resolvable relationship in `document.xml.rels` — i.e. it was
 * created in memory (header editor, watermark coverage) and still lacks a part,
 * relationship, and `[Content_Types]` entry. The selective fast-path can't
 * register those, so it must bail to a full repack when this returns true.
 */
export declare function hasUnmaterializedHeaderFooter(doc: Document): boolean;
/**
 * A picture watermark is "model-driven" when its raw VML was cleared (so the
 * serializer synthesizes `<v:imagedata r:id>` from `imageRId`). Its image
 * relationship may need rebinding into the header's own rels — work only the
 * full-repack path does — so the selective fast-path bails whenever any such
 * watermark is present, regardless of header count (a single header's rId could
 * have been set without yet resolving in that header's rels).
 */
export declare function hasModelDrivenPictureWatermark(doc: Document): boolean;
/**
 * Re-serialize every header/footer the model still owns, keyed by part path.
 *
 * `sourceZip` supplies each part as it stands before the save so the rebuilt
 * root can keep any prefix binding only the source document declared.
 */
type CollectHeaderFooterUpdatesOptions = SaveDiagnosticOptions & {
    sourceZip: ZipArchive;
};
export declare function collectHeaderFooterUpdates(doc: Document, { sourceZip, onDiagnostic }: CollectHeaderFooterUpdatesOptions): Promise<Map<string, string>>;
type PatchNotePartXmlOptions = {
    doc: Document;
    elementName: "footnote" | "endnote";
    originalXml: string;
    changedParaIds: ReadonlySet<string>;
};
/**
 * The source note part patched from the model as a repack patches it: changed
 * paragraphs spliced, a note whose shape changed (a table, a row, a cell's
 * properties, a row-level revision) rewritten whole, every other note
 * byte-exact. See {@link buildPatchedNotePartXml}.
 */
export declare const patchNotePartXml: ({ doc, elementName, originalXml, changedParaIds, }: PatchNotePartXmlOptions) => NotePartPatch;
type AddedStylesPlan = {
    type: "unchanged";
} | {
    type: "materialize";
    styles: StyleDefinitions;
} | {
    type: "patch";
    path: string;
    xml: string;
};
/**
 * One style owner for full repack and selective overlays: styles the model
 * defines but the part lacks are appended, and on a canonical save every
 * definition the session changed is written in place.
 */
export declare function planStyles(doc: Document, originalZip: ZipArchive, bodyAuthority: "canonical" | "model" | undefined): Promise<AddedStylesPlan>;
type WithNotePartsFromSourceOptions = {
    document: Document;
    /** The package whose note parts the notes are written against. */
    source: ArrayBuffer;
    /** A saved package, its note parts rewritten. */
    saved: ArrayBuffer;
    /** The note paragraphs whose content differs from the source's. */
    changedNoteParaIds: ReadonlySet<string>;
    compressionLevel?: number;
};
/**
 * `saved` with each note part `source` holds written against the source
 * part: the paragraphs `changedNoteParaIds` names from the model, every other
 * note as the source holds it. A save that patched a later package writes its
 * notes as a save of the source would.
 */
export declare const withNotePartsFromSource: ({ document, source, saved, changedNoteParaIds, compressionLevel, }: WithNotePartsFromSourceOptions) => Promise<ArrayBuffer>;
/** `word/Footnotes.xml` -> `word/_rels/Footnotes.xml.rels` (casing preserved). */
export declare function notePartRelsPath(partPath: string): string;
/** Update existing core-property values without synthesizing absent metadata. */
export declare function updateCoreProperties(corePropsXml: string, { updateModifiedDate, modifiedBy, }: {
    updateModifiedDate?: boolean;
    modifiedBy?: string;
}): string;
/**
 * Validate that a buffer is a valid DOCX file
 *
 * @param buffer - Buffer to validate
 * @returns Promise resolving to validation result
 */
export declare const validateDocx: (buffer: ArrayBuffer) => Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
}>;
/**
 * Check if buffer looks like a DOCX file (quick check)
 *
 * @param buffer - Buffer to check
 * @returns true if buffer starts with ZIP signature
 */
export declare function isDocxBuffer(buffer: ArrayBuffer): boolean;
/**
 * The document properties a package built from scratch states about itself.
 *
 * A property the host does not name is not written at all: the package states
 * an author and an application only when a caller supplies one. Both are
 * ignored for a document that carries a source package, which keeps the
 * properties that package already states.
 */
export type DocumentPropertiesOptions = SaveDiagnosticOptions & DocumentBodyAuthorityOptions & {
    /** `dc:creator` in `docProps/core.xml`. Omitted when absent. */
    creator?: string;
    /** `Application` in `docProps/app.xml`. Omitted, with `AppVersion`, when absent. */
    application?: string;
};
/**
 * Create a new empty DOCX file
 *
 * @param properties - Document properties the package states about itself
 * @returns Promise resolving to minimal DOCX as ArrayBuffer
 */
export declare function createEmptyDocx(properties?: DocumentPropertiesOptions): Promise<ArrayBuffer>;
/**
 * Create a new DOCX from a Document (without requiring original buffer)
 *
 * @param doc - Document to serialize
 * @param properties - Document properties a package built from scratch states
 *   about itself; ignored when `doc` carries a source package
 * @returns Promise resolving to DOCX as ArrayBuffer
 */
export declare function createDocx(doc: Document, properties?: DocumentPropertiesOptions): Promise<ArrayBuffer>;
export {};
