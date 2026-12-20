/**
 * Runtime companions of the paint IR.
 *
 * `types.ts` is pure data by rule, so what a backend needs at runtime lives
 * here instead: the discriminator list a coverage test enumerates, the two
 * colours every producer resolves a theme variable to, the stroke geometry
 * both backends draw from, and the rule that turns a run's advances into a
 * position per code point. A rule two backends must agree on belongs in one
 * module, not in one copy each. Nothing here carries a layout fact, which is
 * why a backend may take a runtime edge to it and not to `types.ts`.
 */
import type { DisplayColor, DisplayGlyphRun, DisplayHitRegion, DisplayPrimitive, DisplayStroke } from "./types.js";
/**
 * Cursive joining, for the backends.
 *
 * A paint module needs a shaping predicate because a backend that places code
 * points independently has to know which ones may not be separated: in Arabic,
 * Syriac, N'Ko and Adlam a letter's glyph depends on its neighbours, so a
 * letter cut into a box of its own paints in isolated form and the word comes
 * apart where a reader sees it. Joining types are Unicode data rather than a
 * layout fact, which is what lets a backend take a runtime edge to them here.
 */
export { hasCursiveLetter, joinsAcrossBoundary } from "../utils/cursiveJoining.js";
/**
 * Whether a code point belongs to a script whose glyphs cannot be chosen from
 * the code point alone: Arabic, Hebrew with marks, the Indic scripts, Thai.
 *
 * A paint module needs this for the same reason it needs the joining
 * predicates: a backend that maps each code point straight to a glyph produces
 * text that is wrong in a way its author can read at a glance, and it has to
 * know when it is about to. Which scripts those are is Unicode data, not a
 * layout fact, which is why it lives here beside the other shared rules.
 */
export { isComplexScriptCodePoint, hasComplexScript, } from "../utils/scriptSegments.js";
type PrimitiveKind = DisplayPrimitive["kind"];
/**
 * Left edge of every code point of a run, as an offset from the run's `xPx`.
 *
 * One implementation for both backends. The ordering rule is prose in
 * `types.ts`, and two backends reading that prose separately is the
 * divergence the display list exists to prevent: a run occupies
 * `[xPx, xPx + sum(advancesPx)]` whichever way it runs, so under `ltr` code
 * point `i` starts at `sum(advancesPx[0..i))` and under `rtl` it ends there,
 * counted back from the run's right edge. A backend adds its own origin: the
 * left edge is where a glyph is placed in either direction, because a glyph
 * advances rightward from its origin whatever the paragraph does.
 */
export declare const glyphCellOffsetsPx: (run: DisplayGlyphRun) => readonly number[];
export declare const DISPLAY_PRIMITIVE_KINDS: readonly PrimitiveKind[];
/**
 * Dash geometry of each stroke pattern, as multiples of the stroke thickness.
 *
 * `null` means the pattern is not a dash: `solid` draws one unbroken line,
 * `double` two parallel lines, `wavy` a periodic curve. Sharing the factors is
 * what keeps a dashed underline in the editor and a dashed underline in the
 * export the same dash: with the pattern name alone, each backend would pick
 * its own period and nobody would notice until the two were laid side by side.
 */
export declare const STROKE_DASH_FACTORS: {
    readonly solid: null;
    readonly dashed: {
        readonly dash: 3;
        readonly gap: 2;
    };
    readonly dotted: {
        readonly dash: 1;
        readonly gap: 1;
    };
    readonly double: null;
    readonly wavy: null;
};
/**
 * Gap between the two lines of a `double` stroke, as a multiple of thickness.
 * Word draws the pair at the authored width with an equal gap between them.
 */
export declare const DOUBLE_STROKE_GAP_FACTOR = 1;
/**
 * Period and peak-to-peak amplitude of a `wavy` stroke, in thicknesses.
 *
 * The amplitude is measured between the centres of the curve at its extremes,
 * so the stroke's own thickness lies outside it: a wavy stroke's total cross
 * extent is `(WAVY_STROKE_AMPLITUDE_FACTOR + 1) * thicknessPx`, centred on the
 * path. Stated because "amplitude" alone leaves each backend to decide whether
 * the thickness is inside or outside, and the two answers differ by a
 * thickness on every wavy underline in the document.
 */
export declare const WAVY_STROKE_PERIOD_FACTOR = 6;
export declare const WAVY_STROKE_AMPLITUDE_FACTOR = 2;
/**
 * The number the PDF backend writes for `value`, so geometry it paints, such
 * as a miter and whether it turns to a bevel, is read from the same points.
 * A signed zero, or a value that rounds to zero from below, is zero: "-0" and
 * "0" are the same point but different bytes.
 */
export declare const pdfQuantized: (value: number) => number;
/**
 * How far a stroke reaches across its path: the band it occupies, centred on
 * the path. A dash pattern stays within the thickness; `double` spans two rules
 * plus the gap between them, and `wavy` the peak-to-peak amplitude plus the
 * thickness the curve itself is drawn with.
 *
 * The DOM backend sizes an element with it and the producer stacks `wavyDouble`
 * with it, so two strokes meant to clear each other are pushed apart by exactly
 * the band the backend then paints.
 */
export declare const strokeCrossExtentPx: (stroke: DisplayStroke) => number;
export declare const BLACK: DisplayColor;
export declare const WHITE: DisplayColor;
/**
 * The kinds of region a click can land in, as a total map over the union: a
 * new kind that is not listed fails to compile, and so does a name that is not
 * a kind.
 */
export declare const HIT_REGION_KINDS: {
    readonly pageContent: "pageContent";
    readonly headerSlot: "headerSlot";
    readonly footerSlot: "footerSlot";
    readonly note: "note";
    readonly paragraph: "paragraph";
    readonly line: "line";
    readonly emptyRun: "emptyRun";
    readonly tab: "tab";
    readonly image: "image";
    readonly table: "table";
    readonly tableRow: "tableRow";
    readonly tableCell: "tableCell";
    readonly textBox: "textBox";
};
/**
 * Walk a region tree with the primitives each level owns directly.
 *
 * A backend that paints structure needs both, interleaved in paint order: the
 * primitives before a child, then the child, then the ones after it. Reading
 * the tree any other way would paint a page in an order the producer did not
 * choose.
 */
export type RegionVisitor = {
    readonly onPrimitive: (primitive: DisplayPrimitive, index: number) => void;
    readonly enter: (region: DisplayHitRegion) => void;
    readonly exit: (region: DisplayHitRegion) => void;
};
export declare const walkRegions: (primitives: readonly DisplayPrimitive[], regions: readonly DisplayHitRegion[], visitor: RegionVisitor) => void;
