/**
 * Decoding the first image of a TIFF to RGBA, given the decoder.
 *
 * The decoder (`utif2`) is not imported here: the TIFF worker
 * (`tiffDecoder.worker.ts`) imports it, so it loads only where a TIFF is
 * decoded and no editor bundle carries it, and a host may hand one over
 * instead (`configureTiffDecoding`).
 */
import type * as Utif from "utif2";
/** The part of `utif2` that decoding uses; `import("utif2")` satisfies it. */
export type TiffDecoder = Pick<typeof Utif, "decode" | "decodeImage" | "toRGBA8">;
/**
 * The decoder in an imported `utif2` module. It is CommonJS, which bundlers
 * expose either as the namespace itself or as its `default`.
 */
export declare const tiffDecoderOf: (imported: unknown) => TiffDecoder | undefined;
export type DecodedTiff = {
    readonly width: number;
    readonly height: number;
    readonly rgba: Uint8Array;
};
/**
 * The first image of `tiff` as RGBA, or `null` when it has none or declares
 * more than `maxPixels` pixels. Throws what the decoder throws.
 */
export declare const decodeFirstTiffImage: (decoder: TiffDecoder, tiff: ArrayBuffer, maxPixels: number) => DecodedTiff | null;
/** Whether a worker's reply is a decoded image. */
export declare const isDecodedTiff: (value: unknown) => value is DecodedTiff;
