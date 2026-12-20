/**
 * Write the attributes of a range marker in schema order.
 *
 * The counterpart of `../markupRangeMarker.ts`: one writer per schema type, so
 * an attribute the model carries cannot be dropped by whichever marker forgot
 * to mention it. Attribute order follows the declaration order of
 * `CT_MarkupRange` → `CT_Bookmark` → `CT_MoveBookmark`.
 */
import type { CopyOriginAncestorList } from "@stll/docx-core/ops";
import type { BookmarkEnd, BookmarkRangeMarker, BookmarkStart, CommentRangeEnd, CommentRangeStart, MarkupRangeMarker, MoveFromRangeEnd, MoveFromRangeStart, MoveToRangeEnd, MoveToRangeStart } from "../../types/document.js";
export declare const markupRangeAttributes: (marker: MarkupRangeMarker, copyOriginAncestors?: CopyOriginAncestorList) => string[];
export declare const bookmarkRangeAttributes: (marker: BookmarkRangeMarker, copyOriginAncestors?: CopyOriginAncestorList) => string[];
/**
 * One bookmark marker, wherever it stands.
 *
 * The same element is a paragraph child, a block, a child of `w:tr` and a
 * child of `w:tbl`, so the four serializers share one writer: an attribute
 * added to `CT_Bookmark` reaches every level at once.
 */
export declare const serializeBookmarkMarker: (marker: BookmarkStart | BookmarkEnd) => string;
/** `w:author` is required, so it is always written; `w:date` only when known. */
export declare const moveBookmarkAttributes: (marker: MoveFromRangeStart | MoveToRangeStart) => string[];
/**
 * One move range marker, wherever it stands: a paragraph child or a block, so
 * the serializers share one writer as they do for bookmarks.
 */
export declare const serializeMoveRangeMarker: (marker: MoveFromRangeStart | MoveFromRangeEnd | MoveToRangeStart | MoveToRangeEnd) => string;
/**
 * One comment range marker, wherever it stands: a paragraph child or a block,
 * so the serializers share one writer as they do for bookmarks and moves.
 */
export declare const serializeCommentRangeMarker: (marker: CommentRangeStart | CommentRangeEnd) => string;
