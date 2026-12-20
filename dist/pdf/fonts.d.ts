/**
 * Font embedding.
 *
 * Every face the document paints becomes a composite (Type 0) font with
 * `Identity-H` encoding, so a run is written as two-byte glyph ids and the
 * file carries no encoding table to disagree with the font. A face the source
 * cannot supply, or whose licence bits forbid embedding, falls back to a
 * base-14 face and is *reported*: a substitution the caller cannot see is a
 * silently different document.
 *
 * ## A face is not a binary
 *
 * A packaged family arrives cut into disjoint script subsets: one binary
 * carries ASCII, another the Central European letters, and Czech, Slovak or
 * Polish text needs both at once. Each binary is its own sfnt with its own
 * glyph space, so one face becomes one PDF font resource *per binary the
 * document actually uses*, and a code point is served by the first binary
 * whose cmap covers it.
 */
import type { DisplayFontFace } from "../display-list/types.js";
import type { Shaper, ShapingDirection } from "../shaping/shaper.js";
import { type PdfDocument, type PdfRef } from "./objects.js";
import type { PdfUnencodable } from "./writePdf.js";
export type PdfFontSource = {
    /**
     * Every binary that carries part of this face, in priority order. A code
     * point is served by the first binary whose cmap covers it.
     */
    readonly load: (face: DisplayFontFace) => readonly Uint8Array[];
};
export type PdfSubstitution = {
    readonly family: string;
    readonly weight: number;
    readonly italic: boolean;
    readonly reason: string;
};
/** A code point placed in the glyph space of the resource that serves it. */
export type PdfGlyph = {
    /** The PDF font resource this glyph id belongs to. */
    readonly resourceIndex: number;
    readonly glyphId: number;
    /** The width this file declares for the glyph, in 1000ths of an em. */
    readonly widthUnits: number;
};
/**
 * One face, ready to paint. The two branches differ in how a code point
 * reaches the page, so the painter switches on `kind` rather than carrying
 * optional fields that are only valid in one of them.
 */
/** One shaped glyph, in the glyph space of the resource that will paint it. */
export type PlacedPdfGlyph = PdfGlyph & {
    /** Code-point index in the run's text of the cluster this glyph came from. */
    readonly clusterIndex: number;
    readonly xAdvancePx: number;
    readonly xOffsetPx: number;
    readonly yOffsetPx: number;
};
/** A run whose glyphs shaping has to choose, as the collection pass saw it. */
export type ShapedRunRequest = {
    readonly text: string;
    readonly direction: ShapingDirection;
    readonly fontSizePx: number;
};
/** A face embedded as a subset of its own program. */
export type EmbeddedPdfFont = {
    readonly kind: "embedded";
    /** Resource and subset glyph for a code point the collection pass saw. */
    readonly glyphFor: (codePoint: number) => PdfGlyph;
    /**
     * The glyphs shaping chose for a run, in visual order, or `null` when this
     * run was not shaped: no shaper was resolved, or the run is in a script where
     * a code point selects its own glyph.
     */
    readonly placeShapedRun: (request: ShapedRunRequest) => readonly PlacedPdfGlyph[] | null;
};
/** A base-14 stand-in for a face that could not be embedded. */
export type StandardPdfFont = {
    readonly kind: "standard";
    readonly resourceIndex: number;
    /** WinAnsi byte for a code point. */
    readonly byteFor: (codePoint: number) => number;
};
export type PreparedFont = EmbeddedPdfFont | StandardPdfFont;
type PrepareFontsOptions = {
    readonly document: PdfDocument;
    readonly faces: readonly DisplayFontFace[];
    /** Font index to the code points the document paints from that face. */
    readonly usedCodePoints: ReadonlyMap<number, ReadonlySet<number>>;
    /** Font index to the runs whose glyphs shaping has to choose. */
    readonly shapedRuns?: ReadonlyMap<number, readonly ShapedRunRequest[]>;
    /**
     * The shaper, when the document contains a run that needs one. Absent leaves
     * such runs painted one glyph per code point, which the scripts that shape do
     * not read as; the caller resolves a shaper whenever the display list has
     * one, which is what keeps the artifact off the path of a Latin document.
     */
    readonly shaper?: Shaper | null;
    readonly source: PdfFontSource;
};
export type PreparedFonts = {
    readonly byFontIndex: ReadonlyMap<number, PreparedFont>;
    /** Every PDF font resource the pages may name, by resource index. */
    readonly fontRefByResourceIndex: ReadonlyMap<number, PdfRef>;
    readonly substitutions: readonly PdfSubstitution[];
    readonly unencodable: readonly PdfUnencodable[];
};
/**
 * Turns the display list's font table into PDF font objects. A face nothing
 * paints is skipped entirely: an unused face is not a substitution, and
 * embedding it would put bytes in the file no page reads.
 */
export declare const prepareFonts: ({ document, faces, usedCodePoints, shapedRuns, shaper, source, }: PrepareFontsOptions) => PreparedFonts;
export {};
