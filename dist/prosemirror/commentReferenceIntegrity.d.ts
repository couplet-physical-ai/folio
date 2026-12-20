import { type Node as PMNode } from "prosemirror-model";
import { type Step, type StepMap } from "prosemirror-transform";
/**
 * What a document must hold for every comment: exactly one `commentReference`
 * node, after the last position its `comment` mark covers.
 *
 * The reference is the run Word paints the visible comment mark with, so a
 * comment without one is invisible in Word and a duplicate paints the mark
 * twice. Editing cannot be trusted to keep that true — a paste duplicates a
 * reference, deleting the commented text orphans one, and a command that adds
 * a comment mark creates none — so the repair is computed here and applied by
 * the editor extension and shared whole-story revision resolver.
 */
type PositionedReference = {
    position: number;
    /** Node size, so a caller can delete the node without re-reading it. */
    size: number;
};
export type CommentReferenceOccurrence = (PositionedReference & {
    status: "valid";
    commentId: number;
}) | (PositionedReference & {
    status: "malformed";
});
/** Where a comment's mark last covers content, and how far that content runs. */
export type CommentMarkExtent = {
    commentId: number;
    /** Document position just past the last inline node carrying the mark. */
    end: number;
};
export type CommentReferenceRepair = {
    type: "delete";
    position: number;
    size: number;
} | {
    type: "insert";
    position: number;
    commentId: number;
};
type CommentReferenceRepairInput = {
    references: readonly CommentReferenceOccurrence[];
    markExtents: readonly CommentMarkExtent[];
    /** Comments anchored by their reference alone, covering nothing before too. */
    pointIds?: ReadonlySet<number>;
};
export declare const COMMENT_REFERENCE_NODE_NAME = "commentReference";
/**
 * The repairs that make a document total, as positions in the document they
 * were read from. Deletions come first, last-first, so they apply in sequence
 * without mapping; the insertions that follow still carry pre-repair positions
 * and the applier maps them through the transaction.
 */
export declare const planCommentReferenceRepairs: ({ references, markExtents, pointIds, }: CommentReferenceRepairInput) => readonly CommentReferenceRepair[];
type CommentReferenceResolution = {
    doc: PMNode;
    steps: Step[];
    positionMaps: readonly StepMap[];
};
/**
 * Repair `doc`. `previous` is the document it was changed from: only a change
 * can orphan a reference, so what stood alone there still stands.
 */
export declare const resolveCommentReferences: (doc: PMNode, previous?: PMNode) => CommentReferenceResolution | null;
export {};
