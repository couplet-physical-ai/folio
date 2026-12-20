/**
 * Where a header or footer story sits on the page.
 *
 * The painter wraps each story in a box it also uses as a hover and
 * double-click target, and that box's height is deliberately not the story's
 * visual extent (`renderPage.ts`, `interactiveHeaderHeight`). None of that is
 * paint, so none of it is here: what remains is the origin the story's first
 * in-flow line paints at, which is `headerDistance` below the page top and
 * `footerDistance` plus the story's own flow height above the page bottom.
 *
 * The painter clips a story only when it already fits its box, so the clip
 * never removes a glyph and no `clipGroup` is emitted for it.
 */
import type { HeaderFooterContent, Page } from "../../layout-engine/types.js";
import type { BuildContext } from "./buildContext.js";
import type { PageComposer } from "./regions.js";
export type HeaderFooterSection = "header" | "footer";
/** One story the page selected, with the distance that places it. */
export type HeaderFooterLayerStory = {
    readonly section: HeaderFooterSection;
    readonly content: HeaderFooterContent;
    /** Overrides `w:pgMar`'s `w:header` / `w:footer` for this page. */
    readonly distancePx?: number;
};
export type HeaderFooterLayerOptions = {
    readonly composer: PageComposer;
    readonly page: Page;
    /** The header first, then the footer: the order their text paints in. */
    readonly stories: readonly HeaderFooterLayerStory[];
    readonly context: BuildContext;
};
/**
 * The header and footer of one page, painted as a single layer under the main
 * document. Within the layer a picture or text box keeps its own `behindDoc` order against
 * the story text: what either story anchors behind its text first, then each
 * story's text with its in-front pictures. Against the main document the whole
 * layer is behind: the caller paints it before the body's behind-text
 * pictures, so body text, shading and pictures cover any part of a header or
 * footer they overlap.
 */
export declare const paintHeaderFooterLayer: ({ composer, page, stories, context, }: HeaderFooterLayerOptions) => void;
