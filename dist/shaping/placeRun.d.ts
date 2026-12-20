/**
 * Placement: shaped glyphs in the units the rest of folio works in.
 *
 * The shaper answers in font design units and byte offsets. Both consumers want
 * the same answer in CSS pixels and code-point indices, and they must want it
 * from the same code: a measurer that scaled one way and a painter that scaled
 * another would lay out and paint two different pages.
 */
import { type Shaper, type ShapingDirection } from "./shaper.js";
/**
 * One glyph, placed. Advances and offsets are in CSS pixels at the run's size;
 * the glyph id belongs to the face that was shaped, not to any subset of it.
 */
export type PlacedGlyph = {
    readonly glyphId: number;
    /**
     * Index into the run's code points of the cluster this glyph belongs to.
     * Several glyphs share it when a cluster shapes to more than one glyph, and
     * one glyph carries it for every code point of a ligature.
     */
    readonly clusterIndex: number;
    readonly xAdvancePx: number;
    readonly xOffsetPx: number;
    readonly yOffsetPx: number;
};
export type PlaceRunOptions = {
    readonly shaper: Shaper;
    /** sfnt bytes of the binary that covers this text. */
    readonly font: Uint8Array;
    readonly text: string;
    readonly fontSizePx: number;
    /** Omitted means: from the text's own script. */
    readonly direction?: ShapingDirection;
    /** Requested `wght` axis coordinate for variable faces (e.g. 400 or 700). */
    readonly weight?: number;
};
/** Whether a run's glyphs can be chosen from its code points alone. */
export declare const needsShaping: (text: string) => boolean;
export declare const isMirroredIn: (text: string, direction: ShapingDirection) => boolean;
export declare const directionOf: (text: string) => ShapingDirection;
/**
 * Shape and place one run against one binary.
 *
 * The text must be served by the face's bytes throughout: a run split across
 * subsets of a family is placed one segment at a time, because a glyph id only
 * means anything in the binary it came from.
 */
export declare const placeRun: ({ shaper, font, text, fontSizePx, direction, weight, }: PlaceRunOptions) => readonly PlacedGlyph[];
/**
 * The run's advance spread over its code points, one number each.
 *
 * A cluster's whole advance sits on the first code point that produced it and
 * the rest carry zero. Shaping is what decides how many glyphs a cluster
 * becomes, so there is no per-code-point advance to report: two code points
 * that ligated into one glyph have one width between them, and splitting it
 * would invent a boundary the font does not have. The sum is exact, which is
 * what line breaking and every caller downstream reads.
 */
export declare const advancesPerCodePointPx: (glyphs: readonly PlacedGlyph[], codePointCount: number) => readonly number[];
