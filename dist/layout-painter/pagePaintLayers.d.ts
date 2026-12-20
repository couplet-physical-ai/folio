/**
 * The paint layers of one page, back to front, for every page painter.
 *
 * The header and footer (`w:hdr`, `w:ftr`, ECMA-376 17.10) are one layer under
 * the main document: a picture they anchor is ordered by its own `behindDoc`
 * against the header and footer text only, and the body's text, shading,
 * pictures and note band all paint over the layer. The page painter that walks
 * the layout and the display list producer both paint in this order, so the
 * two cannot come to stack a page differently.
 */
declare const LAYERS_BACK_TO_FRONT: readonly ["background", "backBorder", "watermark", "headerFooter", "body", "frontBorder"];
/**
 * - `background` — The paper colour.
 * - `backBorder` — A `w:pgBorders` border with `w:zOrder="back"`.
 * - `headerFooter` — Header and footer behind-text pictures, then their text and the rest.
 * - `body` — The main document: its behind-text pictures, text, in-front pictures,
 *   column separators and note band.
 * - `frontBorder` — A `w:pgBorders` border with `w:zOrder="front"` (the default).
 */
export type PagePaintLayer = (typeof LAYERS_BACK_TO_FRONT)[number];
export declare const PAGE_PAINT_LAYERS: readonly PagePaintLayer[];
type LayerOtherThanBody = Exclude<PagePaintLayer, "body">;
/** The layers painted before the main document, back to front. */
export declare const PAGE_LAYERS_UNDER_BODY: readonly LayerOtherThanBody[];
/** The layers painted after the main document, back to front. */
export declare const PAGE_LAYERS_OVER_BODY: readonly LayerOtherThanBody[];
/** Append each layer's elements to a fresh page element, back to front. */
export declare function appendPageLayers(pageEl: HTMLElement, elementsByLayer: Partial<Record<PagePaintLayer, readonly HTMLElement[]>>): void;
/**
 * Put one layer element back into a painted page: after every child of its own
 * or an earlier layer, before the first child of a later one. Children that
 * name no layer (a font style sheet, a margin guide) are not ordered by it.
 */
export declare function insertPageLayer(pageEl: HTMLElement, layer: PagePaintLayer, element: HTMLElement): void;
export {};
