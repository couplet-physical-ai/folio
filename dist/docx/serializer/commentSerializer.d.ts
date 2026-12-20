/**
 * Comment Serializer
 *
 * Serializes Comment[] to OOXML comments.xml format.
 */
import type { Comment } from "../../types/content.js";
import type { Document } from "../../types/document.js";
/** An unrelated body edit must retain unmodelled duplicate comment definitions. */
export declare const canReplayCommentsPart: (document: Document, sourceXml: string) => boolean;
/** An owned empty part survives deletion of its final thread. */
export declare const hasOwnedCommentsPart: (document: Document) => boolean;
/**
 * The ids of comments that need a `commentsExtended.xml` entry. A plain
 * top-level comment set (no reply, no resolved state) yields an empty set, so
 * no part is written. Once any comment is a reply, a reply's parent or carries
 * a resolved state, the part exists and EVERY comment gets its own
 * `w15:commentEx`: a comment without one leaves a reader to infer its thread
 * from its range, so a new comment on the exact range of a thread would read
 * back as a reply in that thread.
 */
export declare function threadedCommentIds(comments: readonly Comment[]): Set<number>;
/**
 * What every comment part is written from: one ordered list of comment ids, and
 * the facts each id carries.
 *
 * `word/comments.xml` and `word/commentsExtended.xml` describe the same
 * comments and have to agree about which is which. They agreed by each walking
 * the `Comment[]` they were handed and pairing entries up by position, so any
 * disagreement about order — one part reordered, the other not — silently moved
 * a comment's thread link, resolved state and paraId onto a different comment.
 * Positions cannot disagree if neither part has one: both walk `order` and look
 * every fact up by `w:id`, the only identity the package itself has.
 */
export type CommentPartPlan = {
    /** The `w:id`s to write, in order, each exactly once. */
    readonly order: readonly number[];
    readonly byId: ReadonlyMap<number, Comment>;
    /** The `w14:paraId` each comment is threaded by, minted where the model had none. */
    readonly threadParaIdById: ReadonlyMap<number, string>;
    /** The comments needing a `commentsExtended.xml` entry (see {@link threadedCommentIds}). */
    readonly threadedIds: ReadonlySet<number>;
};
/**
 * Plan both comment parts from the model, in the model's own order.
 *
 * The order is the document's: the order `word/comments.xml` listed the
 * comments in is the order it is written back in, so a save neither reshuffles
 * a reviewer's threads nor hands the next parse a different `comments[]` than
 * the one it read.
 *
 * Planning also mints the `w14:paraId` a thread needs when the model has none —
 * a comment written in the editor has no Word-authored id, and without one the
 * `commentsExtended.xml` link would be dropped. Minting is deterministic
 * (comment id and text derived) so repeated saves mint the same id, and it
 * happens here rather than at each call site because both parts must see it.
 */
export declare const planCommentParts: (comments: readonly Comment[]) => CommentPartPlan;
/**
 * Serialize a comment plan to comments.xml content. Returns a valid empty
 * `<w:comments/>` document for an empty plan so callers can overwrite an
 * existing `word/comments.xml` part when the editor has removed the last
 * comment — leaving the previous file in place would otherwise re-emit
 * the orphaned comment threads on every save.
 */
export declare function serializeComments({ order, byId }: CommentPartPlan, sourceBindings?: ReadonlyMap<string, string>): string;
/**
 * Serialize `commentsExtended.xml` (`w15:commentsEx`) for reply threading and
 * resolved state, or `null` when no comment needs an entry (see
 * {@link buildCommentExtendedEntries}). This is the part that makes Word render
 * a comment as a REPLY rather than a separate top-level thread.
 */
export declare function serializeCommentsExtended(plan: CommentPartPlan): string | null;
