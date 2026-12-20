import type { EditorState } from "prosemirror-state";
import type { TextPosition } from "@stll/docx-core/ops";
import type { Layout } from "../layout-engine/types.js";
import type { FolioAutocompleteApi } from "../types/autocomplete.js";
import type { Document } from "../types/document.js";
import type { FolioGetDocxOptions } from "../types/docxSerialization.js";
import type { DocxInput } from "../utils/docxInput.js";
import type { FolioEditorEmitter } from "./folioEditorEvents.js";
import { type HiddenEditorApi } from "./hiddenEditorApi.js";
import type { LayoutRunOptions } from "./layoutRunOptions.js";
export type FolioEditorDeps = {
    getEditorApi: () => HiddenEditorApi | null;
    getLayout: () => Layout | null;
    runLayout: (state: EditorState, options: LayoutRunOptions) => void;
    /** Required only when the document I/O methods are used. */
    getDocumentIO?: () => FolioEditorDocumentIO;
    emitter: FolioEditorEmitter;
};
export { FOLIO_DOCX_SERIALIZATION_MODE } from "../types/docxSerialization.js";
/** The public text position: story, paragraph id and offset. */
export { OP_STORIES, type OpStory, type TextPosition, } from "@stll/docx-core/ops";
export type { FolioDocxSerializationMode, FolioDocxSerializationPath, FolioGetDocxOptions, FolioSaveOptions, } from "../types/docxSerialization.js";
/**
 * Document lifecycle operations supplied by a host integration.
 *
 * The controller owns the stable contract while each adapter supplies its
 * current persistence implementation. This lets document I/O migrate without
 * coupling core to React, Vue, or host callbacks.
 */
export type FolioEditorDocumentIO = {
    getDocx: (options?: FolioGetDocxOptions) => Promise<ArrayBuffer | null>;
    loadDocument: (document: Document) => void;
    loadDocx: (input: DocxInput) => Promise<void>;
};
export type FolioEditor = Omit<HiddenEditorApi, "autocomplete"> & {
    autocomplete: FolioAutocompleteApi;
    getDocx: FolioEditorDocumentIO["getDocx"];
    loadDocument: FolioEditorDocumentIO["loadDocument"];
    loadDocx: FolioEditorDocumentIO["loadDocx"];
    getLayout: () => Layout | null;
    /**
     * The 1-based rendered page that shows a text position, in the current
     * layout; null before layout or when the position names no paragraph.
     */
    getPositionPage: (position: TextPosition) => number | null;
    /** Re-run layout for the current editor state (no-op if there is no view). */
    relayout: () => void;
    on: FolioEditorEmitter["on"];
};
export declare const createFolioEditor: (deps: FolioEditorDeps) => FolioEditor;
