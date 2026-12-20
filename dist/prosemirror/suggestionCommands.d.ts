import type { Slice } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
export declare const SUGGESTION_META = "suggestionModeApplied";
export declare const SUGGESTION_BYPASS_META = "suggestionModeBypass";
/** Text typed before list autoformat rules get to see it. */
export declare const SUGGESTED_TEXT_INPUT_META = "suggestionModeTextInput";
export type SuggestionMode = {
    active: boolean;
    author: string;
};
export type SuggestedRangeDeletion = {
    state: EditorState;
    tr: Transaction;
    from: number;
    to: number;
};
type SuggestionModeState = SuggestionMode & {
    commands: {
        paste: (view: EditorView, slice: Slice, mode: SuggestionMode) => boolean;
        deleteRange: (range: SuggestedRangeDeletion) => boolean;
        deleteSelection: (state: EditorState, dispatch: (tr: Transaction) => void) => boolean;
    };
};
export declare const suggestionModeKey: Readonly<{
    key: string;
    createKey: () => import("prosemirror-state").PluginKey<SuggestionModeState>;
    owns: (plugin: import("prosemirror-state").Plugin<SuggestionModeState>) => boolean;
    get: (state: EditorState) => import("prosemirror-state").Plugin<SuggestionModeState> | undefined;
    getState: (state: EditorState) => SuggestionModeState | undefined;
}>;
export declare const isSuggestionModeActive: (state: EditorState) => boolean;
export type SuggestionMarkAttrs = {
    revisionId: number;
    author: string;
    date: string;
};
export declare const makeMarkAttrs: ({ author, }: SuggestionMode) => SuggestionMarkAttrs;
export declare const makeRevisionInfo: (state: EditorState) => {
    id: number;
    author: string;
    date: string;
} | null;
export declare const pasteAsSuggestion: (view: EditorView, slice: Slice) => boolean;
export declare const suggestRangeDeletion: (range: SuggestedRangeDeletion) => boolean;
export declare const deleteSelectionAsSuggestion: (state: EditorState, dispatch: (tr: Transaction) => void) => boolean;
export {};
