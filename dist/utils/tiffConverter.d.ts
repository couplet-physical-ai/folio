import { type TiffDecoder } from "./tiffDecode.js";
/**
 * Budget shared by every TIFF in one package. The per-image cap bounds a single
 * decode; without a running total a package of many large TIFFs still adds up.
 * Callers pass what is left of the budget and subtract the pixels each
 * conversion reports.
 */
export declare const MAX_PACKAGE_TIFF_PIXELS = 256000000;
export type TiffDecodingOptions = {
    /**
     * Decode on the calling thread with this decoder instead of in the
     * packaged worker: the module `await import("utif2")` gives, for hosts
     * that cannot load the worker (offline, a Content Security Policy without
     * `worker-src`, a single-file bundle).
     */
    readonly decoder?: TiffDecoder | {
        readonly default: TiffDecoder;
    };
};
/** Set how TIFF images are decoded; each call replaces the previous options. */
export declare const configureTiffDecoding: (options: TiffDecodingOptions) => void;
export type ConvertedTiff = {
    dataUrl: string;
    data: ArrayBuffer;
    /** Pixels decoded, so callers can draw down a package-wide budget. */
    pixels: number;
};
export declare function convertTiffToPngDataUrl(tiffData: ArrayBuffer, maxPixels?: number): Promise<ConvertedTiff | null>;
