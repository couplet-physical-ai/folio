/**
 * Pure measurement helpers — no canvas, no DOM, no worker.
 *
 * Unit conversions, font-string construction, run → FontStyle mapping, and
 * char-offset geometry. The layout engine imports these directly so it never
 * transitively pulls the canvas measurement backend; the canvas implementation
 * (`measureContainer.ts`) consumes them too.
 * Script sizing: eigenpal/docx-editor@585413d0 (Apache-2.0), modified for Folio.
 */
import type { RunFormatting } from "../types.js";
import type { FontStyle } from "./measureTypes.js";
import { getFontKerningMode } from "./textMeasurementPolicy.js";
export declare const DEFAULT_FONT_SIZE = 11;
/**
 * The face for text whose run properties name no font anywhere in the cascade:
 * no `w:rFonts` family or theme reference in the run, its styles or
 * `w:docDefaults`. ECMA-376 §17.3.2.26 leaves this to the application; its
 * default is Times New Roman. A document that names a font at any level never
 * reaches it.
 */
export declare const DEFAULT_FONT_FAMILY = "Times New Roman";
/**
 * Point size of `w:vertAlign="superscript"`/`"subscript"` text: two thirds
 * of the run's size, truncated to whole half-points (the `w:sz` unit) and
 * never below one half-point.
 */
export declare function docxScriptFontSize(fontSize: number): number;
/**
 * Build a measurement `FontStyle` from a run's formatting. Single source of
 * truth for run → FontStyle so every measurement path (layout line-breaking,
 * click-to-position, selection rects) carries the same fields — notably
 * `eastAsiaFontFamily`, which must reach the measurer for CJK click/selection
 * offsets to match what was wrapped and painted. Callers pass their own family
 * and size fallbacks for runs that declare neither.
 */
export declare function buildRunFontStyle(run: RunFormatting & {
    templatePreview?: "highlighted" | "plain";
}, fallbackFontFamily: string, fallbackFontSize: number): FontStyle;
/** Cached resolved font data (CSS fallback + single-line ratio) */
type ResolvedFontCache = {
    cssFallback: string;
    singleLineRatio: number;
};
/**
 * Get the resolved font data for a font family, with caching.
 */
type ResolvedDataOptions = {
    alternateFontFamily?: string | undefined;
    embeddedFontFamilyMap?: ReadonlyMap<string, string> | undefined;
    documentFontFacts?: FontStyle["documentFontFacts"];
};
export declare function getResolvedData(fontFamily: string, options?: ResolvedDataOptions): ResolvedFontCache;
/**
 * Whether a face of `family` (a `FontFace.family`, possibly quoted) can change
 * a width this page has measured.
 */
export declare function isLayoutFontFamily(family: string): boolean;
/** Clear cached resolution after a browser font-set or font-policy change. */
export declare function clearFontResolvedCache(): void;
/**
 * Build a CSS font string from styling properties
 *
 * Font sizes are in points and need to be converted to pixels for canvas.
 * 1pt = 96/72 px ≈ 1.333px at standard web DPI.
 *
 * Uses the font resolver to get category-appropriate fallback stacks
 * (serif fonts get serif fallbacks, sans-serif get sans-serif, etc.)
 * matching the same stacks used in rendering for consistent measurements.
 *
 * @example
 * buildFontString({ fontFamily: "Arial", fontSize: 12, bold: true })
 * // Returns: "700 16px Arial, Arimo, Helvetica, sans-serif" (12pt = 16px)
 */
export declare function buildFontString(style: FontStyle): string;
type MeasurementFont = Readonly<{
    stack: string;
    size: number;
    bold: boolean;
    italic: boolean;
    horizontalScale: number;
    fontKerning: ReturnType<typeof getFontKerningMode>;
    font: string;
    fontCacheKey: string;
}>;
export declare function getMeasurementFont(style: FontStyle): MeasurementFont;
/**
 * Find the character offset at a given X position within a text run
 *
 * @param x - X position relative to run start
 * @param charWidths - Per-character widths from measureRun
 * @returns Character offset (0-based index)
 */
export declare function findCharacterAtX(x: number, charWidths: number[]): number;
/**
 * Get the X position of a character offset within a text run
 *
 * @param offset - Character offset (0-based index)
 * @param charWidths - Per-character widths from measureRun
 * @returns X position in pixels
 */
export declare function getXForCharacter(offset: number, charWidths: number[]): number;
/**
 * Convert twips to pixels
 */
export declare function twipsToPx(twips: number): number;
/**
 * Convert pixels to twips
 */
export declare function pxToTwips(px: number): number;
/**
 * Convert points to pixels
 */
export declare function ptToPx(pt: number): number;
/**
 * Convert pixels to points
 */
export declare function pxToPt(px: number): number;
/**
 * Convert OOXML half-points to pixels
 * OOXML font sizes are in half-points (24 = 12pt)
 */
export declare function halfPtToPx(halfPt: number): number;
/**
 * Convert pixels to OOXML half-points
 */
export declare function pxToHalfPt(px: number): number;
export {};
