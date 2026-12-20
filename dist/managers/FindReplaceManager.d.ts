/**
 * FindReplaceManager
 *
 * Framework-agnostic find result cursor.
 *
 * Owns the active find result (the matches plus the cursor index). The shared
 * findReplace utility scans stories, findMatchView projects view-only
 * highlights, and replaceFindMatches writes replacements through the body
 * editor. Adapters bind dialog state and document access. The manager is
 * generic over the adapter's match shape, so a richer adapter match (content
 * index, matched text) round-trips untouched.
 */
import type { FindMatchPosition } from "../prosemirror/findReplaceSelection.js";
export type FindDirection = "next" | "previous";
export type FindReplaceResult<TMatch> = {
    matches: TMatch[];
    totalCount: number;
    currentIndex: number;
};
/**
 * The cursor index after stepping `direction` over `totalCount` matches,
 * wrapping at both ends. Returns 0 when there are no matches.
 */
export declare const getAdjacentFindIndex: (currentIndex: number, totalCount: number, direction: FindDirection) => number;
export declare class FindReplaceManager<TMatch extends FindMatchPosition> {
    private result;
    /** The active find result, or null when there is no active search. */
    getResult(): FindReplaceResult<TMatch> | null;
    /** Discard the active search. */
    clear(): void;
    /**
     * Store a fresh set of matches as the active result, with the cursor on the
     * first match. The result is kept even when `matches` is empty so callers can
     * surface a "no results" state.
     */
    setMatches(matches: TMatch[], currentIndex?: number): FindReplaceResult<TMatch>;
    /**
     * Step the cursor and return the now-current match with its index, or null
     * when there are no matches to navigate.
     */
    navigate(direction: FindDirection): {
        match: TMatch;
        index: number;
    } | null;
    /**
     * Move the cursor to an explicit match index. Returns the selected match, or
     * null when there is no active result or the index is out of bounds.
     */
    goTo(index: number): {
        match: TMatch;
        index: number;
    } | null;
}
