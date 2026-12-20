/**
 * Apply AI suggestions to the document.
 *
 * Two modes:
 *  - "direct": replace text in place.
 *  - "tracked-changes": insertion + deletion marks, attributed to the
 *    configured author. Reuses the editor's existing tracked-change
 *    schema and resolution commands.
 *
 * Apply is always preceded by anchor resolution; stale suggestions are
 * skipped and reported back to the caller.
 */
import type { EditorView } from "prosemirror-view";
import type { AISuggestion, AISuggestionApplyMode } from "./types.js";
export type ApplyResult = {
    applied: string[];
    stale: string[];
};
type ApplyOptions = {
    view: Pick<EditorView, "state" | "dispatch">;
    suggestions: AISuggestion[];
    mode: AISuggestionApplyMode;
    author: string;
};
export declare function applySuggestions(options: ApplyOptions): ApplyResult;
export {};
