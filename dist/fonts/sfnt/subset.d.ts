import { Result, type TaggedErrorClass } from "better-result";
import type { SfntFont } from "./parse.js";
declare const SubsetErrorBase: TaggedErrorClass<"SubsetError">;
export declare class SubsetError extends SubsetErrorBase<{
    message: string;
}> {
}
export type TrueTypeSubset = {
    /** Subset sfnt bytes. */
    readonly bytes: Uint8Array;
    /** Old glyph id -> new glyph id. Always maps 0 -> 0. */
    readonly glyphIdMap: ReadonlyMap<number, number>;
};
/**
 * Build a `glyf`-flavoured subset containing `glyphIds` plus the components
 * they reference transitively, plus .notdef.
 */
export declare const subsetTrueType: (font: SfntFont, glyphIds: ReadonlySet<number>) => Result<TrueTypeSubset, SubsetError>;
export {};
