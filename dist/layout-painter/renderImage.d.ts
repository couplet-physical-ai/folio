/**
 * Image Renderer
 *
 * Renders image fragments to DOM. Handles:
 * - Inline images
 * - Anchored/floating images with z-index layering
 * - Basic image sizing
 */
import type { ImageBlock, ImageFragment, ImageMeasure } from "../layout-engine/types.js";
import type { RenderContext } from "./renderUtils.js";
/**
 * Structural shape required to apply OOXML per-image visual attributes:
 * `wp:srcRect` crop fractions and `a:alphaModFix` opacity. `ImageRun` and
 * `ImageBlock` both satisfy this, so callers don't need an adapter.
 */
export type ImageVisualAttrs = {
    opacity?: number;
    brightness?: number;
    contrast?: number;
    cropTop?: number;
    cropRight?: number;
    cropBottom?: number;
    cropLeft?: number;
};
export type ImageBorderAttrs = {
    borderWidth?: number;
    borderColor?: string;
    borderStyle?: string;
};
/**
 * Paint image borders carried through the layout model. Folio's PM schema
 * uses `borderStyle` (not upstream's `borderKind`); the painter mirrors the
 * editor DOM serialization while keeping the authored image box size stable.
 */
export declare function applyImageBorder(element: HTMLElement, border: ImageBorderAttrs): void;
/**
 * True when any visual attribute is set. Cheap call-site guard so the no-op
 * common case skips the helper call.
 *
 * IMPORTANT: ProseMirror schema attrs default to `null`, not `undefined`,
 * and a `null` survives `as number | undefined` casts in the layout bridge.
 * Use `!= null` rather than `!== undefined` so default-null opacity / crop
 * fields are not read as `0` (`null < 1` is `true`, `Math.max(0, null)` is
 * `0`) — that bug otherwise hides every plain image behind `opacity: 0`.
 */
export declare function hasImageVisualAttrs(v: ImageVisualAttrs): boolean;
export declare function hasImageCrop(v: ImageVisualAttrs): boolean;
/** Apply non-geometric opacity and luminance effects to an image element. */
export declare function applyImageColorAttrs(img: HTMLImageElement, v: ImageVisualAttrs): void;
/**
 * Apply an OOXML `<a:srcRect>` crop to an `<img>` whose parent already has
 * `overflow: hidden` and is sized to the *visible* (cropped) dimensions
 * (this matches `wp:extent` semantics: the extent is the cropped
 * frame, with `<a:stretch><a:fillRect/>` stretching the cropped source to
 * fill it).
 *
 * Implementation: scale the `<img>` up so the visible region fills the
 * parent, then shift it by the negative crop offsets so only that region
 * remains in view. A naive `clip-path: inset(...)` is wrong here — it would
 * leave the bitmap rendered at full extent size (so the wrong region shows)
 * and only mask the rest, producing a squished image with blank bands.
 *
 * `fw = 1/(1-left-right)` and `fh = 1/(1-top-bottom)` are the inverse
 * remaining-fractions; multiplying by 100% gives the upscaled width/height
 * so the cropped slice exactly covers the parent.
 *
 * Caller should gate with `hasImageVisualAttrs(v)` to avoid the function
 * call for plain images.
 */
export declare function applyImageVisualAttrs(img: HTMLImageElement, v: ImageVisualAttrs): void;
/**
 * Create an inline-block `<span>` wrapper sized to the visible (cropped)
 * dimensions with `overflow: hidden`, then size+scale+shift the `<img>`
 * inside it so only the cropped region of the bitmap is visible. See
 * `applyImageVisualAttrs` for the geometry rationale.
 *
 * Use this for inline runs and block images where the painter does not
 * already provide an overflow-clipped container.
 */
export declare function wrapImageWithCrop(img: HTMLImageElement, v: ImageVisualAttrs, doc: Document, outerStyle: {
    display: "inline-block" | "block";
    widthPx: number;
    heightPx: number;
}): HTMLElement;
/**
 * Options for rendering an image fragment
 */
export type RenderImageFragmentOptions = {
    document?: Document;
};
/**
 * Render an image fragment to DOM
 *
 * @param fragment - The image fragment to render
 * @param block - The full image block
 * @param measure - The image measure
 * @param context - Rendering context
 * @param options - Rendering options
 * @returns The image DOM element
 */
export declare function renderImageFragment(fragment: ImageFragment, block: ImageBlock, _measure: ImageMeasure, _context: RenderContext, options?: RenderImageFragmentOptions): HTMLElement;
