/**
 * Create a threaded reply to an existing comment.
 *
 * Produces a new `Comment` whose `parentId` points at the target comment and
 * whose last paragraph carries a fresh `w14:paraId`, and guarantees the parent
 * has a paraId too — the two ids Word uses to link a reply to its thread in
 * `commentsExtended.xml` (`w15:paraId` / `w15:paraIdParent`). The reply's
 * `document.xml` range markers are synthesized at save time by
 * {@link applyReplyThreadMarkers}, so no anchor work is needed here.
 */
import { type CommentIdAllocator } from "../prosemirror/commentIdAllocator.js";
import type { Comment, Document } from "../types/document.js";
export type CreateCommentReplyInput = {
    author: string;
    text: string;
    initials?: string;
    /** ISO date; defaults to now. */
    date?: string;
};
/**
 * Build a reply to `parentCommentId` against an existing comment list and
 * return it, mutating the thread root's last paragraph to guarantee it has a
 * paraId. Does NOT append the reply to `comments` — the caller owns storage
 * (the standalone {@link replyToComment} writes it back to the document model;
 * the headless reviewer keeps its own created-comment list). Returns `null` when
 * the parent comment does not exist, or is malformed (no paragraphs) so it
 * cannot anchor a thread. A reply to a reply re-parents onto the same thread as
 * the target (Word threads are flat: every reply links to the root).
 */
export type CreateReplyOptions = {
    comments: readonly Comment[];
    parentCommentId: number;
    input: CreateCommentReplyInput;
    /**
     * The document's comment ids. The reply's id is the next of them, above
     * every comment in `comments`.
     */
    commentIds: CommentIdAllocator;
};
export declare const createReply: ({ comments, parentCommentId, input, commentIds, }: CreateReplyOptions) => Comment | null;
/**
 * Append a reply to `parentCommentId` in `doc`'s comment list, mutating the
 * document model in place, and return the created reply. Returns `null` when the
 * parent comment does not exist or cannot anchor a thread (see
 * {@link createReply}).
 */
export declare const replyToComment: (doc: Document, parentCommentId: number, input: CreateCommentReplyInput) => Comment | null;
