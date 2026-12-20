import { type OpStory } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
type CommentAnchorParagraphOptions = {
    document: Document;
    story: OpStory;
    blockId: string | undefined;
};
/** Resolve the first anchor with this exact paragraph ID spelling. */
export declare const findCommentAnchorParagraph: ({ document, story, blockId, }: CommentAnchorParagraphOptions) => import("@stll/docx-core").Paragraph | undefined;
export {};
