/**
 * The source gaps of one paragraph's logical text, by offset.
 *
 * Each offset of the text (`0` to `text.length`) has one or more gaps: an
 * editor position, relative to the paragraph, that stands for it, the
 * zero-width source ordinal that position names, and the ordinals its seam
 * covers (`first` to `last`). Gaps at one offset keep the order they were
 * added in.
 *
 * Nearly every offset has exactly one gap, so the first gap of each offset is
 * held flat, four integers per offset in one `Int32Array`, and only the rare
 * further gaps (zero-width markers at one offset that several editor positions
 * reach) go to a side map. A paragraph's gaps then cost about sixteen bytes
 * per character, not two arrays and two objects per character; a canonical
 * session keeps them for every paragraph of the story.
 */
/** An editor position (relative to its paragraph) and the source ordinal it names. */
export type CanonicalInlineGap = {
    position: number;
    zeroWidthBefore: number;
};
/** The source ordinals one editor position stands for: from `first` to `last`. */
export type CanonicalSeamExtent = {
    first: number;
    last: number;
};
/** One gap with its seam. */
export type CanonicalGapEntry = CanonicalInlineGap & CanonicalSeamExtent;
export declare class CanonicalInlineGaps {
    /** The first gap of each offset: position, zeroWidthBefore, first, last. */
    private readonly flat;
    /** The second and later gaps of an offset, in the order they were added. */
    private readonly more;
    /** Room for `offsets` offsets (`text.length + 1`), none holding a gap yet. */
    constructor(offsets: number);
    /** How many offsets the table holds: the text's length plus one. */
    get offsets(): number;
    /**
     * Record a gap at `offset`. A gap at an editor position the offset already
     * has widens that gap's seam to the ordinal, and the gap then names the
     * ordinal of the two that is nearer to `preferred()` (asked only then); a
     * tie keeps the earlier one. Returns false when the offset is outside the
     * text.
     */
    add(offset: number, position: number, zeroWidthBefore: number, preferred: () => number): boolean;
    /** Whether some offset has no gap. */
    hasEmptyOffset(): boolean;
    /** The gaps at `offset` with their seams, in order; undefined outside the text. */
    at(offset: number): readonly CanonicalGapEntry[] | undefined;
    /** The first offset with a gap at editor `position`, or -1. */
    offsetOf(position: number): number;
    /** Every offset's gaps, without their seams. */
    toBoundaries(): CanonicalInlineGap[][];
    /** Every offset's seams, parallel to {@link toBoundaries}. */
    toSeams(): CanonicalSeamExtent[][];
}
