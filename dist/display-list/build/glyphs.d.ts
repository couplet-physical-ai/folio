/**
 * Text → one advance per code point, taken from the measure seam.
 *
 * Shared by everything that paints glyphs (body lines, list markers, tab
 * leaders, watermark text) so no caller invents a width of its own: the numbers
 * here are the numbers line breaking and pagination were decided on.
 */
import type { FontStyle } from "../../layout-engine/measure/measureTypes.js";
import type { DisplayRunAdjustments } from "../types.js";
export type Glyphs = {
    readonly text: string;
    readonly advancesPx: number[];
    readonly widthPx: number;
    /** Whether these advances were measured with kerning on. */
    readonly kerning: boolean;
    /** Whether they were measured as small capitals. */
    readonly smallCaps: boolean;
    /**
     * What went into the advances beyond the glyphs' own widths. Absent when
     * nothing did, which keeps the common run's primitive as small as it was.
     */
    readonly adjustments?: DisplayRunAdjustments;
};
export type BuildGlyphsOptions = {
    readonly trailingAutomaticSpacingPx?: number;
    readonly text: string;
    readonly style: FontStyle;
    readonly allCaps: boolean;
    /** Justification delta applied to every compressible space. */
    readonly spaceDeltaPx: number;
    /**
     * A line-edge space run Word keeps addressable but paints with no advance
     * (the painter zeroes the split-off span's font size instead).
     */
    readonly collapsed: boolean;
};
/**
 * `measureRun` returns `charWidths` indexed by UTF-16 unit with the trailing
 * unit of a surrogate pair set to 0, because that is what ProseMirror offsets
 * need. The display list wants code points, so the pair folds into one entry.
 * An uppercase transform that expands a code point (ß → SS) keeps the source
 * advance on the first output code point and gives the rest zero, so the sum
 * still equals what the measurer decided the line on.
 */
export declare const buildGlyphs: (options: BuildGlyphsOptions) => Glyphs;
/**
 * Everything a measured run contributes to a `glyphRun`.
 *
 * One helper rather than three fields at each emission site: what went into the
 * advances has to travel with them, and a call site that carried the advances
 * and forgot the adjustments would silently paint a run the line was not fitted
 * with.
 */
export declare const glyphRunText: (glyphs: Glyphs) => {
    adjustments?: DisplayRunAdjustments;
    text: string;
    advancesPx: number[];
    kerning: boolean;
    smallCaps: boolean;
};
