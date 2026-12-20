import { Result, type TaggedErrorClass } from "better-result";
export type SfntFont = {
    readonly unitsPerEm: number;
    /** hhea ascender/descender/lineGap, in font units; descender is negative. */
    readonly ascender: number;
    readonly descender: number;
    readonly lineGap: number;
    /** OS/2 sCapHeight and sxHeight when version >= 2, else derived from glyph bounds. */
    readonly capHeight: number;
    readonly xHeight: number;
    /** post table italicAngle, degrees, negative for forward slant. */
    readonly italicAngle: number;
    /** head glyph bounding box: [xMin, yMin, xMax, yMax] in font units. */
    readonly bbox: readonly [number, number, number, number];
    readonly postScriptName: string;
    /** true when outlines live in a `CFF ` table rather than `glyf`. */
    readonly isCff: boolean;
    readonly numGlyphs: number;
    /** OS/2 fsType embedding permission bits, for the caller to police. */
    readonly fsType: number;
    /** The decoded sfnt bytes this font was parsed from. */
    readonly bytes: Uint8Array;
    /** Best-available cmap lookup. Returns 0 (.notdef) when unmapped. */
    readonly glyphIdFor: (codePoint: number) => number;
    /** hmtx advance in font units. Clamped to the last entry, per spec. */
    readonly advanceWidthFor: (glyphId: number) => number;
    /**
     * Ink bounding box of one glyph in font units, or null when the glyph is
     * empty (a space) or has no outline this reader can measure.
     *
     * This is what a canvas backend reports as `actualBoundingBox*`, and it is
     * not the hhea metrics: a headless measure provider needs the ink extent to
     * place baselines the way canvas does.
     */
    readonly glyphBoundsFor: (glyphId: number) => SfntGlyphBounds | null;
};
/** Ink extent of a single glyph, in font units. */
export type SfntGlyphBounds = {
    readonly xMin: number;
    readonly yMin: number;
    readonly xMax: number;
    readonly yMax: number;
};
declare const SfntParseErrorBase: TaggedErrorClass<"SfntParseError">;
export declare class SfntParseError extends SfntParseErrorBase<{
    message: string;
}> {
}
export declare const parseSfnt: (bytes: Uint8Array) => Result<SfntFont, SfntParseError>;
export {};
