/**
 * Image attr, resize, rotation and drag-move PM commits shared by the React
 * and Vue adapters.
 *
 * The float-vs-inline fork is identical across adapters; only the DOM lookups
 * differ (which `.layout-page-content` the drop landed in; how the inline drop
 * position is hit-tested). Those stay in each adapter, which passes the
 * resolved EMU offsets (float) or drop position (inline) into the pure commits
 * here. Each commit dispatches and returns the PM position the caller should
 * re-select as a NodeSelection (or null on no-op / failure).
 */
import type { Node as PMNode } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";
import { mergeImageAttrs } from "./attrs/index.js";
/** True when the image is floating (anchored) rather than inline. */
export declare function isFloatingImage(node: PMNode): boolean;
/**
 * Resolve the image node at `pmPos`, or null if it isn't an image or is one
 * whose raw XML says more than the model does. Refusing the node leaves the
 * rest of the document editable. A caller may hold `pmPos` across a gesture,
 * a dialog or a file pick, so a position the document has since lost is
 * refused too.
 */
export declare function editableImageAt(view: EditorView, pmPos: number): PMNode | null;
type ImageAttrPatch = Parameters<typeof mergeImageAttrs>[1];
/**
 * Merge `patch` into the attrs of the image at `pmPos`. Returns `pmPos` to
 * re-select, or null if the position holds no image that takes direct edits.
 */
export declare function commitImageAttrs(view: EditorView, pmPos: number, patch: ImageAttrPatch): number | null;
/**
 * Resize commit: set the image node's `width`/`height`. Returns `pmPos` to
 * re-select, or null if the position no longer holds an image.
 */
export declare function commitImageResize(view: EditorView, pmPos: number, newWidth: number, newHeight: number): number | null;
/**
 * Rotation commit: state the image's rotation as `degrees`, keeping its
 * flips. Returns `pmPos` to re-select, or null if the position holds no image
 * that takes direct edits.
 */
export declare function commitImageRotation(view: EditorView, pmPos: number, degrees: number): number | null;
/**
 * Floating drag commit: rewrite the anchor's margin-relative `position`
 * offsets (in EMU) so the image lands at the drop point while staying
 * floating. Returns `pmPos` to re-select, or null on no-op / failure.
 */
export declare function commitImageFloatMove(view: EditorView, pmPos: number, hOffsetEmu: number, vOffsetEmu: number): number | null;
/**
 * Inline drag commit: move the image node to `dropPos` via a delete + insert
 * pair. Returns the PM position to re-select, or null when the drop is a
 * no-op (same slot) or fails.
 */
export declare function commitImageInlineMove(view: EditorView, pmPos: number, dropPos: number): number | null;
export {};
