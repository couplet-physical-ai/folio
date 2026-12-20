/**
 * The comment threads an editor host keeps beside the editor, written into the
 * document it saves or hands out.
 *
 * Hosts keep the threads (text, author, replies, resolution) in their own
 * list, which comment edits change without touching the ProseMirror
 * document. A document built from the editor carries the threads it was
 * loaded with, so every host writes its list in through this one rule.
 */
import type { Comment } from "../types/content.js";
import type { Document } from "../types/document.js";
export declare function getCommentParentId(comment: Comment): number | null | undefined;
/**
 * The comments whose reply chain reaches a top-level comment.
 *
 * Every top-level comment is kept, whether or not its anchor survives:
 * documents without reply-thread metadata deliver replies as top-level
 * comments, and dropping unanchored ones would drop those replies. Replies
 * whose parent chain does not reach a kept top-level comment are dropped.
 */
export declare function pruneOrphanedComments(comments: readonly Comment[], _referencedIds?: ReadonlySet<number>): Comment[];
export type HostCommentThreadsOptions = {
    /**
     * The comment ids the editor's own document anchors, or `null` when the
     * host has no editor document. A thread anchored there that the document
     * being saved leaves out (a comment a pending suggestion proposes, which
     * the save holds back with the suggestion) is left out with its replies:
     * a saved thread without its anchor is a stray card on reopening.
     */
    anchoredInEditor: ReadonlySet<number> | null;
};
/**
 * `document` with its body's comment threads replaced by the host's. The body
 * and package are copied, so the document passed in is left as it was.
 */
export declare function withHostCommentThreads(document: Document, comments: readonly Comment[], { anchoredInEditor }: HostCommentThreadsOptions): Document;
