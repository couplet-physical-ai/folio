/**
 * The arithmetic that turns raw glyph advances into measured widths.
 *
 * Text transform, per-script font selection, letter spacing and horizontal
 * scale are the same calculation whoever supplies the advances: a canvas, a
 * parsed font, a shaper. Only the advance source differs. Keeping the
 * calculation here and parameterizing the source means a second measurement
 * backend can disagree with the canvas one about a glyph's width (which the
 * differential tests measure) but cannot disagree about where letter spacing
 * goes or which font a CJK code point takes.
 *
 * Pure: no canvas, no DOM, no caching.
 */
import type { ScriptClass } from "../../utils/scriptSegments.js";
import type { FontMetrics, FontStyle, RunMeasurement } from "./measureTypes.js";
/**
 * Raw advance of `text` in `style`, with no letter spacing, no horizontal
 * scale and no text transform applied: those are this module's job.
 */
export type GlyphAdvanceFn = (text: string, style: FontStyle) => number;
/**
 * Advances for a whole string, one per code point, from a backend that shapes.
 *
 * Separate from {@link GlyphAdvanceFn} because a shaped run has no per-code-point
 * width to ask for: two letters that ligate have one advance between them, and
 * a letter's width depends on the neighbours it joins to. A backend that can
 * answer for the string as a whole supplies this; one that cannot leaves it out
 * and every code point is measured alone.
 */
export type GlyphAdvancesFn = (text: string, style: FontStyle) => readonly number[];
export declare const applyMeasurementTextTransform: (text: string, style: FontStyle) => string;
/** Resolve the independent font/style slot a script segment selects. */
export declare const scriptStyle: (style: FontStyle, script: ScriptClass) => FontStyle;
/**
 * Keep only the properties that change a glyph's advance, so a per-script
 * segment takes the single-font path: letter spacing and horizontal scale are
 * applied once over the whole string, never per segment.
 */
export declare const glyphAdvanceStyle: (style: FontStyle) => FontStyle;
type ComposeTextWidthOptions = {
    readonly text: string;
    readonly style: FontStyle;
    readonly advanceOf: GlyphAdvanceFn;
};
/**
 * Width of a string: the advance width used for line breaking, never the
 * painted (ink) extent, which includes overhang a break decision must ignore.
 */
export declare const composeTextWidth: ({ text, style: source, advanceOf, }: ComposeTextWidthOptions) => number;
type ComposeRunMeasurementOptions = {
    readonly text: string;
    readonly style: FontStyle;
    readonly metrics: FontMetrics;
    readonly advanceOf: GlyphAdvanceFn;
    /**
     * Used for the stretches of text whose glyphs shaping chooses. Absent when
     * the backend has no shaper, which leaves those stretches measured one code
     * point at a time: visibly wrong for the script, and the reason a document
     * that contains one resolves a shaper before it is laid out.
     */
    readonly advancesOf?: GlyphAdvancesFn | undefined;
};
/**
 * Per-code-point advances for click positioning.
 *
 * Iterates whole code points so an astral ideograph takes the East-Asian font
 * and gets a real width, while `charWidths` stays one entry per UTF-16 unit
 * (the trailing unit of a surrogate pair carries 0) so it keeps aligning with
 * ProseMirror offsets. The total differs from {@link composeTextWidth} for a
 * kerned or ligature-forming run, because each code point is measured alone.
 */
export declare const composeRunMeasurement: ({ text, style: source, metrics, advanceOf, advancesOf, }: ComposeRunMeasurementOptions) => RunMeasurement;
export {};
