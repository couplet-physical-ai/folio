/**
 * AI Citation Decorations Plugin
 *
 * Renders pointer-back-to-source highlights on Folio (DOCX) ranges
 * cited by an AI answer. Distinct from the suggestion-decoration
 * plugin: citations are read-only pointers (no edit semantics) and
 * usually appear briefly when the user clicks a citation chip in the
 * thread.
 *
 * The host pushes updates via the `setAICitationsMeta` /
 * `setActiveCitationMeta` helpers below.
 */
import { type EditorState, Plugin, type PluginKey } from "prosemirror-state";
import { DecorationSet } from "prosemirror-view";
import { type PluginKeyOwner } from "../pluginKeyOwner.js";
export declare const aiCitationDecorationsKey: Readonly<{
    key: string;
    createKey: () => PluginKey<AICitationDecorationState>;
    owns: (plugin: Plugin<AICitationDecorationState>) => boolean;
    get: (state: EditorState) => Plugin<AICitationDecorationState> | undefined;
    getState: (state: EditorState) => AICitationDecorationState | undefined;
}>;
declare const SET_META = "set";
declare const ACTIVE_META = "active";
export type AICitationRange = {
    /** Stable id from the thread message. */
    id: string;
    from: number;
    to: number;
};
type AICitationDecorationState = {
    citations: AICitationRange[];
    activeId: string | null;
    decorationSet: DecorationSet;
};
/**
 * ProseMirror plugin that renders AI citations as inline highlights.
 * Use {@link setAICitationsMeta} / {@link setActiveCitationMeta} to
 * update which ranges are shown and which one is currently active
 * (e.g., the one the user just clicked).
 */
export declare function createAICitationDecorationsPlugin(): Plugin<AICitationDecorationState>;
export declare function setAICitationsMeta(citations: AICitationRange[]): {
    key: PluginKeyOwner<AICitationDecorationState>;
    payload: {
        type: typeof SET_META;
        citations: AICitationRange[];
    };
};
export declare function setActiveCitationMeta(activeId: string | null): {
    key: PluginKeyOwner<AICitationDecorationState>;
    payload: {
        type: typeof ACTIVE_META;
        activeId: string | null;
    };
};
export {};
