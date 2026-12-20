import type { DocxCompatibility } from "../docx/compatibility.js";
import type { Document } from "../types/document.js";
import type { ReadonlyDocument } from "../types/documentModel.js";
import type { DocxInput } from "../utils/docxInput.js";
export type DocumentLoadState = {
    status: "loading";
} | {
    status: "ready";
} | {
    status: "error";
    message: string;
};
/**
 * Minimal structural view of the editor history the loader drives. Declared
 * here so core does not depend on the React `useHistory` return type.
 */
export type DocumentLoaderHistory = {
    /** The current document model, or null before any load. */
    readonly state: ReadonlyDocument | null;
    /** Reset history to a freshly loaded document. */
    reset: (document: Document) => void;
};
export type DocumentLoaderCallbacks = {
    /** Editor history to reset/seed with the loaded document. */
    history: DocumentLoaderHistory;
    /**
     * Receives the identity of the document that just landed in history. Every
     * load allocates a fresh identity, so the adapter can tell an external load
     * (a new file, or the same file re-parsed) from the loaded document being
     * round-tripped back through its own state after an internal edit.
     */
    setLoadedDocumentIdentity: (identity: string) => void;
    /** Called when an unrecoverable parse error occurs. */
    onError: ((error: Error) => void) | undefined;
    /** Called after parsing to report whether editing can preserve fidelity. */
    onCompatibilityChange: ((compatibility: DocxCompatibility) => void) | undefined;
    /** Clears UI state coupled to the previous document at the start of a load. */
    onReset: () => void;
    /** Sets the document loading slice of editor state. */
    setDocumentLoadState: (state: DocumentLoadState) => void;
};
export declare class DocumentLoaderManager {
    private loadGeneration;
    private callbacks;
    private heldNotes;
    constructor(callbacks: DocumentLoaderCallbacks);
    /** Re-bind the host callbacks (the adapter refreshes these every render). */
    setCallbacks(callbacks: DocumentLoaderCallbacks): void;
    /** Reset color/UI state coupled to the previous document. */
    resetForNewDocument(): void;
    /**
     * Load an already-parsed document. Allocates a load generation like
     * `loadBuffer`, so a buffer parse still in flight when this lands is
     * discarded instead of overwriting the newer document. A canonical session
     * opens a model whose paragraphs lack unique ids once
     * `prepareCanonicalDocumentInput` has established them; any other model
     * lands at once.
     */
    loadParsedDocument(doc: Document): void;
    private loadCanonicalDocument;
    /**
     * The notes the loaded document held without a reference: its content,
     * which a save keeps (see `withoutUnreferencedNotes`).
     */
    heldUnreferencedNotes(): ReadonlySet<string>;
    private commitParsedDocument;
    /**
     * Parse and load a raw DOCX buffer. A monotonic generation counter discards
     * the result (and any error) when a newer load started while this one was in
     * flight.
     */
    loadBuffer(buffer: DocxInput, options?: {
        password?: string | undefined;
    }): Promise<void>;
}
