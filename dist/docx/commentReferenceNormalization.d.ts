import type { Comment, DocumentBody, Endnote, Footnote, HeaderFooter } from "../types/document.js";
/** The codes this normalisation is reported under, owned here, not at the caller. */
export declare const DANGLING_COMMENT_REFERENCE_WARNING: "dangling-comment-reference";
export declare const UNBALANCED_COMMENT_RANGE_WARNING: "unbalanced-comment-range";
export declare const UNPAIRED_COMMENT_RANGE_BOUNDARY_WARNING: "unpaired-comment-range-boundary";
export declare const DUPLICATE_COMMENT_REFERENCE_WARNING: "duplicate-comment-reference";
export declare const DROPPED_COMMENT_RANGE_WARNING: "dropped-comment-range";
export declare const MISSING_COMMENT_REFERENCE_WARNING: "missing-comment-reference";
type NormalizeCommentReferencesInput = {
    documentBody: DocumentBody;
    comments: readonly Comment[];
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
    footnotes?: readonly Footnote[];
    endnotes?: readonly Endnote[];
};
type NormalizeCommentReferencesResult = {
    removedDanglingReferences: number;
    reanchoredUnbalancedRanges: number;
    /** Boundaries with no partner, dropped because a reference anchors their comment. */
    droppedUnpairedBoundaries: number;
    /** References repeating one their comment already has, dropped. */
    droppedDuplicateReferences: number;
    /** Full ranges after a comment's first, dropped: a comment holds one range. */
    droppedRanges: DroppedCommentRange[];
    /** References added after a kept range that no reference named. */
    completedReferences: number;
};
/** A comment's later full range, dropped, and the text it covered. */
export type DroppedCommentRange = {
    id: number;
    text: string;
};
export declare const normalizeCommentReferences: ({ documentBody, comments, headers, footers, footnotes, endnotes, }: NormalizeCommentReferencesInput) => NormalizeCommentReferencesResult;
export {};
