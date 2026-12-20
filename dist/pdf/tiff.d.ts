/**
 * Strictly bounded reader for uncompressed classic TIFF RGB and straight-alpha
 * RGBA images, converting them to PNG at the headless PDF boundary.
 *
 * Supported subset only:
 * - Classic TIFF (version 42), little-endian ("II") or big-endian ("MM")
 * - Single IFD (`nextIfdOffset === 0`, no `SubIFDs`)
 * - Strip-based storage (`StripOffsets` and `StripByteCounts`, SHORT or LONG)
 * - Uncompressed (`Compression = 1`), no predictor (`Predictor = 1`)
 * - RGB photometric (`PhotometricInterpretation = 2`), chunky (`PlanarConfiguration = 1`)
 * - 8-bit unsigned integer samples (`BitsPerSample` all 8, `SampleFormat` omitted or all 1)
 * - Top-left orientation (`Orientation` omitted or 1)
 * - 3 samples per pixel (RGB) with no `ExtraSamples`, or 4 samples per pixel
 *   (RGBA) with `ExtraSamples = [2]` (unassociated / straight alpha)
 *
 * All structural, tag, strip-bounds, and pixel-budget checks complete before
 * any pixel buffer is allocated.
 */
import { Result, type TaggedErrorClass } from "better-result";
declare const TiffErrorBase: TaggedErrorClass<"TiffError">;
export declare class TiffError extends TiffErrorBase<{
    message: string;
}> {
}
/** Pixels left to decode, spent before pixel allocation starts. */
export type TiffPixelBudget = {
    remainingPixels: number;
};
export type DecodeTiffLimits = {
    readonly budget: TiffPixelBudget;
    /** The most one picture may have, whatever the budget holds. */
    readonly maxPixels: number;
};
export type ConvertedTiffPng = {
    readonly bytes: Uint8Array;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
};
/**
 * Convert an uncompressed classic TIFF RGB or straight-alpha RGBA image into
 * deterministic PNG bytes for the headless PDF pipeline.
 */
export declare const convertTiffToPng: (bytes: Uint8Array, limits: DecodeTiffLimits) => Result<ConvertedTiffPng, TiffError>;
export {};
