/**
 * Image commands
 *
 * Framework-agnostic ProseMirror operations for editing and inserting images,
 * extracted from the React `useImageHandlers` hook. The pure helpers (wrap-mode
 * resolution, transform math, position normalization, size constraint) carry no
 * editor state; the `apply*` operations mutate the node at a known position; and
 * `insertImageFromFile` reads a file and inserts an image node.
 *
 * The adapter keeps only React glue: the dialog open/close state, the file
 * input, and refocusing the editor after each operation.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { EditorView } from "prosemirror-view";
import type { ImageTransform } from "../../types/document.js";
import type { ImageAttrs, ImagePositionAttrs } from "../schema/nodes.js";
export type ImagePositionInput = {
    horizontal?: {
        relativeTo?: string;
        posOffset?: number;
        align?: string;
    };
    vertical?: {
        relativeTo?: string;
        posOffset?: number;
        align?: string;
    };
    distTop?: number;
    distBottom?: number;
    distLeft?: number;
    distRight?: number;
};
export type ImagePropertiesInput = {
    alt?: string;
    borderWidth?: number;
    borderColor?: string;
    borderStyle?: string;
};
export type ImageTransformAction = "rotateCW" | "rotateCCW" | "flipH" | "flipV";
type ResolvedImageWrap = {
    wrapType: NonNullable<ImageAttrs["wrapType"]>;
    displayMode: ImageAttrs["displayMode"];
    cssFloat: ImageAttrs["cssFloat"];
};
/** Map a toolbar wrap selection to the image's wrapType/displayMode/cssFloat, or null when unknown. */
export declare const resolveImageWrap: (wrapType: string) => ResolvedImageWrap | null;
/**
 * The authored transform after applying a rotate/flip action.
 *
 * Every field the action decides is stated: rotating back to zero states zero,
 * un-flipping states `false`. The editor is saying what the drawing is now, and
 * leaving the field absent would hand the decision back to the file.
 */
export declare const computeImageTransform: (current: ImageTransform | undefined, action: ImageTransformAction) => ImageTransform;
export declare const normalizeImageHorizontalPosition: (data: ImagePositionInput["horizontal"]) => ImagePositionAttrs["horizontal"] | undefined;
export declare const normalizeImageVerticalPosition: (data: ImagePositionInput["vertical"]) => ImagePositionAttrs["vertical"] | undefined;
/** Clamp an image's intrinsic size to the page text width, preserving aspect ratio. */
export declare const constrainImageSize: (width: number, height: number) => {
    width: number;
    height: number;
};
/** Change the wrap mode of the image at `pos`. Returns whether it applied. */
export declare const applyImageWrapType: (view: EditorView, pos: number, wrapType: string) => boolean;
/** Rotate or flip the image at `pos`. Returns whether it applied. */
export declare const applyImageTransform: (view: EditorView, pos: number, action: ImageTransformAction) => boolean;
/** Apply position + text-wrap distances to the image at `pos`. Returns whether it applied. */
export declare const applyImagePosition: (view: EditorView, pos: number, data: ImagePositionInput) => boolean;
/** Apply alt text + border properties to the image at `pos`. Returns whether it applied. */
export declare const applyImageProperties: (view: EditorView, pos: number, data: ImagePropertiesInput) => boolean;
/** Whether a picked image file applied, or why it could not be read. */
export type ImageFileOutcome = Result<boolean, ImageFileError>;
/**
 * Read an image file, then insert a constrained inline image node at the
 * current selection. `onInserted` runs after the image is dispatched. Applies
 * nothing when the schema has no image node; a file that fails validation or
 * cannot be read is the error.
 */
export declare const insertImageFromFile: (view: EditorView, file: File, onInserted: () => void) => Promise<ImageFileOutcome>;
/**
 * Read an image file, then make it the picture of the image at `pos`, scaled
 * to fit the box the image had. Applies nothing when the position holds no
 * image that takes direct edits, before or after the file is read; a file
 * that fails validation or cannot be read is the error.
 */
export declare const replaceImageFromFile: (view: EditorView, pos: number, file: File) => Promise<ImageFileOutcome>;
declare const ImageFileErrorBase: TaggedErrorClass<"ImageFileError">;
/** A picked image file that could not be read or decoded. */
export declare class ImageFileError extends ImageFileErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
export {};
