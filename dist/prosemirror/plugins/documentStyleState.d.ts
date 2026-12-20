import type { EditorState, Plugin, PluginKey } from "prosemirror-state";
import { type BuiltInStyleIndex } from "../../docx/builtInStyles.js";
import type { ReadonlyStyle, StyleResolver } from "../styles/styleResolver.js";
export declare const documentStylesKey: Readonly<{
    key: string;
    createKey: () => PluginKey<StyleResolver | null>;
    owns: (plugin: Plugin<StyleResolver | null>) => boolean;
    get: (state: EditorState) => Plugin<StyleResolver | null> | undefined;
    getState: (state: EditorState) => StyleResolver | null | undefined;
}>;
/** Read the document's StyleResolver, or null when the plugin isn't installed. */
export declare function getDocumentStyleResolver(state: EditorState): StyleResolver | null;
/**
 * The document's style definitions by id, or `null` when the state carries no
 * styles plugin and so cannot say what the document defines. A document
 * without a styles part defines none.
 */
export declare function getDocumentStyleDefinitions(state: EditorState): {
    get: (styleId: string) => ReadonlyStyle | undefined;
    paragraphStyles: () => ReadonlyStyle[];
} | null;
/**
 * Read the document's built-in style index, for the callers that classify
 * paragraphs (heading collection, markdown export, the AI snapshot). Without
 * the plugin every lookup misses, which degrades classification to the
 * paragraph's own outline level rather than to English style ids.
 */
export declare function getDocumentBuiltInStyles(state: EditorState): BuiltInStyleIndex;
