/**
 * ClipboardManager
 *
 * Framework-agnostic DOM-run-extraction surface for clipboard copy/cut.
 * Ported from the upstream docx-editor `managers/ClipboardManager` module.
 *
 * Handles:
 * - DOM selection traversal and run extraction from rendered `.docx-run` nodes
 * - Formatting extraction from computed styles
 *
 * Upstream exposes only these helpers plus the `ClipboardSelection` type (no
 * manager class); this port keeps that surface.
 */
import type { Run, TextFormatting } from "../types/document.js";
/** Selection data for clipboard operations. */
export type ClipboardSelection = {
    text: string;
    runs: Run[];
    startParagraphIndex: number;
    startRunIndex: number;
    startOffset: number;
    endParagraphIndex: number;
    endRunIndex: number;
    endOffset: number;
    isMultiParagraph: boolean;
};
/**
 * Convert a CSS color string (rgb/rgba/hex) to a 6-char uppercase hex string.
 *
 * NOTE: This parses CSS color *strings*, unlike a numeric-component
 * `rgbToHex(r, g, b)` helper.
 */
export declare function cssColorToHex(color: string): string | null;
/** Extract formatting from an HTML element's computed styles. */
export declare function extractFormattingFromElement(element: HTMLElement): TextFormatting | undefined;
/** Get selected runs from the current DOM selection. */
export declare function getSelectionRuns(): Run[];
/** Create a ClipboardSelection from the current DOM selection. */
export declare function createSelectionFromDOM(): ClipboardSelection | null;
export declare const rgbToHex: typeof cssColorToHex;
