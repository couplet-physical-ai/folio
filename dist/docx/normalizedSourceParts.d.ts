import type { Document } from "../types/document.js";
import type { ReadonlyDocument } from "../types/documentModel.js";
type KeepNormalizedSourcePartsOptions = {
    /** The package as the host supplied it. */
    source: ArrayBuffer;
    /** The document read from its normalized copy. */
    document: Document;
    /**
     * Original bytes of only the parts rewritten during normalization, when the
     * package uses the standard main document path. Avoids re-reading both ZIPs
     * and hashing XML parts on open.
     */
    originalParts?: ReadonlyMap<string, Uint8Array<ArrayBuffer>>;
};
/**
 * Remember, for `document`'s saves, every XML part its package reads
 * differently from `source`.
 */
export declare const keepNormalizedSourceParts: ({ source, document, originalParts, }: KeepNormalizedSourcePartsOptions) => Promise<void>;
/** Carry the kept parts and their physical revision ids to a document copy. */
export declare const copyNormalizedSourceParts: (target: Document, source: ReadonlyDocument) => void;
/**
 * `saved` with the package's own bytes for every kept part `document`'s
 * session left as it read it.
 */
export declare const withNormalizedSourceParts: (saved: ArrayBuffer, document: ReadonlyDocument) => Promise<ArrayBuffer>;
export {};
