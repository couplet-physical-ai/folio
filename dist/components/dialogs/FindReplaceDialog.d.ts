/**
 * Find and Replace Dialog Component
 *
 * Modal dialog for searching and replacing text in the document.
 * Supports find, find next/previous, replace, and replace all operations.
 *
 * Logic and utilities are in separate files:
 * - findReplaceUtils.ts — Pure search/replace functions and types
 * - useFindReplace.ts   — React hook for dialog state management
 */
import React from "react";
import type { CSSProperties } from "react";
import type { ReplaceAllSummary } from "@stll/folio-core/utils/findReplace";
import type { FindMatch, FindOptions, FindResult } from "./findReplaceUtils.js";
export type { FindMatch, FindOptions, FindResult, HighlightOptions, } from "./findReplaceUtils.js";
export { createDefaultFindOptions, findAllMatches, escapeRegexString, createSearchPattern, replaceAllInContent, replaceFirstInContent, getMatchCountText, isEmptySearch, getDefaultHighlightOptions, findInDocument, findInParagraph, scrollToMatch, } from "./findReplaceUtils.js";
export type { FindReplaceOptions, FindReplaceState, UseFindReplaceReturn, } from "./useFindReplace.js";
export { useFindReplace } from "./useFindReplace.js";
/**
 * Props for the FindReplaceDialog component
 */
export type FindReplaceDialogProps = {
    /** Whether the dialog is open */
    isOpen: boolean;
    /** Callback when dialog is closed */
    onClose: () => void;
    /** Callback when searching for text */
    onFind: (searchText: string, options: FindOptions) => FindResult | null;
    /** Publish edits immediately, before the delayed search. */
    onQueryChange?: (searchText: string, options: FindOptions) => void;
    /** Callback when navigating to next match */
    onFindNext: () => FindMatch | null;
    /** Callback when navigating to previous match */
    onFindPrevious: () => FindMatch | null;
    /** Callback when replacing current match */
    onReplace: (replaceText: string) => boolean;
    /** Callback when replacing all matches */
    onReplaceAll: (searchText: string, replaceText: string, options: FindOptions) => ReplaceAllSummary;
    readOnly?: boolean;
    /** Callback to highlight matches in document */
    onHighlightMatches?: (matches: FindMatch[]) => void;
    /** Callback to clear highlights */
    onClearHighlights?: () => void;
    /** Initial search text (e.g., from selected text) */
    initialSearchText?: string;
    /** Whether to start in replace mode */
    replaceMode?: boolean;
    /** External result paired with the query that produced it. */
    currentSearch?: {
        queryKey: string;
        result: FindResult;
    } | null;
    /** Additional CSS class */
    className?: string;
    /** Additional inline styles */
    style?: CSSProperties;
};
/**
 * FindReplaceDialog component - Modal for finding and replacing text
 */
export declare function FindReplaceDialog(props: FindReplaceDialogProps): React.ReactElement | null;
