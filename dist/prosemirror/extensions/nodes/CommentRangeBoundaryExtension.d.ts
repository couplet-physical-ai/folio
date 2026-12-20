import type { NodeExtension } from "../types.js";
type CommentRangeBoundaryOptions = {
    getInternalClipboardToken?: () => string;
};
export declare const COMMENT_RANGE_BOUNDARY_NODE_NAME = "commentRangeBoundary";
export declare const COMMENT_RANGE_BOUNDARY_DOM_ATTRIBUTE = "data-docx-comment-range-boundary";
export declare const CommentRangeBoundaryExtension: (options?: Partial<CommentRangeBoundaryOptions> | undefined) => NodeExtension;
export {};
