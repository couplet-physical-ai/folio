/**
 * Per-document comment ID allocation for live editors and headless reviewers.
 * Loaded and issued IDs stay reserved even when a comment is deleted.
 */
import { type TaggedErrorClass } from "better-result";
import type { EditorView } from "prosemirror-view";
import type { Comment } from "../types/content.js";
/** Sentinel ID for a comment that hasn't been persisted yet (anchored to selection). */
export declare const PENDING_COMMENT_ID = -1;
declare const CommentIdSpaceExhaustedErrorBase: TaggedErrorClass<"CommentIdSpaceExhaustedError">;
export declare class CommentIdSpaceExhaustedError extends CommentIdSpaceExhaustedErrorBase<{
    message: string;
}> {
}
export type CommentIdAllocator = {
    /** Allocate the next unused ID. */
    next(): number;
    /** Reserve a loaded ID and seed above it when possible. */
    seedAbove(id: number): void;
    /** An allocator holding this one's reservations, for a copy of its document. */
    clone(): CommentIdAllocator;
};
/**
 * Comment IDs for one document: seeded from its comments and annotation ids,
 * then never reissued, also after a deletion. Each document holds its own, so
 * an ID depends only on that document and the edits made to it.
 */
export declare const createCommentIdAllocator: () => CommentIdAllocator;
/** Seed from comments, replies, and the document's conservative annotation maximum. */
export declare function seedCommentAllocator(allocator: CommentIdAllocator, comments: Comment[] | undefined, view: Pick<EditorView, "state"> | null): void;
export {};
