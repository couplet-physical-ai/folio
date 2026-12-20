/** Hidden boundary for one non-empty tracked-move range. */
import type { NodeExtension } from "../types.js";
type MoveRangeBoundaryOptions = {
    getInternalClipboardToken?: () => string;
};
export declare const MOVE_RANGE_BOUNDARY_NODE_NAME = "moveRangeBoundary";
export declare const MOVE_RANGE_BOUNDARY_DOM_ATTRIBUTE = "data-docx-move-range-boundary";
export declare const MoveRangeBoundaryExtension: (options?: Partial<MoveRangeBoundaryOptions> | undefined) => NodeExtension;
export {};
