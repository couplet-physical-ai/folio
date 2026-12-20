/** Zero-width bookmark boundary that preserves its position through ProseMirror edits. */
import type { NodeExtension } from "../types.js";
type BookmarkBoundaryOptions = {
    getInternalClipboardToken?: () => string;
};
/** The node name, for callers asking whether a paragraph holds any content. */
export declare const BOOKMARK_BOUNDARY_NODE_NAME = "bookmarkBoundary";
export declare const BookmarkBoundaryExtension: (options?: Partial<BookmarkBoundaryOptions> | undefined) => NodeExtension;
export {};
