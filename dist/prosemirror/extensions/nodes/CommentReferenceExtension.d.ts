/** Zero-width `w:commentReference`: where a comment's visible mark is painted. */
import { COMMENT_REFERENCE_NODE_NAME } from "../../commentReferenceIntegrity.js";
import type { NodeExtension } from "../types.js";
export { COMMENT_REFERENCE_NODE_NAME };
type CommentReferenceOptions = {
    getInternalClipboardToken?: () => string;
};
export declare const CommentReferenceExtension: (options?: Partial<CommentReferenceOptions> | undefined) => NodeExtension;
