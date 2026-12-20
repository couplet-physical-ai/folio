/**
 * Uncompressed Windows bitmaps as RGB samples. PDF has no filter for the
 * format, so its rows, padded, bottom-up and blue first, are rewritten.
 */
import { Result, type TaggedErrorClass } from "better-result";
declare const BmpErrorBase: TaggedErrorClass<"BmpError">;
export declare class BmpError extends BmpErrorBase<{
    message: string;
}> {
}
export type BmpPixels = {
    readonly widthPx: number;
    readonly heightPx: number;
    /** Eight bits each of red, green and blue, row by row from the top. */
    readonly rgb: Uint8Array;
};
/** Pixels left to decode, spent before decoding starts. */
export type BmpPixelBudget = {
    remainingPixels: number;
};
export type DecodeBmpLimits = {
    readonly budget: BmpPixelBudget;
    /** The most one picture may have, whatever the budget holds. */
    readonly maxPixels: number;
};
/**
 * Decoded pixels as RGB. A picture that fits spends its pixels from the
 * budget before they are decoded, so one that fails late has still spent them.
 */
export declare const decodeBmp: (bytes: Uint8Array, { budget, maxPixels }: DecodeBmpLimits) => Result<BmpPixels, BmpError>;
export {};
