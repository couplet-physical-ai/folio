import type { Document } from "../types/document.js";
import type { SaveDiagnosticOptions } from "./saveDiagnostics.js";
import { type DocumentBodyAuthorityOptions } from "./serializer/documentSerializer.js";
export type SelectiveSaveOptions = SaveDiagnosticOptions & DocumentBodyAuthorityOptions & {
    /** Changed paragraph IDs to selectively patch */
    changedParaIds: Set<string>;
    /** Whether paragraph membership, order, or block structure changed. */
    structuralChange: boolean;
    /** Whether any changes affected paragraphs without paraId */
    hasUntrackedChanges: boolean;
    /**
     * Maximum allowed `originalBuffer.byteLength` for the selective path. Above
     * this size the function returns null and the caller falls back to full
     * repack. Defaults to {@link DEFAULT_SELECTIVE_SAVE_MAX_BYTES}.
     */
    maxBytes?: number;
};
/**
 * Attempt a selective save — patch only changed paragraphs in document.xml.
 * Also updates comments, headers/footers, and core properties so that
 * all document parts stay in sync even when only paragraphs are patched.
 *
 * Returns the saved ArrayBuffer, or null if selective save is not possible
 * (caller should fall back to full repack).
 */
export declare function attemptSelectiveSave(doc: Document, originalBuffer: ArrayBuffer, options: SelectiveSaveOptions): Promise<ArrayBuffer | null>;
