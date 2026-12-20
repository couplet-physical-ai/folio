/**
 * Floating images lifted out of paragraphs and placed on the page.
 *
 * A floating run stays in its paragraph's run list but paints in a page-level
 * layer, which is why `renderLine` skips it (`renderParagraph.ts:2716`) and
 * `renderPage` re-extracts it. The same split happens here, with one deliberate
 * fix: `renderPage` extracts per fragment, so a paragraph split into two
 * fragments on one page paints its floats twice. Extraction here is keyed on
 * the run, so it cannot.
 */
import type { ImageRun, Page, ParagraphBlock } from "../../layout-engine/types.js";
import { type PageGeometry } from "../../layout-painter/anchoredImagePosition.js";
import type { DisplayPrimitive } from "../types.js";
import type { BuildContext } from "./buildContext.js";
import { type RegionDescriptor } from "./regions.js";
export declare const pageGeometryOf: (page: Page) => PageGeometry;
export type FloatingImagePlacement = {
    readonly run: ImageRun;
    /** `w:wrap behind` paints under the body text; everything else paints over it. */
    readonly behindDoc: boolean;
    /** The picture's own region, as an anchored picture in a header has. */
    readonly region: RegionDescriptor;
    readonly primitives: readonly DisplayPrimitive[];
};
export type CollectFloatingImagesOptions = {
    readonly block: ParagraphBlock;
    /** The paragraph fragment's y, page-absolute. */
    readonly fragmentYPx: number;
    readonly geometry: PageGeometry;
    readonly context: BuildContext;
    /** Runs already placed on this page, so a split paragraph cannot double-paint. */
    readonly placed: Set<ImageRun>;
};
export declare const collectFloatingImages: ({ block, fragmentYPx, geometry, context, placed, }: CollectFloatingImagesOptions) => readonly FloatingImagePlacement[];
