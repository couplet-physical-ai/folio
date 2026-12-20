/**
 * The document watermark, behind the page's content.
 *
 * Word stores it as a VML shape in a header part; the painter reproduces it
 * with CSS rather than mirroring `v:textpath`, and this reproduces the same
 * result as primitives: a text watermark is one rotated, translucent run
 * centred on the page; a picture watermark is the image scaled to fit a
 * fraction of the page and washed out.
 *
 * A picture watermark needs its bytes. The relationship id → asset mapping
 * belongs to the package layer, so a caller that cannot resolve it hands over
 * no source and the watermark is reported rather than dropped: a page missing
 * its watermark and a page that never had one must not look alike.
 */
import type { DocumentFontFacts } from "../../fonts/documentFontFacts.js";
import type { Page } from "../../layout-engine/types.js";
import type { Watermark } from "../../types/document.js";
import type { DisplayPrimitive } from "../types.js";
import type { BuildContext } from "./buildContext.js";
export type WatermarkPaintOptions = {
    embeddedFontFamilyMap?: ReadonlyMap<string, string> | undefined;
    documentFontFacts?: DocumentFontFacts | undefined;
    readonly page: Page;
    readonly watermark: Watermark;
    /** Resolved `data:` source for a picture watermark; absent means unresolved. */
    readonly imageSrc?: string;
    readonly context: BuildContext;
};
export declare const paintWatermark: ({ page, watermark, imageSrc, context, embeddedFontFamilyMap, documentFontFacts, }: WatermarkPaintOptions) => readonly DisplayPrimitive[];
