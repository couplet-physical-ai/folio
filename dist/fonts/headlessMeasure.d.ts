/**
 * A `MeasureProvider` that needs no canvas.
 *
 * The layout engine measures through a swappable seam so a server, a CI job or
 * an export can lay out pages without a browser. This backend supplies the
 * seam from parsed font binaries: advances come from `hmtx`, ascent and
 * descent from the ink bounds of `H` and `g` (which is what the canvas backend
 * reads out of `measureText("Hg")`), and the single-line ratio from the same
 * static table the canvas backend uses, so that number cannot differ at all.
 *
 * The arithmetic on top of those advances is shared with the canvas backend
 * through `advanceComposition.ts`. What remains free to differ is the raw
 * advance of a glyph: a canvas applies kerning and ligatures, `hmtx` does not.
 * That residue is measured rather than assumed, by the differential tests
 * beside this file and by the paint-equivalence harness.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { MeasureProvider } from "../layout-engine/measure/measureProvider.js";
import { type Shaper } from "../shaping/shaper.js";
/** One concrete face, as a font source is asked for it. */
export type HeadlessFontRequest = {
    readonly family: string;
    readonly bold: boolean;
    readonly italic: boolean;
    /**
     * Ordered fallback families to try when `family` is unavailable, matching
     * the resolved font stack (including any authored `w:altName` and
     * document font-table class fallbacks).
     */
    readonly fallbacks?: readonly string[];
    /** Optional ISO-15924 script tag to order script-specific glyph fallbacks. */
    readonly script?: string;
};
/**
 * Where face binaries come from. A server reads them from disk, a browser
 * fetches them, a package supplies its own embedded faces; none of that is
 * this module's business.
 *
 * A face is a *list* of binaries rather than one, because a family is
 * routinely shipped split by script: `@fontsource` cuts every family into
 * disjoint `latin`, `latin-ext`, `cyrillic` and `greek` subsets, and a Czech
 * or Polish document needs two of them at once. Returning one binary per face
 * would mean picking a subset per document and painting `.notdef` for
 * everything outside it. The list is in priority order, and a code point is
 * served by the first binary whose `cmap` covers it.
 */
export type HeadlessFontSource = {
    /** Plain sfnt or WOFF binaries, empty when the source has no such face. */
    readonly load: (request: HeadlessFontRequest) => readonly Uint8Array[];
};
/** A face the source could not supply, measured with a stand-in instead. */
export type HeadlessFontSubstitution = {
    readonly requested: HeadlessFontRequest;
    readonly reason: string;
};
declare const HeadlessMeasureErrorBase: TaggedErrorClass<"HeadlessMeasureError">;
export declare class HeadlessMeasureError extends HeadlessMeasureErrorBase<{
    message: string;
}> {
}
export type HeadlessMeasureOptions = {
    /**
     * The shaper to measure shaping scripts with.
     *
     * Omitted, the provider uses whichever shaper has been loaded, which is what
     * the layout entry points resolve once they find a document that needs one.
     * Pass one explicitly to measure against a shaper of your own; pass `null` to
     * measure as if none existed.
     */
    readonly shaper?: Shaper | null;
    /**
     * Optional browser measurement provider to delegate AAT-only faces
     * (`morx`/`kerx`/`trak` without `GSUB`/`GPOS`), where OpenType shaping
     * cannot match the host layout engine.
     */
    readonly browserFallback?: MeasureProvider | null;
};
export type HeadlessMeasureProvider = {
    readonly provider: MeasureProvider;
    /**
     * Faces measured with a stand-in, in first-request order. A caller that
     * ships the result to a user must surface these: a substituted face
     * measures differently, so the pagination is not the authored one.
     */
    readonly substitutions: () => readonly HeadlessFontSubstitution[];
};
/**
 * Build a provider over a font source. The provider is stateful only in its
 * face cache and its substitution log, both scoped to the returned object, so
 * two providers never contaminate each other.
 */
export declare const createHeadlessMeasureProvider: (source: HeadlessFontSource, options?: HeadlessMeasureOptions) => HeadlessMeasureProvider;
/**
 * Install a headless backend as the active provider. An explicit call, never a
 * module side effect, so importing this module cannot silently change how a
 * document measures.
 */
export declare const installHeadlessMeasureProvider: (source: HeadlessFontSource, options?: HeadlessMeasureOptions) => HeadlessMeasureProvider;
/**
 * Refuse to measure when a source cannot supply a face that the document
 * actually uses. Callers that would rather fail than paginate against a
 * stand-in call this after layout.
 */
export declare const assertNoSubstitutions: (headless: HeadlessMeasureProvider) => Result<void, HeadlessMeasureError>;
export {};
