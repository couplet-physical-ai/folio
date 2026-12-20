// src/managers/DocumentLoaderManager.ts
import {
  CANONICAL_DOCX_PARSE_OPTIONS,
  holdsUniqueSeedIds,
  openOwnedCanonicalDocx,
  prepareCanonicalDocumentInput
} from "../docx/canonicalSessionInput.js";
import { inspectDocxCompatibility } from "../docx/compatibility.js";
import { recordDocumentLoadPhase } from "../layout-engine/layoutInstrumentation.js";
import { heldUnreferencedNotes } from "../prosemirror/noteReferenceReview.js";
import { resetAuthorColors } from "../utils/authorColors.js";
import { loadFontsWithMapping } from "../utils/fontLoader.js";

class DocumentLoaderManager {
  loadGeneration = 0;
  callbacks;
  heldNotes = new Set;
  constructor(callbacks) {
    this.callbacks = callbacks;
  }
  setCallbacks(callbacks) {
    this.callbacks = callbacks;
  }
  resetForNewDocument() {
    resetAuthorColors();
    this.callbacks.onReset();
  }
  loadParsedDocument(doc) {
    const generation = ++this.loadGeneration;
    if (holdsUniqueSeedIds(doc)) {
      this.commitParsedDocument(doc, generation);
      return;
    }
    this.loadCanonicalDocument(doc, generation);
  }
  async loadCanonicalDocument(doc, generation) {
    const { history, onError, setDocumentLoadState } = this.callbacks;
    if (history.state === null)
      setDocumentLoadState({ status: "loading" });
    const prepared = await prepareCanonicalDocumentInput(doc);
    if (this.loadGeneration !== generation)
      return;
    if (prepared.isErr()) {
      setDocumentLoadState({
        status: "error",
        message: prepared.error.message
      });
      onError?.(prepared.error);
      return;
    }
    this.commitParsedDocument(prepared.value, generation);
  }
  heldUnreferencedNotes() {
    return this.heldNotes;
  }
  commitParsedDocument(doc, generation) {
    const {
      history,
      onCompatibilityChange,
      setDocumentLoadState,
      setLoadedDocumentIdentity
    } = this.callbacks;
    this.resetForNewDocument();
    this.heldNotes = heldUnreferencedNotes(doc);
    history.reset(doc);
    setLoadedDocumentIdentity(String(generation));
    onCompatibilityChange?.(inspectDocxCompatibility(doc));
    setDocumentLoadState({ status: "ready" });
    if (doc.requiredFonts && doc.requiredFonts.length > 0) {
      loadFontsWithMapping(doc.requiredFonts).catch(() => {
        return;
      });
    }
  }
  async loadBuffer(buffer, options = {}) {
    const { history, onError, setDocumentLoadState } = this.callbacks;
    const generation = ++this.loadGeneration;
    const hasLoadedDocument = history.state !== null;
    if (!hasLoadedDocument) {
      setDocumentLoadState({ status: "loading" });
    }
    try {
      const parseStartedAt = performance.now();
      let doc;
      try {
        const parseOptions = {
          ...CANONICAL_DOCX_PARSE_OPTIONS,
          password: options.password
        };
        const opened = await openOwnedCanonicalDocx(buffer, parseOptions);
        if (opened.isErr())
          throw opened.error;
        doc = opened.value.document;
      } finally {
        recordDocumentLoadPhase("docx-parse", performance.now() - parseStartedAt);
      }
      if (this.loadGeneration !== generation) {
        return;
      }
      this.commitParsedDocument(doc, generation);
    } catch (error) {
      if (this.loadGeneration !== generation) {
        return;
      }
      const message = error instanceof Error ? error.message : "Failed to parse document";
      setDocumentLoadState({ status: "error", message });
      onError?.(error instanceof Error ? error : new Error(message));
    }
  }
}
export {
  DocumentLoaderManager
};
