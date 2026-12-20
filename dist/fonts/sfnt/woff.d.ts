import { Result, type TaggedErrorClass } from "better-result";
declare const WoffDecodeErrorBase: TaggedErrorClass<"WoffDecodeError">;
export declare class WoffDecodeError extends WoffDecodeErrorBase<{
    message: string;
}> {
}
export declare const decodeWoff: (bytes: Uint8Array) => Result<Uint8Array, WoffDecodeError>;
/**
 * The entry point a caller with bytes of unknown provenance wants: plain sfnt
 * passes through untouched, WOFF is decoded, WOFF2 is refused by name.
 */
export declare const toSfntBytes: (bytes: Uint8Array) => Result<Uint8Array, WoffDecodeError>;
export {};
