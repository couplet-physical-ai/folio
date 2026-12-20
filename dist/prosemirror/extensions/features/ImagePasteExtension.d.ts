/**
 * Image Paste Extension — handles image files pasted from the clipboard
 *
 * When an image file is present on the clipboard, this intercepts the paste,
 * reads the image data, and inserts an image node instead of a file icon.
 */
import type { Extension } from "../types.js";
export declare const ImagePasteExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
