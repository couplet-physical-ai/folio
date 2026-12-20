/**
 * One range per comment id, for a paste or a drop into a ProseMirror session.
 *
 * A slice copied from the document repeats the anchors of the comments it
 * covers: their marks, references and range boundaries. Pasted as they are,
 * a comment would own two ranges. So the anchors of a comment the document
 * already names go in under a fresh id. Once they are placed, they keep it
 * when the session holds that comment's thread and the slice holds some of
 * its range: the paste copies the thread under it, as a paste copies a
 * comment. Otherwise they are left out. Where the paste replaced the source
 * itself, the pasted anchors are the comment's only ones and take its id
 * back. Anchors of a comment the document does not name (a cut pasted back, a
 * paste from elsewhere) go in as they are. Content a paste repeats, into each
 * of several table cells say, is a copy again wherever it stands after the
 * first.
 *
 * A drag may move its source, and whether the source still stands is known
 * once the drop is done: what was dropped is settled where it stands, so a
 * moved comment keeps its id. Plain text takes the comments around it as
 * typing does: it carries none, and extends their ranges.
 */
import { type Node as PMNode, Slice } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { Comment } from "../types/content.js";
import { type PastedRepeat, type PlacedRange } from "./pastePlacement.js";
/** The comments a paste carries, for settling them where they are placed. */
export type PastedComments = {
    /** The comment each fresh id the slice's anchors took stands for. */
    sources: ReadonlyMap<number, number>;
    /** Threads the fresh ids copy, roots before replies. */
    copies: readonly Comment[];
    /** The comments the slice names once settled. */
    named: ReadonlySet<number>;
};
/** What a paste settles its slice against: the session it goes into. */
export type PasteTarget = {
    doc: PMNode;
    /** The session's comment records; `null` when it holds none. */
    records: readonly Comment[] | null;
    /** The comment ids `doc` names through a mark, reference or boundary. */
    named: ReadonlySet<number>;
};
/**
 * Settle the comment anchors a pasted `slice` carries against the session
 * it goes into; see the module comment. What it carries is settled where it
 * is placed, by {@link settlePlacedComments}; `null` when it names none.
 */
export declare const settlePastedComments: (slice: Slice, { doc, records, named }: PasteTarget) => {
    slice: Slice;
    comments: PastedComments | null;
};
type DroppedCommentsOptions = {
    /** Where the dropped content stands in the transaction's document. */
    ranges: readonly PlacedRange[];
    records: readonly Comment[] | null;
    /** The comments to settle; all of them when absent. */
    only?: ReadonlySet<number> | undefined;
};
/**
 * Settle the comment anchors dropped into `transaction`'s document that its
 * comments have standing elsewhere in it too, and return the copied threads
 * to add to the records; `null` when none of them do.
 */
export declare const settleDroppedComments: (transaction: Transaction, { ranges, records, only }: DroppedCommentsOptions) => readonly Comment[] | null;
type PlacedCommentsOptions = {
    comments: PastedComments;
    records: readonly Comment[];
    /** Where the content was placed again, after its first place. */
    repeats: readonly PastedRepeat[];
};
export type PlacedComments = {
    /** The copied threads to add to the records. */
    copies: readonly Comment[];
    /** The comments whose source the paste replaced, and where they stand. */
    kept: {
        ids: ReadonlySet<number>;
        ranges: readonly PlacedRange[];
    };
};
/**
 * Settle the anchors of a paste where `transaction`'s document holds them: a
 * fresh id keeps its copied thread, gives way to the source's id where the
 * source no longer stands, and is left out otherwise; and each repeat takes a
 * copy of its own.
 */
export declare const settlePlacedComments: (transaction: Transaction, { comments, records, repeats }: PlacedCommentsOptions) => PlacedComments;
export {};
