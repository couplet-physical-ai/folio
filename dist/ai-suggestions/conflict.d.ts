/**
 * Conflict / staleness detection for AI suggestions.
 *
 * A suggestion is generated against a snapshot of the document. By the
 * time the user accepts it, the underlying text may have moved or
 * changed. We never rewrite text we did not author — if the anchor no
 * longer matches, the suggestion is marked stale and surfaced for
 * manual review instead.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { AISuggestion } from "./types.js";
export type ResolvedAnchor = {
    from: number;
    to: number;
};
/**
 * Resolve the current PM range of a suggestion's original text.
 *
 * Strategy:
 * 1. If the recorded range still contains the originalText verbatim, use it.
 * 2. Otherwise, search a bounded window of the document for a unique
 *    match of `contextBefore + originalText + contextAfter`.
 * 3. If the match is missing or ambiguous, return null — the caller
 *    treats null as a stale suggestion.
 */
export declare function resolveSuggestionAnchor(doc: PMNode, suggestion: AISuggestion): ResolvedAnchor | null;
export declare function isSuggestionStale(doc: PMNode, suggestion: AISuggestion): boolean;
