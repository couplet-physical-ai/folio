/**
 * One source identity for matching runs and hyperlinks a revision cut apart.
 * Serialized fragments mint separate identities on reopen. Matching fragments
 * across a revision boundary or revised-only bridge take the earlier identity,
 * so resolution can rejoin them. Every non-identity attribute must match.
 * Adjacent carriers under the same revision state keep their source identities.
 */
import { type Node as PMNode } from "prosemirror-model";
/** Ordered source of truth for source-carrier identities and continuation. */
export type SourceCarrierMarkName = "runIdentity" | "hyperlink";
export declare const SOURCE_CARRIER_MARK_NAMES: readonly ["runIdentity", "hyperlink"];
/** Every source-carrier family uses the same revision-boundary continuation policy. */
export declare const continueSourceCarrierIdentitiesAcrossRevisions: (nodes: readonly PMNode[]) => readonly PMNode[];
/**
 * `blocks`, sibling blocks of one container and everything inside them, with
 * the source carriers a tracked paragraph split cut apart given one identity.
 *
 * A split inside a run or link saves the two halves in two paragraphs, which
 * reopen as two carriers. Rejecting the inserted paragraph mark rejoins the
 * halves, and the editor that made the split still holds one carrier there.
 * A deleted paragraph mark joined two source paragraphs, whose carriers were
 * always separate, so it is not crossed.
 */
export declare const continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks: (blocks: readonly PMNode[]) => readonly PMNode[];
/** One pass of the continuation over a story's top-level blocks. */
export type ContinuedBlocks = {
    blocks: readonly PMNode[];
    continued: readonly PMNode[];
};
/**
 * Kept across passes over one story: the last pass and each container
 * continued inside, so a container a pass left is not walked again.
 */
export declare class CarrierContinuationCache {
    last: ContinuedBlocks | undefined;
    readonly containers: WeakMap<PMNode, PMNode>;
}
/**
 * {@link continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks} over a
 * story's top-level blocks, keeping what the last pass gave the blocks it
 * left. A block's continuation reads only the block and the one continued
 * before it, so the run of blocks from the start that the last pass was given
 * keeps its result, and a block of the run to the end keeps its result once
 * the block before it continued to what it did then.
 */
export declare const continueSourceCarrierIdentitiesKeeping: (blocks: readonly PMNode[], cache: CarrierContinuationCache) => readonly PMNode[];
