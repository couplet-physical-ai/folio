/**
 * The DOM backend for the display list.
 *
 * Every mark is positioned absolutely from the coordinates the producer
 * already decided. Nothing here re-derives a position from inline flow
 * (`text-align`, `text-indent`, floats, line boxes): a second opinion about
 * where a glyph goes is the divergence the display list exists to remove.
 *
 * A glyph run is one element, and the display list places its origin. Where
 * each glyph lands inside the run is the browser's, because shaping is the
 * only thing that forms a ligature, applies a kern, or picks a cursive
 * letter's initial, medial or final form, and none of those can be recovered
 * from advances alone. The painted extent of a run can therefore differ from
 * its declared extent by the shaper's rounding.
 *
 * That residue is measured rather than assumed. It is small when the list was
 * built by the same engine that paints it, which is the editor's own path, and
 * larger when a list built from font-table advances is painted by a shaper
 * that kerns; the harness reports both and gates only on the first.
 *
 * This module takes a type-only edge to the paint IR and a runtime edge to its
 * companions in `../primitives`, which carry no layout fact. It has no access
 * to the layout engine, so a fact it needs and the display list does not carry
 * has to be added to the contract, where the PDF backend sees it too.
 *
 * `DisplayList.unsupported` is not paint and is not consumed here: the caller
 * surfaces it, because a page missing marks must say so.
 *
 * Object URLs minted for images and embedded fonts outlive this call, one per
 * image and one embedded face for the whole render. A caller that discards a
 * rendered page must release its resources with `releaseDisplayPageResources`
 * before removing the page.
 */
import type { DisplayColor, DisplayFontFace, DisplayImageSource, DisplayList, DisplayPage } from "../types.js";
/**
 * How the backend addresses image and embedded-font bytes: `objectUrl` mints
 * a `blob:` URL where the runtime can (a live page, which revokes them), and
 * `dataUrl` always inlines the bytes (markup that leaves the process, such as
 * a serialized page, where a `blob:` URL would resolve to nothing).
 */
export type DisplayBinaryUrls = "objectUrl" | "dataUrl";
export type RenderDisplayListOptions = {
    /** Document to create elements in. */
    readonly doc: Document;
    /** Page background, painted before any primitive. */
    readonly pageBackground?: DisplayColor;
    /** Defaults to `objectUrl`. */
    readonly binaryUrls?: DisplayBinaryUrls;
};
/**
 * A page's glyph runs and images index tables that live on the list, and an
 * internal link addresses a page by its index in the same list, so rendering
 * one page needs all three passed alongside it.
 */
export type RenderDisplayPageOptions = RenderDisplayListOptions & {
    /** `DisplayList.fonts`. */
    readonly fonts: readonly DisplayFontFace[];
    /** `DisplayList.images`. */
    readonly images: readonly DisplayImageSource[];
    /** The page's index in `DisplayList.pages`, which names its anchor. */
    readonly pageIndex: number;
};
/** Render one page; release its resources before discarding the element. */
export declare const renderDisplayPageToDom: (page: DisplayPage, options: RenderDisplayPageOptions) => HTMLElement;
/** One `div.layout-page` per display page, in page order. Release each page's resources before discarding it. */
export declare const renderDisplayListToDom: (list: DisplayList, options: RenderDisplayListOptions) => HTMLElement[];
