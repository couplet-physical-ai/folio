/**
 * A comment range boundary that stands between two blocks.
 *
 * The block-level twin of `commentRangeBoundary`, as `blockBookmarkBoundary`
 * is of `bookmarkBoundary`: `CT_Body`, `CT_Tc` and `CT_SdtContentBlock`
 * declare `w:commentRangeStart` and `w:commentRangeEnd` beside their blocks,
 * and a range that opens beside a content control is written there. The node
 * carries the same marker, read by the same reader, so the two levels cannot
 * describe a comment range differently. The comment's mark still covers the
 * text; the save keeps this node's marker as the range's own start or end.
 */
import type { NodeExtension } from "../types.js";
/** The node name, for callers asking what a block container holds. */
export declare const BLOCK_COMMENT_RANGE_BOUNDARY_NODE_NAME = "blockCommentRangeBoundary";
export declare const BlockCommentRangeBoundaryExtension: () => NodeExtension;
