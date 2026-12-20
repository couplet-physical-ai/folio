/**
 * What a measure lays out, as a string a painter can compare.
 *
 * A painter that keeps already painted content while its signature is
 * unchanged must sign the measured lines the content is painted from, not
 * only the placed geometry. Re-measuring after a font face loads can move a
 * line break or change a line width while every fragment keeps its place
 * and size: a fixed-size text box rewraps inside the same box, and a
 * paragraph can break at other characters over the same number of lines.
 */
import type { Fragment, Measure } from "../types.js";
/** The signature of a whole measure, nested content included. */
export declare function measureSignature(measure: Measure): string;
/**
 * The signature of the part of `measure` that `fragment` paints: the lines
 * of a paragraph fragment, the rows of a table fragment (with any repeated
 * header rows), or the whole measure of a text box or an image.
 */
export declare function fragmentMeasureSignature(fragment: Fragment, measure: Measure): string;
