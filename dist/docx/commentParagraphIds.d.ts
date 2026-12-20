import type { Comment } from "../types/document.js";
/** The code this repair is reported under, owned here, not at the caller. */
export declare const REPEATED_COMMENT_PARAGRAPH_ID_WARNING: "repeated-comment-paragraph-id";
type RemintRepeatedCommentParagraphIdsOptions = {
    comments: readonly Comment[];
    /** `word/comments.xml` as the package holds it. */
    commentsXml: string;
    partPath: string;
    /** Every paragraph id the package holds or the parse assigned; minted ids join it. */
    taken: Set<string>;
};
/**
 * Give each comment paragraph whose id an earlier comment paragraph holds a
 * minted one, the first holder keeping it. Answers how many were given one.
 */
export declare const remintRepeatedCommentParagraphIds: ({ comments, commentsXml, partPath, taken, }: RemintRepeatedCommentParagraphIdsOptions) => number;
export {};
