/**
 * Shared by the paragraph measurement modules: default metrics, the fit
 * tolerance, line state and typography shapes, run-kind guards, and run font
 * styles.
 */
import type { FieldRun, FieldTextValues, ImageRun, LineBreakRun, MathRun, MeasuredFieldText, MeasuredLine, ParagraphBlock, Run, TabRun, TextRun } from "../types.js";
import type { FloatingLineSegmentZone } from "./floatingZones.js";
import type { FontMetrics, FontStyle } from "./measureTypes.js";
export declare const DEFAULT_FONT_SIZE = 11;
export declare const DEFAULT_LINE_HEIGHT_MULTIPLIER = 1;
export declare const WIDTH_TOLERANCE = 0.5;
/** Text widths before floating exclusions, with the first line's marker budget. */
export declare const getParagraphLineGeometry: (block: ParagraphBlock, maxWidth: number) => {
    indentLeft: number;
    firstLineOffset: number;
    bodyContentWidth: number;
    baseFirstLineWidth: number;
    markerInlineWidth: number;
};
/**
 * The width a finished line reports. A line's width is a floating-point sum
 * of per-token measurements, and the same text can reach it through different
 * token groupings, e.g. a run split where a hidden revision sat measures
 * "confirm" + "ation" where the resolved text measures "confirmation". Those
 * sums agree only up to the last few bits, so the result snaps to a
 * binary-exact 1/1024 px grid (under 0.0005 px, far below a device pixel):
 * the same text yields the same width whichever grouping summed it, and the
 * alignment offsets derived from it agree too.
 */
export declare const canonicalLineWidth: (width: number) => number;
/**
 * Typography metrics for a line
 */
export type LineTypography = {
    ascent: number;
    descent: number;
    lineHeight: number;
};
/**
 * State tracking for line accumulation
 */
export type LineState = {
    hasFieldText?: true;
    fromRun: number;
    fromChar: number;
    toRun: number;
    toChar: number;
    width: number;
    /** Width of collapsible ASCII whitespace at the current line tail. */
    trailingWhitespaceWidth: number;
    /** Advance the last visible glyph may use beyond the line capacity. */
    hangingPunctuationWidth: number;
    /** Spaces the layout may compress while justifying this line. */
    regularSpaceWidth: number;
    /** Paint plan set only when final-text contraction admits a candidate. */
    justificationPaint?: NonNullable<MeasuredLine["justificationPaint"]>;
    maxFontSize: number;
    maxFontMetrics: FontMetrics | null;
    /**
     * Largest tab font on the line. Tabs are whitespace: their font sizes the
     * line only when no other run on it does (a line of nothing but tabs).
     */
    maxTabFontSize: number;
    maxTabFontMetrics: FontMetrics | null;
    /** Maximum inline image height in pixels (already in px, not points) */
    maxImageHeightPx: number;
    /** Baseline bounds for inline pictures when one has an authored offset. */
    inlineImageBounds?: {
        ascent: number;
        descent: number;
        hasOffset: boolean;
    };
    /** Maximum exact-height embedded-object preview on the line. */
    maxExactImageHeightPx: number;
    /** Maximum inline math height in pixels (already in px, not points) */
    maxMathHeightPx: number;
    availableWidth: number;
    /** Left offset from floating images (pixels from content left edge) */
    leftOffset: number;
    /** Right offset from floating images (pixels from content right edge) */
    rightOffset: number;
    /** Optional split segment zones from centered floating exclusions */
    segmentZones?: FloatingLineSegmentZone[];
    discretionaryHyphen?: {
        runIndex: number;
    };
    renderedPageBreakBefore?: boolean;
};
/**
 * Extract FontStyle from a run that carries RunFormatting (text, tab, or
 * field). All three share the same formatting shape, so they measure the
 * same way; widening the parameter keeps tab-following measurement
 * (FieldRun page numbers, etc.) consistent with TextRun handling.
 */
export declare function runToFontStyle(run: TextRun | TabRun | FieldRun | MathRun): FontStyle;
/**
 * Check if a run is a text run
 */
export declare function isTextRun(run: Run): run is TextRun;
/**
 * Check if a run is a tab run
 */
export declare function isTabRun(run: Run): run is TabRun;
/**
 * Check if a run is an image run
 */
export declare function isImageRun(run: Run): run is ImageRun;
/**
 * Check if a run is a line break run
 */
export declare function isLineBreakRun(run: Run): run is LineBreakRun;
/**
 * Check if a run is a field run
 */
export declare function isFieldRun(run: Run): run is FieldRun;
/**
 * The text a field run is measured at, and that every painter paints it from:
 * the value its story's evaluation gave it, else its cached result.
 */
export declare function measuredFieldText(run: FieldRun, fieldValues: FieldTextValues): MeasuredFieldText;
/** Text a field run is measured at. */
export declare function fieldMeasureText(run: FieldRun, fieldValues: FieldTextValues): string;
/** Natural single-line height of the field font, used for both sides of the box. */
export declare const checkboxSide: (style: FontStyle) => number;
export declare const measureFieldWidth: (run: FieldRun, text: string, style?: FontStyle) => number;
/**
 * Check if a run is a math equation run
 */
export declare function isMathRun(run: Run): run is MathRun;
/**
 * Check if text run is empty (only whitespace or no text)
 */
export declare function isEmptyTextRun(run: TextRun): boolean;
/**
 * Sum the inline pixel widths of runs after a tab, up to (but not including)
 * the next tab or line break. Measured per-run so widths reserved match what
 * the painter draws even when trailing runs use different fonts/sizes.
 *
 * Floating/anchored images are skipped — the painter lifts them out of the
 * paragraph flow (see `isFloatingImageRun`) and `measureFollowingContentWidth`
 * in the painter already excludes them, so counting their width here would
 * desync measurer and painter on tab advance for paragraphs with a tab
 * preceding a floating image.
 */
export declare function isBlockLayoutImageRun(run: ImageRun): boolean;
export declare function isSpaceOrTab(char: string | undefined): boolean;
