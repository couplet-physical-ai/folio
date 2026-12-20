/**
 * CSS colour → {@link DisplayColor}.
 *
 * The display list's contract is that colours are already resolved: a backend
 * never sees a custom property, a named OOXML highlight, or `currentColor`.
 * Every such value is collapsed here, at the one place that still knows what
 * the editor's stylesheet means.
 */
import type { DisplayColor } from "../types.js";
/**
 * The editor's document custom properties, materialised. A PDF has no theme
 * and no stylesheet: `--doc-canvas` is the paper, `--doc-canvas-text` the ink,
 * `--suggestion-color` the AI-proposal hue (`renderParagraph.ts`'s
 * `SUGGESTION_COLOR_CSS` fallback).
 */
export declare const DOC_CANVAS: DisplayColor;
export declare const DOC_CANVAS_TEXT: DisplayColor;
export declare const SUGGESTION_COLOR: DisplayColor;
export declare const TRANSPARENT: DisplayColor;
/**
 * Resolve an authored CSS colour. Returns `undefined` for a value this module
 * cannot turn into concrete channels (`color-mix()`, `oklch()`, an unknown
 * name) so the caller can report it rather than paint a guess.
 */
export declare const parseDisplayColor: (color: string | undefined) => DisplayColor | undefined;
