/**
 * Worker that decodes a TIFF's first image to RGBA, spawned from
 * `tiffConverter.ts` through `new Worker(new URL(...))`. The decoder loads
 * with this worker, so it is fetched only when a document holds a TIFF.
 *
 * Request: `{ tiff: ArrayBuffer, maxPixels: number }`. Reply: a
 * `DecodedTiff`, its pixels transferred, or `null`.
 */
export {};
