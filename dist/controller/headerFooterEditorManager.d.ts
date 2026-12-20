/**
 * Framework-neutral lifecycle owner for persistent header/footer EditorViews.
 *
 * Each distinct relationship id owns one off-screen ProseMirror view. Painted
 * header/footer instances that share that relationship therefore share live
 * editor state, and adapters only decide when to synchronize or destroy the
 * manager.
 */
import { type DirectEditorProps, EditorView } from "prosemirror-view";
import { type HeaderFooterStory } from "@stll/docx-core/ops";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { Document, HeaderFooter, StyleDefinitions } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import type { HiddenEditorApi } from "./hiddenEditorApi.js";
export type HeaderFooterPartKind = HeaderFooterStory["kind"];
export type HeaderFooterPartKey = HeaderFooterStory;
export type HeaderFooterEditorTransaction = {
    docChanged: boolean;
    kind: HeaderFooterPartKind;
    rId: string;
    selectionChanged: boolean;
    view: EditorView;
};
export type HeaderFooterEditorManagerDeps = {
    createView?: ((mountNode: HTMLElement, props: DirectEditorProps) => EditorView) | undefined;
    getReadOnly?: (() => boolean) | undefined;
    getCanonicalApi?: (() => HiddenEditorApi | null) | undefined;
    /**
     * The canonical session's own document, read without a copy (see
     * `HiddenEditorManager.readCanonicalDocument`); null outside a session.
     */
    readCanonicalDocument: () => ReadonlyDocument | null;
    onSessionRefusal?: ((reason: string, ground: CanonicalRefusalGround, error?: Error) => void) | undefined;
    getHost: () => HTMLElement | null;
    getStyles: () => DeepReadonly<StyleDefinitions> | null | undefined;
    onTransaction?: ((transaction: HeaderFooterEditorTransaction) => void) | undefined;
};
export type PageField = "PAGE" | "NUMPAGES";
export type HeaderFooterEditorManager = {
    insertPageField: (rId: string, field: PageField) => boolean;
    destroy: () => void;
    getView: (rId: string) => EditorView | null;
    listSlots: () => HeaderFooterPartKey[];
    /**
     * The session's document with every story's edits. It is read-only: a
     * writer copies it first (`cloneDocumentWithParagraphPropertySources`).
     */
    snapshotDocument: () => ReadonlyDocument;
    sync: () => void;
};
export declare const enumerateHeaderFooterParts: ({ headers, footers, }: {
    headers: Map<string, HeaderFooter> | undefined;
    footers: Map<string, HeaderFooter> | undefined;
}) => HeaderFooterPartKey[];
export declare const enumerateDocumentHeaderFooterParts: (document: Document | null) => HeaderFooterPartKey[];
export declare const createHeaderFooterEditorManager: (deps: HeaderFooterEditorManagerDeps) => HeaderFooterEditorManager;
