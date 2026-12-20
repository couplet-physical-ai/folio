/**
 * Range boundaries rejecting a change keeps from the content it removes.
 *
 * The engine keeps every bookmark and move range boundary of rejected content
 * where that content was and makes their ranges well-formed
 * (`rangeBoundaries.ts` in `@stll/docx-core/ops`); a comment whose whole range
 * was rejected goes with its comment, and accepting removes what a direct
 * deletion would. The editor resolves the same way, through one mapping from
 * every node that carries range boundaries to the engine's boundary items:
 * what it keeps and what it repairs are both read from that mapping, so a
 * kept boundary is always one the repair sees.
 */
import { type Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { ParagraphContent } from "../types/document.js";
import type { TrackedRevisionAncestor } from "./schema/marks.js";
/** A range boundary, as the engine's model writes it. */
type BoundaryItem = Extract<ParagraphContent, {
    type: "bookmarkStart" | "bookmarkEnd" | "commentRangeStart" | "commentRangeEnd" | "moveFromRangeStart" | "moveFromRangeEnd" | "moveToRangeStart" | "moveToRangeEnd";
}>;
/** The marks that say a node is in a revision: its wrappers, in the engine. */
export declare const REVISION_MARK_NAMES: ReadonlySet<string>;
/** The range boundaries `node` carries; none for any other node. */
export declare const rangeBoundaryItemsOf: (node: PMNode) => readonly BoundaryItem[];
/** Range boundary nodes, as the nodes that stand for them between blocks. */
export declare const blockBoundariesOf: (nodes: readonly PMNode[]) => PMNode[];
/** Whether `node` holds a comment's anchor, which only a paragraph holds. */
export declare const carriesCommentAnchor: (node: PMNode) => boolean;
/** Whether `node` is a range boundary standing between blocks. */
export declare const isBlockBoundaryNode: (node: PMNode | null | undefined) => boolean;
/**
 * The inline form of range boundaries between blocks whose paragraph break
 * goes, so they stand between the joined paragraphs' content; `null` when
 * one of `blocks` is not such a boundary.
 */
export declare const inlineBoundariesOf: (blocks: readonly PMNode[]) => PMNode[] | null;
/**
 * What `paragraph` leaves when it goes whole, by the engine's own rule
 * (`paragraphRemains`): every node carrying a boundary or a comment
 * reference, in source order, for the nearest paragraph that stays.
 */
export declare const paragraphRemainsOf: (paragraph: PMNode) => PMNode[];
/**
 * Make every range a rejection kept boundaries of well-formed, by the
 * engine's own plan (`planWellFormedRanges`): `kept` holds the nodes
 * {@link removeResolvedSubtree} kept, found in `tr.doc` as themselves. The plan
 * runs once over every boundary in document order and names each by its
 * place in that list, as the engine names its own, so applying it never
 * reads a position the repair itself moved.
 */
export declare const normalizeKeptRangeBoundaries: (tr: Transaction, kept: ReadonlySet<PMNode>) => void;
declare const removedSubtreeBrand: unique symbol;
/**
 * What stays of a subtree a resolution removes. Only
 * {@link removeResolvedSubtree} makes one, so no resolution can drop content
 * without being handed the boundaries it holds.
 */
export type RemovedSubtree = {
    /** Fresh nodes, in document order, to stand where the subtree was. */
    readonly kept: readonly PMNode[];
    readonly [removedSubtreeBrand]: true;
};
/** What a resolution resolves: the mode, and which revisions it selects. */
export type RevisionSelection = {
    mode: "accept" | "reject";
    resolves: (revisionId: number) => boolean;
};
/** Whether resolving `layer` by `mode` takes its content out. */
export declare const revisionLayerRemovesContent: (layer: TrackedRevisionAncestor, mode: "accept" | "reject") => boolean;
/**
 * Remove `node` and everything in it. Rejecting keeps every range boundary
 * within it, at any depth, as the engine's `removedContentBoundaries` does;
 * accepting keeps none, as a direct deletion does. A kept boundary keeps its
 * own other marks and carries the revisions of where `node` stood
 * ({@link landingMarks}), never one from inside the removed content. Each
 * kept node is a new node, so the range repair can tell it from a boundary
 * that was already standing.
 */
export declare const removeResolvedSubtree: (node: PMNode, selection: RevisionSelection) => RemovedSubtree;
export {};
