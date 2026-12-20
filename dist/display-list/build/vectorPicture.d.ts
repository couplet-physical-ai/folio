/**
 * An SVG picture as drawing instructions, for a backend that has no SVG
 * renderer of its own.
 *
 * The pictures are mostly folio's own: grouped shapes, VML shapes and
 * converted metafiles are drawn to SVG at parse. This reads the subset those
 * producers write and refuses any element or attribute outside it, because a
 * picture drawn without part of what its author wrote cannot be told from a
 * right one, and a reported gap can.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { DisplayMatrix, DisplayVectorPicture } from "../types.js";
import type { FontTable } from "./fontTable.js";
import type { ImageTable } from "./imagePrimitives.js";
declare const VectorPictureErrorBase: TaggedErrorClass<"VectorPictureError">;
export declare class VectorPictureError extends VectorPictureErrorBase<{
    message: string;
}> {
}
/** `inner` first, then `outer`: the order nested SVG transforms apply in. */
export declare const composeMatrix: (outer: DisplayMatrix, inner: DisplayMatrix) => DisplayMatrix;
export type ReadVectorPictureOptions = {
    readonly svg: string;
    readonly fonts: FontTable;
    readonly images: ImageTable;
};
/** The marks of an SVG picture, or why they cannot hold it. */
export declare const readVectorPicture: (options: ReadVectorPictureOptions) => Result<DisplayVectorPicture, VectorPictureError>;
export type VectorPictureReader = typeof readVectorPicture;
export {};
