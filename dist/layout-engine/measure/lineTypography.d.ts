/**
 * Line height and typography metrics: font-driven line heights, East Asian
 * and complex-script line height styles, empty-paragraph metrics, and
 * document-grid line pitch.
 */
import type { ParagraphAttrs, ParagraphSpacing, TextRun } from "../types.js";
import type { FontMetrics, FontStyle } from "./measureTypes.js";
import type { LineTypography } from "./paragraphMeasureShared.js";
/**
 * Line-HEIGHT style for a text run. Word derives a CJK line's height from an
 * East-Asian face, not the run's ascii font: real documents routinely put CJK
 * glyphs in runs whose ascii/eastAsia fonts are Latin (e.g. `w:eastAsia`
 * "Century"), and Word font-links those glyphs to the default East-Asian face
 * and uses its taller single-line height (≈1.303 vs the ≈1.15 Latin default).
 *
 * When the run holds CJK text, swap `fontFamily` to the face whose
 * `singleLineRatio` Word would actually use: the run's `w:eastAsia` font when
 * it is a real CJK face, the run's own ascii font when THAT is a CJK face, or
 * `CJK_FALLBACK_FONT_FAMILY` otherwise. Non-CJK runs return `baseStyle`
 * unchanged, so Latin-only documents are unaffected by construction.
 *
 * The result feeds `updateMaxFont` (line height) ONLY — width measurement
 * keeps the base style so wrapping is untouched.
 */
export declare function cjkLineHeightStyle(run: Pick<TextRun, "text">, baseStyle: FontStyle): FontStyle;
/** Pick the dominant typography metrics for a run containing complex script. */
export declare function complexScriptLineHeightStyle(run: TextRun, baseStyle: FontStyle): FontStyle;
/**
 * Calculate typography metrics from font size and spacing settings
 *
 * @param fontSize - Font size in points
 * @param spacing - Paragraph spacing settings
 * @param metrics - Pre-calculated font metrics (in pixels)
 */
export declare function calculateTypographyMetrics(fontSize: number, spacing?: ParagraphSpacing, metrics?: FontMetrics | null): LineTypography;
type AutomaticExtraLineSpacingOptions = {
    fontSize: number;
    spacing: ParagraphSpacing | undefined;
    metrics?: FontMetrics | null;
};
/**
 * Extra vertical spacing added by automatic (`auto`/multiplier) line spacing
 * beyond single-line height (`1.0x`), in pixels.
 *
 * Fixed spacing rules (`exact`, `atLeast`, pixel `lineUnit`), unspecified
 * spacing, and multipliers at or below single spacing contribute `0`.
 */
export declare function automaticExtraLineSpacing({ fontSize, spacing, metrics, }: AutomaticExtraLineSpacingOptions): number;
/**
 * The room a run of this size takes above and below the baseline in a
 * single-spaced line: the font's single-line height split in the
 * proportion of its ascender to its descender.
 */
export declare function singleLineExtent(fontSize: number, metrics: FontMetrics): {
    above: number;
    below: number;
};
/**
 * Grow a line for runs that `w:position` (§17.3.2.24) raises or lowers out
 * of it. A raised run's box reaches `shift` above where it would sit, so a
 * line whose tallest content already clears it keeps its height and one
 * that does not grows by the overhang, above for raised text and below for
 * lowered text. The overhang adds to the line's natural height: an
 * `atLeast` minimum that already holds the grown line keeps its height,
 * and an exact line height is fixed and clips instead.
 */
export declare function growLineForShiftedRuns(typography: LineTypography, line: {
    above: number;
    below: number;
}, shifted: {
    above: number;
    below: number;
} | undefined, spacing: ParagraphSpacing | undefined): LineTypography;
/**
 * The font size and metrics that set the height of a paragraph's first line.
 * The number or bullet stands on that line as a run of its own, so it raises
 * the line when its box is taller than the text's: a Symbol bullet before
 * Arial, or a number set larger than its text.
 */
export declare function tallestWithListMarker(fontSize: number, metrics: FontMetrics, attrs: ParagraphAttrs | undefined): {
    fontSize: number;
    metrics: FontMetrics;
};
/**
 * Calculate metrics for an empty paragraph.
 *
 * Word renders an empty paragraph as a single readable line — its line
 * height never collapses below 1.15 × font size, even when the doc
 * explicitly writes `<w:line w:val="240"/>` (1.0×). The floor is scoped to
 * `auto`/`atLeast` line rules; `exact` means exact (per OOXML §17.3.1.33)
 * and stays untouched.
 */
export declare function calculateEmptyParagraphMetrics(fontSize: number, spacing?: ParagraphSpacing, fontFamily?: string, attrs?: ParagraphAttrs): LineTypography;
export declare function applyDocumentGrid(typography: LineTypography, attrs: ParagraphAttrs | undefined, spacing: ParagraphSpacing | undefined): LineTypography;
export {};
