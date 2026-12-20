/**
 * AI Suggestion Decorations Plugin
 *
 * Renders pending AI suggestions as non-mutating ProseMirror decorations
 * — subtle dotted underlines on the suggested ranges. The focused
 * suggestion additionally previews its change in the text: the original
 * range is struck through and the suggested text is injected after it
 * as a widget. The document itself is never modified by the suggestion
 * queue; decorations live purely in the view layer.
 *
 * The plugin keeps a `DecorationSet` derived from the suggestion list.
 * Updates are pushed via the `setAISuggestions` meta key, which the
 * Folio editor wires up whenever the suggestion list changes.
 */
import { type EditorState, Plugin, type PluginKey } from "prosemirror-state";
import { DecorationSet } from "prosemirror-view";
import type { AISuggestion, AISuggestionSeverity } from "../../ai-suggestions/types.js";
import { type PluginKeyOwner } from "../pluginKeyOwner.js";
export declare const aiSuggestionDecorationsKey: Readonly<{
    key: string;
    createKey: () => PluginKey<AISuggestionDecorationState>;
    owns: (plugin: Plugin<AISuggestionDecorationState>) => boolean;
    get: (state: EditorState) => Plugin<AISuggestionDecorationState> | undefined;
    getState: (state: EditorState) => AISuggestionDecorationState | undefined;
}>;
declare const SET_META = "set";
declare const FOCUS_META = "focus";
type AISuggestionDecorationState = {
    suggestions: AISuggestion[];
    focusedId: string | null;
    decorationSet: DecorationSet;
};
/**
 * Severity → CSS modifier class. Shared with the paged editor's
 * suggestion overlay so both renderers stay on the same class names.
 */
export declare const AI_SUGGESTION_SEVERITY_CLASS: Record<AISuggestionSeverity, string>;
/**
 * ProseMirror plugin that renders AI suggestions as inline decorations.
 *
 * Use {@link setAISuggestionsMeta} to update the list, and
 * {@link setFocusedSuggestionMeta} to highlight the active one when the
 * user navigates the review panel.
 */
export declare function createAISuggestionDecorationsPlugin(): Plugin<AISuggestionDecorationState>;
export declare function setAISuggestionsMeta(suggestions: AISuggestion[]): {
    key: PluginKeyOwner<AISuggestionDecorationState>;
    payload: {
        type: typeof SET_META;
        suggestions: AISuggestion[];
    };
};
export declare function setFocusedSuggestionMeta(focusedId: string | null): {
    key: PluginKeyOwner<AISuggestionDecorationState>;
    payload: {
        type: typeof FOCUS_META;
        focusedId: string | null;
    };
};
export {};
