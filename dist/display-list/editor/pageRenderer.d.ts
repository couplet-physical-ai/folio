/**
 * Which renderer paints the editor's pages.
 *
 * The names are data rather than a boolean because this is a "which kind"
 * question that has already had two answers and may have a third; a
 * `useDisplayList` flag would have to be migrated the moment it does.
 */
import type { RenderPageOptions } from "../../layout-painter/renderPage.js";
import type { PageFurnitureInputs } from "../build/furniture.js";
export declare const PAGE_RENDERER: {
    /** The painter that has always painted the editor. */
    readonly legacy: "legacy";
    /** Builds the paint IR from the layout and paints the pages from it. */
    readonly displayList: "display-list";
};
export type PageRendererName = (typeof PAGE_RENDERER)[keyof typeof PAGE_RENDERER];
export declare const isPageRendererName: (value: unknown) => value is PageRendererName;
/**
 * Read the display-list producer's furniture inputs out of the render options
 * the pipeline already computed.
 *
 * Both sides describe the same constructs, and the pipeline is the only place
 * that knows how to derive them from a package, so the display-list path reads
 * what the existing path receives rather than deriving them a second time. A
 * second derivation is how the two renderers would come to disagree about
 * which header a page carries.
 */
export declare const displayListFurnitureFrom: (options: RenderPageOptions) => PageFurnitureInputs;
