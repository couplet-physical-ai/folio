/**
 * Paragraph measurement module
 *
 * Measures paragraph blocks and computes line breaking.
 * Converts runs into measured lines with typography metrics.
 */
import type { FieldTextValues, ParagraphBlock, ParagraphMeasure, TextRun } from "../types.js";
import { type FloatingImageZone } from "./floatingZones.js";
export { clampFloatingWrapMargins } from "./clampFloatingWrapMargins.js";
export type { FloatingImageZone } from "./floatingZones.js";
export { MIN_WRAP_SEGMENT_WIDTH, findClearLineY, } from "./floatingLineClearance.js";
/**
 * Field values of a measure made before any field is evaluated, or of a story
 * whose fields have no evaluated text: every field measures at its cached
 * result.
 */
export declare const NO_FIELD_VALUES: FieldTextValues;
/** No space inserted before any line. */
export declare const NO_LINE_GAPS: ReadonlyMap<number, number>;
/**
 * Options for paragraph measurement
 */
export type MeasureParagraphOptions = {
    /** Floating image exclusion zones that affect line widths */
    floatingZones?: FloatingImageZone[];
    /** Y offset of this paragraph relative to the exclusion zones (default: 0) */
    paragraphYOffset?: number;
    /** Field run `pmStart` -> its evaluated text, so a field measures at its
     *  painted width. A field it does not name measures at its cached result;
     *  a re-measure passes {@link measuredFieldValues} of the measure it
     *  replaces. */
    fieldValues: FieldTextValues;
    /** Header/footer tabs may be authored in the page margin, beyond body width. */
    allowEndTabOverflow?: boolean;
    /** Preserve unbreakable segments during sizing or respect the resulting cell edge during wrapping. */
    widthMode?: "minimum-content" | "intrinsic-cell";
};
/**
 * Measure a paragraph block and compute line breaks
 *
 * @param block - The paragraph block to measure
 * @param maxWidth - Maximum available width for the paragraph
 * @param options - Field values, plus optional floating zones and Y offset
 * @returns ParagraphMeasure with lines and total height, each line carrying
 *   the text its field runs were measured at
 */
export declare function measureParagraph(block: ParagraphBlock, maxWidth: number, options: MeasureParagraphOptions): ParagraphMeasure;
type GappedParagraphOptions = MeasureParagraphOptions & {
    /**
     * Space a slice opening inserted before lines after the first, by line
     * index: each such line starts that much lower and wraps around the
     * floats there.
     */
    readonly lineGaps: ReadonlyMap<number, number>;
};
/**
 * {@link measureParagraph} with the space a table slice opening inserted
 * before its lines, for the cell flow's re-measure only.
 */
export declare function measureGappedParagraph(block: ParagraphBlock, maxWidth: number, options: GappedParagraphOptions): ParagraphMeasure;
/**
 * The field values `measure` of `block` was made with, so a re-measure (at
 * another width, around floats) gives each field the text it was measured at.
 * A `perPage` field stays `perPage` and keeps painting its own page's value.
 */
export declare function measuredFieldValues(block: ParagraphBlock, measure: ParagraphMeasure): FieldTextValues;
/**
 * Get per-character widths for a text run (for click positioning)
 *
 * @param run - The text run to measure
 * @returns Array of character widths
 */
export declare function getRunCharWidths(run: TextRun): number[];
