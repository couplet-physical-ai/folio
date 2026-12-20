/**
 * What the DOM painter shows for a drawing with no image data.
 *
 * Its marks come from the display list's own `paintPreview`, so the two painters
 * cannot draw a preview differently. An SVG in an `<img>` runs no script and
 * fetches nothing, and every value written here is a number.
 */
import type { PreviewDescriptor } from "../types/document.js";
/** `preview` as an `<img>` source that fills whatever box the image has. */
export declare const previewToSvgDataUrl: (preview: PreviewDescriptor) => string;
/** The source an image paints from: its bytes, or its drawn preview. */
export declare const paintedImageSource: (image: {
    readonly src: string;
    readonly preview?: PreviewDescriptor;
}) => string;
