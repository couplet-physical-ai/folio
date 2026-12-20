/**
 * Font Family Resolver
 *
 * Maps DOCX font names to Google Fonts equivalents with proper CSS fallback stacks.
 *
 * DOCX files often use fonts that aren't freely available (Calibri, Cambria, etc.)
 * This module provides mappings to metrically-compatible Google Fonts alternatives.
 */
import { type DocumentFontFacts } from "../fonts/documentFontFacts.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { ThemeFontScheme } from "../types/index.js";
/**
 * Result of resolving a font family
 */
export type ResolvedFont = {
    /** Google Font name to load (null if no mapping available) */
    googleFont: string | null;
    /** CSS font-family value with proper fallback stack */
    cssFallback: string;
    /** Original font name from the DOCX */
    originalFont: string;
    /** Whether this font has a Google Fonts equivalent */
    hasGoogleEquivalent: boolean;
    /** Single-line height ratio (single-line height ÷ font size). See `FontLineHeight`. */
    singleLineRatio: number;
};
/**
 * Font category for fallback selection
 */
type FontCategory = "sans-serif" | "serif" | "monospace" | "cursive" | "fantasy" | "system-ui";
/**
 * Default single-line ratio for unmapped fonts.
 * Middle of the common range (1.07–1.27) for standard DOCX fonts.
 */
export declare const DEFAULT_SINGLE_LINE_RATIO = 1.15;
/**
 * True when `family` is a known East-Asian (CJK) typeface — a direct
 * `FONT_MAPPINGS` CJK entry or a romanized alias of one. Used by the measurer
 * to decide whether a run's `w:eastAsia` font can supply the line height for
 * CJK text, or whether Word would font-link to a default East-Asian face
 * instead (see `CJK_FALLBACK_FONT_FAMILY`). Unmapped families return false:
 * we cannot know their metrics, so the caller falls back.
 */
export declare function isCjkFont(family: string): boolean;
/**
 * Font family whose `singleLineRatio` stands in for Word's default East-Asian
 * face when a CJK-text run declares no usable CJK font (its `w:eastAsia` slot
 * is absent or names a Latin face like "Century"). Word font-links those
 * glyphs to the OS default East-Asian font and takes THAT face's taller line
 * height; MS Mincho carries the measured ratio for it
 * (`JP_MEASURED_LINE_HEIGHT`, ≈1.303). Line-height resolution only — never
 * used for width measurement or painting.
 */
export declare const CJK_FALLBACK_FONT_FAMILY = "MS Mincho";
/**
 * Order a CSS fallback stack for a run's ISO-15924 script.
 *
 * A run of Arabic text in a Latin-only font goes to the Arabic fallback face
 * directly after the primary authored family, ahead of math, symbol, and Latin
 * fallback faces with overlapping code points. A family mapped to an Arabic
 * face of its own keeps that face first.
 */
export declare function orderFallbackStackForScript(stack: readonly string[], script: string | undefined): readonly string[];
export declare const setGoogleFontsEnabled: (enabled: boolean) => void;
export declare const getGoogleFontsEnabled: () => boolean;
type FontResolutionOptions = {
    alternateFontName?: string | undefined;
    embeddedFontFamilyMap?: ReadonlyMap<string, string> | undefined;
    documentFontFacts?: DocumentFontFacts | undefined;
    /** Optional ISO-15924 script tag (e.g. `"Arab"`) to order glyph fallbacks. */
    script?: string | undefined;
};
/** Resolve against the calling editor's immutable embedded-font lookup. */
export declare function resolveFontFamily(docxFontName: string, options?: FontResolutionOptions): ResolvedFont;
/**
 * Split a CSS `font-family` list built by `quoteFontName` back into family
 * names: the inverse of the quoting and escaping applied there. Quoted entries
 * may contain commas, quotes (backslash-escaped), and the newline escapes
 * `escapeQuotedFontName` emits; unquoted entries end at the next comma.
 */
export declare function parseFontFamilyList(list: string): string[];
/**
 * Resolve a theme font reference to actual font names
 *
 * @param themeRef - Theme font reference (e.g., 'majorAscii', 'minorHAnsi')
 * @param fontScheme - Theme font scheme from the DOCX
 * @returns Resolved font name or null if not found
 */
export declare function resolveThemeFont(themeRef: string, fontScheme?: DeepReadonly<ThemeFontScheme>): string | null;
/**
 * Get all Google Font names needed for a list of DOCX fonts
 *
 * @param docxFonts - Array of font names from the DOCX
 * @returns Array of Google Font names to load
 */
export declare function getGoogleFontsToLoad(docxFonts: string[]): string[];
/**
 * Build a CSS font-family string from an array of font names
 *
 * @param fonts - Array of font names
 * @param category - Fallback category
 * @returns CSS font-family value
 */
export declare function buildFontFamilyString(fonts: string[], category?: FontCategory): string;
/**
 * Get the Google Font equivalent for a DOCX font (if any)
 *
 * @param docxFontName - The font name from the DOCX file
 * @returns Google Font name or null
 */
export declare function getGoogleFontEquivalent(docxFontName: string): string | null;
/**
 * Check if a font has a known Google Fonts equivalent
 *
 * @param docxFontName - The font name from the DOCX file
 * @returns true if there's a Google Fonts equivalent
 */
export declare function hasGoogleFontEquivalent(docxFontName: string): boolean;
export {};
