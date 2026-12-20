/**
 * The inline autocomplete suggestion: ghost text a host streams in at a text
 * position, shown beside the caret until the person accepts or dismisses it.
 *
 * The suggestion is view state. It never touches the document, its history
 * or its pending changes; only accepting it edits the document, as typed
 * text. Its anchor is a text position, so it stays on its text whatever the
 * editor or the layout does: an edit a peer makes in a shared room moves it
 * as it moves the person's caret, typing the ghost's next characters at the
 * anchor consumes them and the rest follows the caret, and any other edit
 * of the person's dismisses it.
 */
import type { EditorState, Transaction } from "prosemirror-state";
import { type DocumentOp, type TextPosition } from "@stll/docx-core/ops";
import type { CanonicalCommittedBatch } from "../canonical/canonicalSession.js";
import type { FolioAutocompleteState } from "../types/autocomplete.js";
export type { FolioAutocompleteApi, FolioAutocompleteState, } from "../types/autocomplete.js";
/** No suggestion. */
export declare const IDLE_AUTOCOMPLETE: FolioAutocompleteState;
/** What an edit that changed the document means for the suggestion. */
export type AutocompleteEdit = 
/** The person inserted `text` at `at`, and nothing else. */
{
    type: "typed";
    at: TextPosition;
    after: TextPosition;
    text: string;
}
/** Another actor's edit, which moves text positions. */
 | {
    type: "moved";
    ops: readonly DocumentOp[];
}
/** Any other edit. */
 | {
    type: "other";
};
export type AutocompleteSuggestion = {
    get: () => FolioAutocompleteState;
    /** Start a suggestion at `anchor`, replacing any other. */
    start: (anchor: TextPosition, requestId: string) => void;
    /** Add streamed text to the suggestion `requestId` names. */
    append: (requestId: string, delta: string) => boolean;
    /** End streaming; a suggestion without text ends with it. */
    finish: (requestId: string) => boolean;
    clear: () => void;
    /** Follow an edit that changed the document. */
    noteEdit: (edit: AutocompleteEdit) => void;
    /** Called after every change of the state; returns the unsubscribe. */
    subscribe: (listener: (state: FolioAutocompleteState) => void) => () => void;
};
/** A canonical commit: authoritative typing, a peer's edit, or anything else. */
export declare const classifyAutocompleteEdit: (batch: CanonicalCommittedBatch) => AutocompleteEdit;
/**
 * A default-session edit: plain text inserted at one point, or anything else.
 */
export declare const legacyAutocompleteEdit: (transaction: Transaction) => AutocompleteEdit;
/** The text a word-wise accept takes: up to and including the next word and one space after it. */
export declare const nextAutocompleteWord: (text: string) => string;
/** The suggestion owner of one editor. */
export declare const createAutocompleteSuggestion: () => AutocompleteSuggestion;
type AutocompleteTriggerSkipReason = "selection-non-empty" | "midword" | "deadzone" | "empty-doc";
type AutocompleteTriggerCheck = {
    ok: true;
} | {
    ok: false;
    reason: AutocompleteTriggerSkipReason;
    detail?: string;
};
/**
 * Decide whether autocomplete should fire at the current cursor.
 * Designed to be called from a debounced trigger in the host app
 * before it asks for a suggestion. Returns a structured
 * skip reason rather than a bare boolean so callers (and debug
 * UIs) can explain why no suggestion appeared.
 *
 * Gates applied:
 *  - selection must be a collapsed caret (no range selection)
 *  - the cursor must not be inside a dead-zone node (heading,
 *    code, citation, math, etc.) anywhere in the ancestor chain
 *  - the character immediately before the cursor must not be a
 *    word-continuation char — if it is, the model would be
 *    completing a partial token and almost always misreads intent
 */
export declare const canTriggerAutocomplete: (state: EditorState) => AutocompleteTriggerCheck;
