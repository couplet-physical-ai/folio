/**
 * Pure document-reading helpers over a ProseMirror `doc`. These walk a
 * `PMNode` with no `EditorView`, no DOM, and no reviewer instance, so the
 * headless {@link FolioDocxReviewer} and a live React/Vue editor can read the
 * same tracked changes and comment anchors from whichever `doc` they hold.
 *
 * Block ids are resolved through {@link createFolioAIEditSnapshot} so a change
 * or anchor reports the same stable `w14:paraId` / `seq-NNNN` block id the
 * snapshot and apply layers use.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type FolioNodeRevisionKind } from "../prosemirror/revisionCarriers.js";
import type { FolioAIEditSnapshot } from "./types.js";
export type FolioReviewChangeKind = "insertion" | "deletion" | "formatting" | "rowInserted" | "rowDeleted" | "cellInserted" | "cellDeleted" | "cellMerged" | FolioNodeRevisionKind;
/**
 * Runtime census of every tracked-change discriminator the reviewer exposes.
 *
 * The total Record is intentional: adding a new FolioReviewChangeKind without
 * adding it here is a compile-time error. Cross-product persistence tests use
 * this census, so a newly modeled revision cannot silently miss the resolver
 * and serialization matrix.
 */
export declare const FOLIO_REVIEW_CHANGE_KINDS: Readonly<{
    readonly insertion: "insertion";
    readonly deletion: "deletion";
    readonly formatting: "formatting";
    readonly rowInserted: "rowInserted";
    readonly rowDeleted: "rowDeleted";
    readonly cellInserted: "cellInserted";
    readonly cellDeleted: "cellDeleted";
    readonly cellMerged: "cellMerged";
    readonly paragraphMarkInserted: "paragraphMarkInserted";
    readonly paragraphMarkDeleted: "paragraphMarkDeleted";
    readonly paragraphPropertiesChanged: "paragraphPropertiesChanged";
    readonly sectionPropertiesChanged: "sectionPropertiesChanged";
    readonly tablePropertiesChanged: "tablePropertiesChanged";
    readonly tablePropertyExceptionsChanged: "tablePropertyExceptionsChanged";
    readonly rowPropertiesChanged: "rowPropertiesChanged";
    readonly cellPropertiesChanged: "cellPropertiesChanged";
}>;
/** A tracked change discovered in the document body. */
export type FolioReviewChange = {
    /**
     * The tracked-change revision id — the OOXML `w:id` carried on the
     * revision marker. A text replacement produces two changes (a deletion side
     * and an insertion side) with distinct ids.
     */
    id: number;
    type: FolioReviewChangeKind;
    author: string;
    /** ISO date the change was authored, or `null` when the source omitted it. */
    date: string | null;
    /** Affected text, including row or cell content for structural revisions. */
    text: string;
    /**
     * Stable id of the containing body block (Word `w14:paraId` or `seq-NNNN`).
     * `null` when the change sits in a block with no surviving visible text,
     * which has no snapshot block.
     */
    blockId: string | null;
};
/** A tracked change an accept-all or reject-all left pending, and why. */
export type FolioReviewResolutionSkip = {
    /** The change's revision id, as {@link FolioReviewChange.id}. */
    id: number;
    /**
     * `contentControlLock`: resolving it would change the content of a content
     * control whose `w:lock` is `contentLocked` or `sdtContentLocked`, or remove
     * one whose lock is `sdtLocked` or `sdtContentLocked`.
     */
    reason: "contentControlLock";
    message: string;
};
/** What an accept-all or reject-all did. */
export type FolioReviewResolution = {
    /** The ordinary tracked changes it resolved. */
    resolved: number;
    /** The changes it left pending, each as it was. */
    skipped: FolioReviewResolutionSkip[];
    /**
     * Paragraphs the resolution joined into another (a resolved paragraph mark
     * leaves the paragraph after it), each with the paragraph that holds its
     * content now. A host holding a removed id re-anchors on its survivor.
     * Reported by a canonical reviewer; absent when nothing joined.
     */
    absorbedBlocks?: readonly FolioAbsorbedBlock[];
};
/** A paragraph an edit joined into another, and the paragraph it joined. */
export type FolioAbsorbedBlock = {
    /** The removed paragraph's id; it names no block any more. */
    blockId: string;
    /** The paragraph that holds its content now. */
    survivorBlockId: string;
};
/** A comment anchor (the ranged text a comment marks) discovered in the body. */
export type FolioCommentAnchor = {
    commentId: number;
    /** Stable id of the anchored body block, or `null` when the anchor is absent. */
    blockId: string | null;
    /** The document text the comment is anchored to. */
    quote: string;
};
/**
 * Every revision id a model value holds: each tracked record carries its
 * `info`, and a table grid revision its own `id`.
 */
export declare const revisionIdsIn: (value: unknown, ids?: Set<number>) => Set<number>;
/** Shared revision interpreter; a null block map omits unrelated block-id projection. */
export type OwnedRevisionRange = {
    author: string;
    type: FolioReviewChangeKind;
    from: number;
    to: number;
};
/** Read revisions from the exact immutable document that produced a snapshot. */
export declare const getTrackedChangesFromSnapshot: (snapshot: FolioAIEditSnapshot) => FolioReviewChange[];
/**
 * The tracked changes present in the body, read from inline marks and
 * structural node attributes. Adjacent runs sharing a revision wrapper path
 * fold into one entry; interrupted or differently nested wrappers stay separate.
 *
 * A tracked row insertion or deletion marks the row AND every run in its
 * cells, and can mark its cell paragraphs' marks. It is one change, so those
 * marks fold into the row's entry rather than reporting a second time.
 */
export declare const getTrackedChangesFromDoc: (doc: PMNode) => FolioReviewChange[];
export declare const getOwnedRevisionRanges: (doc: PMNode) => OwnedRevisionRange[];
/**
 * The physical revision ids behind each listed change that `ids` name, one
 * group per change. An inline change split by markup is one entry of the
 * change list over several ids, as is a marked row with the run marks it
 * folds, and any of them resolves the whole change. An id no change lists
 * stands alone.
 */
export declare const getTrackedChangeGroupsForIds: (doc: PMNode, ids: readonly number[]) => number[][];
/** Physical members of each listed revision, including repeated display IDs. */
export declare const listedRevisionGroups: (doc: PMNode) => {
    id: number;
    groupIds: number[];
}[];
/**
 * Physical revision ids behind an inline change split by markup, with the
 * property changes that belong to it.
 */
export declare const getTrackedChangeGroupIdsFromDoc: (doc: PMNode, id: number) => number[];
/** @internal Read revision statistics without paying for an unrelated block projection. */
export declare const getTrackedChangeStatsFromDoc: (doc: PMNode) => {
    highestId: number;
    present: boolean;
    ids: readonly number[];
};
/**
 * The comment anchors present in the body, read from the `comment` mark the
 * editor renders. Each entry carries the anchored text and containing block id;
 * ranges for one comment id within the body fold into a single anchor.
 */
export declare const getCommentAnchorsFromDoc: (doc: PMNode) => FolioCommentAnchor[];
/** Range comments with covered editor content outside `blockId`. */
export declare const rangeCommentIdsCoveredOutsideBlock: (doc: PMNode, blockId: string) => ReadonlySet<number>;
