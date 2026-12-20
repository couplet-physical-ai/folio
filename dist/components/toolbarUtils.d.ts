/**
 * Toolbar Utility Functions
 *
 * Pure utility functions for formatting state extraction and action application.
 * Extracted from Toolbar.tsx to reduce file size.
 */
import type { ParagraphFormatting, TextFormatting } from "@stll/folio-core/types/document";
import type { FormattingAction, SelectionFormatting } from "./Toolbar.js";
import { type ListState } from "./ui/ListButtons.js";
export declare function mapHexToHighlightName(hex: string): string | null;
/**
 * Extract formatting state from TextFormatting and ParagraphFormatting objects.
 *
 * `listState` comes in from the caller rather than being derived from
 * `paragraphFormatting.numPr`: which kind of list an id names is a property of
 * the numbering definitions, which this function has no view of. Core resolves
 * it once, onto `SelectionState.listState`.
 */
export declare function getSelectionFormatting(formatting?: Partial<TextFormatting>, paragraphFormatting?: Partial<ParagraphFormatting>, listState?: ListState): SelectionFormatting;
/**
 * Apply a formatting action to existing formatting, returning new formatting
 */
export declare function applyFormattingAction(currentFormatting: TextFormatting, action: FormattingAction): TextFormatting;
/**
 * Check if formatting has any active styles
 */
export declare function hasActiveFormatting(formatting?: SelectionFormatting): boolean;
/**
 * Structural equality for two `SelectionFormatting` objects.
 *
 * `buildSelectionFormatting` allocates a fresh object on every selection
 * change, so callers use this to preserve the previous reference when the
 * formatting is unchanged — letting `setState` bail out and skip a render of
 * the toolbar and editor on ordinary typing.
 */
export declare function areSelectionFormattingEqual(a: SelectionFormatting | null | undefined, b: SelectionFormatting | null | undefined): boolean;
