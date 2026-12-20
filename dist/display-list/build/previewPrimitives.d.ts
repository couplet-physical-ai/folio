/**
 * The primitives a preview descriptor draws.
 *
 * A drawing with no image data used to be given one: a megapixel PNG built the
 * moment something was about to paint it, which the DOM backend showed as an
 * `<img>` and the PDF exporter embedded as a bitmap — a photograph of a
 * drawing that is vector geometry.
 *
 * The descriptor already holds rectangles, polygons, and polylines in the
 * drawing's own coordinate space, and each maps to native display-list
 * primitives. The preview is drawn rather than sampled: the extent maps
 * affinely onto the image's box, and no raster exists at any point, so the
 * drawing stays a drawing at any zoom.
 */
import type { PreviewDescriptor } from "../../types/document.js";
import type { DisplayColor, DisplayPrimitive, DisplayRect } from "../types.js";
/** The flat backdrop a preview is drawn on, behind every shape. */
export declare const PREVIEW_BACKGROUND: DisplayColor;
/**
 * The marks a descriptor makes inside `box`, back to front: the backdrop, then
 * each shape in the order the drawing lists them.
 */
export declare const paintPreview: (descriptor: PreviewDescriptor, box: DisplayRect) => readonly DisplayPrimitive[];
