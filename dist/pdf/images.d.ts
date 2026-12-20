import { Result, type TaggedErrorClass } from "better-result";
import type { DisplayRasterSource } from "../display-list/types.js";
import { type PdfValue } from "./objects.js";
declare const PdfImageErrorBase: TaggedErrorClass<"PdfImageError">;
export declare class PdfImageError extends PdfImageErrorBase<{
    message: string;
}> {
}
/** A soft mask: one alpha sample per pixel, matching the image's dimensions. */
export type PdfImageAlpha = {
    readonly data: Uint8Array;
    readonly bitsPerComponent: number;
};
export type PdfImageSamples = {
    readonly widthPx: number;
    readonly heightPx: number;
    readonly bitsPerComponent: number;
    readonly colorSpace: PdfValue;
    /** `jpeg` is written as `/DCTDecode`; `raw` is deflated by the writer. */
    readonly encoding: "raw" | "jpeg";
    readonly data: Uint8Array;
    /** Component inversion, for Adobe CMYK JPEGs. */
    readonly decode?: readonly number[];
    readonly alpha?: PdfImageAlpha;
};
/**
 * Largest PNG raster decoded for one image. A PNG's IDAT can compress an
 * empty raster about a thousandfold, so the encoded size says little about
 * the decode: 64 MP of RGBA is 256 MB per raster copy before the alpha split
 * and the re-deflate. Matches the per-image TIFF ceiling at import.
 */
export declare const MAX_PDF_PNG_PIXELS = 64000000;
/**
 * Pixels decoded across every PNG in one PDF. The per-image ceiling bounds a
 * single decode; without a running total many large images still add up.
 */
export declare const MAX_PDF_DOCUMENT_PNG_PIXELS = 256000000;
/**
 * What remains of a document's PNG pixels. Decoding spends from it as it
 * starts, so a raster that fails halfway has paid for the work it took.
 */
export type PngPixelBudget = {
    remainingPixels: number;
};
/**
 * Decode one image for painting. A PNG spends from `budget` whether or not it
 * decodes, and a BMP once its headers hold; JPEG passes through undecoded and spends
 * nothing.
 */
export declare const decodeImage: (source: DisplayRasterSource, budget?: PngPixelBudget) => Result<PdfImageSamples, PdfImageError>;
export {};
