import { Result, type TaggedErrorClass } from "better-result";
declare const SfntDirectoryErrorBase: TaggedErrorClass<"SfntDirectoryError">;
/** Four-character table tags this package addresses by name. */
export declare const SFNT_TABLE: {
    readonly cff: "CFF ";
    readonly cmap: "cmap";
    readonly cvt: "cvt ";
    readonly fpgm: "fpgm";
    readonly fvar: "fvar";
    readonly glyf: "glyf";
    readonly gpos: "GPOS";
    readonly gsub: "GSUB";
    readonly head: "head";
    readonly hhea: "hhea";
    readonly hmtx: "hmtx";
    readonly kerx: "kerx";
    readonly loca: "loca";
    readonly maxp: "maxp";
    readonly morx: "morx";
    readonly name: "name";
    readonly os2: "OS/2";
    readonly post: "post";
    readonly prep: "prep";
    readonly trak: "trak";
};
/**
 * sfnt `version` words (the same field WOFF calls `flavor`), plus the
 * container magics that are *not* a bare sfnt and must be reported as such.
 */
export declare const SFNT_VERSION: {
    /** `0x00010000`: TrueType outlines. */
    readonly trueType: 65536;
    /** `true`: the legacy Apple spelling of the same thing. */
    readonly trueMac: 1953658213;
    /** `OTTO`: OpenType with CFF outlines. */
    readonly openTypeCff: 1330926671;
    /** `ttcf`: a font collection, not a single font. */
    readonly collection: 1953784678;
    /** `wOFF`: WOFF 1.0 container. */
    readonly woff: 2001684038;
    /** `wOF2`: WOFF 2.0 container. */
    readonly woff2: 2001684018;
};
/** sfnt header: version, numTables, searchRange, entrySelector, rangeShift. */
export declare const SFNT_HEADER_SIZE = 12;
/** Directory entry: tag, checksum, offset, length. */
export declare const SFNT_DIRECTORY_ENTRY_SIZE = 16;
/** Every table starts on a four-byte boundary and is zero-padded to one. */
export declare const SFNT_TABLE_ALIGNMENT = 4;
/** A structural problem in the container: bad header, or a table out of bounds. */
export declare class SfntDirectoryError extends SfntDirectoryErrorBase<{
    message: string;
}> {
}
/** One entry of the table directory, already bounds-checked against the buffer. */
export type SfntTableRecord = {
    readonly tag: string;
    readonly offset: number;
    readonly length: number;
};
export type SfntDirectory = {
    readonly version: number;
    readonly view: DataView;
    readonly tables: ReadonlyMap<string, SfntTableRecord>;
};
/** Whether `[offset, offset + length)` lies wholly inside `view`. */
export declare const fitsInView: (view: DataView, offset: number, length: number) => boolean;
/** The four-byte tag at `offset`, or `""` when it does not fit. */
export declare const readTag: (view: DataView, offset: number) => string;
/** The leading version word, or `undefined` when the buffer is shorter than it. */
export declare const readSfntVersion: (bytes: Uint8Array) => number | undefined;
/**
 * Reads the table directory, validating every entry against the buffer.
 *
 * The caller is expected to have rejected non-sfnt magics first: a collection
 * or WOFF header parsed as a directory yields nonsense offsets and a much
 * worse error message than the container check gives.
 */
export declare const readSfntDirectory: (bytes: Uint8Array) => Result<SfntDirectory, SfntDirectoryError>;
/**
 * Whether an sfnt binary carries Apple Advanced Typography (AAT) layout tables
 * (`morx`, `kerx`, or `trak`) without OpenType layout tables (`GSUB` or
 * `GPOS`). Such faces cannot be shaped identically by an OpenType-only shaper
 * and should be delegated to browser measurement when available.
 */
export declare const isAatOnlyShapingFont: (bytes: Uint8Array) => boolean;
type LocaOffsetsOptions = {
    readonly view: DataView;
    readonly loca: SfntTableRecord;
    readonly numGlyphs: number;
    /** `head.indexToLocFormat === 1`: offsets are uint32, not uint16 halves. */
    readonly longFormat: boolean;
};
/**
 * The `numGlyphs + 1` glyph offsets from `loca`, or `undefined` when the table
 * is too short or its offsets run backwards (either makes glyph extraction
 * meaningless).
 */
export declare const readLocaOffsets: ({ view, loca, numGlyphs, longFormat, }: LocaOffsetsOptions) => readonly number[] | undefined;
export {};
