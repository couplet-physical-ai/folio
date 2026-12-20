/**
 * Rotation bounding-box math shared by the layout measurer and the layout
 * painter. Lives in `utils/` (not `layout-painter/`) so the measurer can
 * import it without re-introducing the painter→measurer→painter cycle that
 * `renderUtils.ts` was originally split to avoid.
 *
 * eigenpal #424 (rotation bbox gap 8 follow-up).
 */
import type { ImageRun } from "../layout-engine/types.js";
export type BoundingBox = {
    width: number;
    height: number;
};
export declare function parseRotationDegrees(transform: string | undefined): number;
/** Whether a DrawingML/CSS transform reflects around the vertical centre line. */
export declare function hasHorizontalFlip(transform: string | undefined): boolean;
/** Whether a DrawingML/CSS transform reflects around the horizontal centre line. */
export declare function hasVerticalFlip(transform: string | undefined): boolean;
export declare function rotatedBoundingBox(w: number, h: number, deg: number): BoundingBox;
export declare function inlineImageBoundingBox(run: ImageRun): BoundingBox;
