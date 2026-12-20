/**
 * A tracked-move range boundary that stands between two blocks.
 *
 * The block-level twin of `moveRangeBoundary`, as `blockBookmarkBoundary` is
 * of `bookmarkBoundary`: `CT_Body`, `CT_Tc` and `CT_SdtContentBlock` declare
 * `w:moveFromRangeStart`/`End` and `w:moveToRangeStart`/`End` beside their
 * paragraphs and tables, and a move whose range opens or closes on whole
 * blocks is written there. The node carries the same marker, read by the same
 * reader, so the two levels cannot describe a move range differently.
 *
 * Position is structure, not an attribute: the node sits between the same two
 * blocks it sat between in the source, and ProseMirror's mapping keeps it
 * there.
 */
import type { NodeExtension } from "../types.js";
type BlockMoveRangeBoundaryOptions = {
    getInternalClipboardToken?: () => string;
};
/** The node name, for callers asking what a block container holds. */
export declare const BLOCK_MOVE_RANGE_BOUNDARY_NODE_NAME = "blockMoveRangeBoundary";
export declare const BlockMoveRangeBoundaryExtension: (options?: Partial<BlockMoveRangeBoundaryOptions> | undefined) => NodeExtension;
export {};
