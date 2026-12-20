import { type DirectEditorProps, EditorView } from "prosemirror-view";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { Document, StyleDefinitions } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import type { NoteStoryKey } from "../types/editor-story.js";
import type { HiddenEditorApi } from "./hiddenEditorApi.js";
export type { NoteStoryKey } from "../types/editor-story.js";
export type NoteStoryKind = NoteStoryKey["kind"];
export type NoteEditorTransaction = NoteStoryKey & {
    docChanged: boolean;
    selectionChanged: boolean;
    view: EditorView;
};
export type NoteEditorManagerDeps = {
    createView?: ((mountNode: HTMLElement, props: DirectEditorProps) => EditorView) | undefined;
    getCanonicalApi?: (() => HiddenEditorApi | null) | undefined;
    /**
     * The canonical session's own document, read without a copy (see
     * `HiddenEditorManager.readCanonicalDocument`); null outside a session.
     */
    readCanonicalDocument: () => ReadonlyDocument | null;
    onSessionRefusal?: ((reason: string, ground: CanonicalRefusalGround, error?: Error) => void) | undefined;
    getHost: () => HTMLElement | null;
    getStyles: () => DeepReadonly<StyleDefinitions> | null | undefined;
    onTransaction?: ((transaction: NoteEditorTransaction) => void) | undefined;
};
export type NoteEditorManager = {
    activate: (story: NoteStoryKey | null) => EditorView | null;
    destroy: () => void;
    getActive: () => NoteStoryKey | null;
    getView: (story: NoteStoryKey) => EditorView | null;
    listStories: () => NoteStoryKey[];
    /**
     * The session's document with every story's edits. It is read-only: a
     * writer copies it first (`cloneDocumentWithParagraphPropertySources`).
     */
    snapshotDocument: () => ReadonlyDocument;
    sync: () => void;
};
export declare const enumerateDocumentNoteStories: (document: Document | null) => NoteStoryKey[];
export declare const createNoteEditorManager: (deps: NoteEditorManagerDeps) => NoteEditorManager;
