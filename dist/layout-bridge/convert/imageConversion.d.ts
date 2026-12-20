/**
 * Image conversion: inline image runs, block-level image blocks, and the
 * page-size constraint applied to both.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { ImageBlock, ImageRun, RunFormatting } from "../../layout-engine/types.js";
import type { ImageAttrs } from "../../prosemirror/schema/nodes.js";
/**
 * Constrain image dimensions to fit within the page content area.
 * Scales proportionally if height exceeds pageContentHeight.
 */
export declare function constrainImageToPage(width: number, height: number, pageContentHeight: number | undefined): {
    width: number;
    height: number;
};
/**
 * Build an ImageRun from ProseMirror node attrs, applying conditional property assignment
 * to satisfy exactOptionalPropertyTypes.
 */
export declare function buildImageRun(attrs: ImageAttrs, constrained: {
    width: number;
    height: number;
}, pmStart: number, pmEnd: number, trackedChange?: Pick<RunFormatting, "isInsertion" | "isDeletion" | "changeAuthor" | "changeDate" | "changeRevisionId">, forceLayoutInCell?: boolean): ImageRun;
/** A package image whose bytes cannot paint still owns its authored line box. */
export declare const hasRelationshipBackedImageBox: (attrs: ImageAttrs) => boolean;
/**
 * A preview counts as a source: the bytes are not in the attrs, but the
 * display list can produce them without I/O when it interns the descriptor.
 */
export declare const hasPaintableImageSource: (attrs: Pick<ImageAttrs, "src" | "preview">) => boolean;
/**
 * Convert an image node to an ImageBlock.
 */
export declare function convertImage(node: PMNode, startPos: number, pageContentHeight?: number): ImageBlock | undefined;
