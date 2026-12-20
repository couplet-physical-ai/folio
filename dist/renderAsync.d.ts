/**
 * Imperative API for mounting a DOCX editor into a DOM element.
 *
 * Returns a framework-agnostic {@link EditorHandle} extended with zoom and
 * scroll helpers. Wraps the editor in `IntlProvider` so `use-intl` works
 * without extra host setup.
 *
 * ```ts
 * import { renderAsync } from "@stll/folio-react";
 * import "@stll/folio-react/standalone.css";
 *
 * const editor = await renderAsync(buffer, document.getElementById("host")!, {
 *   accessibleName: "Document editor",
 *   readOnly: false,
 *   showToolbar: true,
 * });
 *
 * const blob = await editor.save();
 * editor.destroy();
 * ```
 */
import type { Document } from "@stll/folio-core/types/document";
import type { DocxInput } from "@stll/folio-core/utils/docxInput";
import type { DocxEditorProps } from "./components/DocxEditor.props.js";
/** Framework-agnostic handle for an imperatively mounted editor instance. */
export type EditorHandle = {
    /** Save the document and return the DOCX as a Blob. */
    save: () => Promise<Blob | null>;
    /** Get the current parsed document model. */
    getDocument: () => Document | null;
    /** Focus the editor. */
    focus: () => void;
    /** Unmount the editor and clean up. */
    destroy: () => void;
};
/** React-specific handle with zoom and scroll helpers. */
export type DocxEditorHandle = EditorHandle & {
    /** Set zoom level (1.0 = 100%). */
    setZoom: (zoom: number) => void;
    /** Scroll the visible pages to a raw ProseMirror document position. */
    scrollToPosition: (pmPos: number) => void;
    /** Scroll the visible pages to a 1-indexed page number. */
    scrollToPage: (pageNumber: number) => void;
};
/** Options for {@link renderAsync}. */
export type RenderAsyncOptions = Omit<DocxEditorProps, "documentBuffer" | "document"> & {
    /** BCP-47 locale for bundled folio UI strings (default: `en`). */
    locale?: string;
};
/**
 * Render a DOCX editor into a container element.
 *
 * Resolves once the document has parsed and the first `onChange` fires.
 * Rejects if the editor reports an error before that milestone. A locale asset
 * failure is reported through `onError`, then the editor mounts in English.
 */
export declare const renderAsync: (input: DocxInput, container: HTMLElement, options: RenderAsyncOptions) => Promise<DocxEditorHandle>;
