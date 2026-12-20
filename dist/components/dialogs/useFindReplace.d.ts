/**
 * useFindReplace Hook
 *
 * React hook for managing find/replace dialog state.
 * Extracted from FindReplaceDialog.tsx.
 */
import type { FindMatch, FindOptions } from "./findReplaceUtils.js";
/**
 * Options for the useFindReplace hook
 */
export type FindReplaceOptions = {
    /** Whether to show replace functionality initially */
    initialReplaceMode?: boolean;
    /** Callback when matches change */
    onMatchesChange?: (matches: FindMatch[]) => void;
    /** Callback when current match changes */
    onCurrentMatchChange?: (match: FindMatch | null, index: number) => void;
};
type FindReplaceMode = "find" | "replace";
type FindReplaceDialogState = {
    dialog: {
        status: "closed";
    };
    lastMode: FindReplaceMode;
} | {
    dialog: {
        status: "open";
        mode: "find";
    };
    lastMode: "find";
} | {
    dialog: {
        status: "open";
        mode: "replace";
    };
    lastMode: "replace";
};
/**
 * State for the find/replace hook
 */
export type FindReplaceState = FindReplaceDialogState & {
    /** Current search text */
    searchText: string;
    /** Current replace text */
    replaceText: string;
    /** Find options */
    options: FindOptions;
    /** All matches found */
    matches: FindMatch[];
    /** Current match index */
    currentIndex: number;
};
/**
 * Return type for the useFindReplace hook
 */
export type UseFindReplaceReturn = {
    /** Current state */
    state: FindReplaceState;
    /** Open the find dialog */
    openFind: (selectedText?: string) => void;
    /** Open the replace dialog */
    openReplace: (selectedText?: string) => void;
    /** Close the dialog */
    close: () => void;
    /** Toggle dialog visibility */
    toggle: () => void;
    /** Update search text */
    setSearchText: (text: string) => void;
    /** Update replace text */
    setReplaceText: (text: string) => void;
    /** Update find options */
    setOptions: (options: Partial<FindOptions>) => void;
    /** Set search results */
    setMatches: (matches: FindMatch[], currentIndex?: number) => void;
    /** Go to next match */
    goToNextMatch: () => number;
    /** Go to previous match */
    goToPreviousMatch: () => number;
    /** Go to a specific match by index */
    goToMatch: (index: number) => void;
    /** Get current match */
    getCurrentMatch: () => FindMatch | null;
    /** Check if has matches */
    hasMatches: () => boolean;
};
/**
 * Hook for managing find/replace dialog state
 */
export declare function useFindReplace(hookOptions?: FindReplaceOptions): UseFindReplaceReturn;
export {};
