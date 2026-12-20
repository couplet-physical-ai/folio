/**
 * Whether a revision encloses an inline content control or revises its content.
 *
 * ProseMirror holds a revision as marks on leaves, and an inline control is an
 * `inline*` node rather than a leaf, so `w:ins > w:sdt` (the control was
 * inserted) and `w:sdt > w:ins` (its text was) put the same marks on the same
 * leaves. They resolve differently: rejecting the first takes the control away,
 * rejecting the second empties it (ECMA-376 §17.13.5, §17.5.2). The
 * control's `_docxEnclosingRevisionIds` attr records the first; a revision on
 * the leaves that the attr does not name revises the content.
 *
 * A revision encloses the control while it still covers everything the control
 * holds, which is also when the save leg can write it around the control.
 */
import type { MarkType, Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
export declare const ENCLOSING_REVISION_IDS_ATTR = "_docxEnclosingRevisionIds";
/** The revisions whose element encloses `control`. */
export declare const enclosingRevisionIds: (control: PMNode) => readonly number[];
/** `control`'s attrs with `revisionId` added to its enclosing revisions. */
export declare const withEnclosingRevision: (control: PMNode, revisionId: number) => PMNode["attrs"] | null;
type ResolutionRemovesControlOptions = {
    control: PMNode;
    /** The revision mark type the resolution removes content under. */
    removeType: MarkType | undefined;
    /** Whether the resolution resolves revision `revisionId`. */
    resolves: (revisionId: number) => boolean;
};
/**
 * Whether resolving removes the control itself: a revision that encloses it is
 * resolved in the direction that removes its content, and still covers all of
 * it. Removing only the content leaves the control standing, emptied.
 */
export declare const resolutionRemovesControl: ({ control, removeType, resolves, }: ResolutionRemovesControlOptions) => boolean;
/**
 * `control`'s attrs without the enclosing revisions `resolved` names, or
 * `null` when none of them is: a resolved revision no longer exists, and an id
 * left behind would claim whatever revision is later given that id.
 */
export declare const withoutResolvedEnclosures: (control: PMNode, resolved: (revisionId: number) => boolean) => PMNode["attrs"] | null;
type EncloseWholeControlsOptions = {
    tr: Transaction;
    from: number;
    to: number;
    revisionId: number;
};
/**
 * Record `revisionId` as enclosing every inline control `[from, to]` covers
 * whole, opening and closing token included: the revision removes or adds the
 * control, as deleting or inserting the same range directly would. A control
 * the range covers only the content of is left alone, and its revision stays
 * one over that content.
 */
export declare const encloseWholeControls: ({ tr, from, to, revisionId, }: EncloseWholeControlsOptions) => void;
export {};
