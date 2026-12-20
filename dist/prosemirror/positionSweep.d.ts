/**
 * Carry many positions through the step maps of one or more transactions in
 * one pass.
 *
 * `Mapping.map` walks every step map for every position, so a plugin that maps
 * each paragraph, or each step's range, through a transaction costs
 * O(positions x steps). That is quadratic on the one-transaction batches that
 * paste, replace-all, accept-all and document compare dispatch.
 *
 * A step map only decides the positions its changed ranges cover; everything
 * after a range moves by that range's size difference, and everything before
 * it stays put. So the positions are kept sorted, and each map is applied
 * once: the covered positions are mapped exactly, by the map itself, and the
 * rest are shifted together. Mapping is monotone for a fixed `assoc`, so the
 * order survives every map and one sorted lane per `assoc` suffices.
 *
 * The answer for each query is what the per-step walk returns:
 * `mapping.slice(from).mapResult(pos, assoc)` through the transaction the
 * query enters in, then `mapResult` through each later one, with
 * `deletedAcross` true when any of those reported it.
 */
import type { Mapping } from "prosemirror-transform";
export type PositionQuery = {
    pos: number;
    assoc: -1 | 1;
    /**
     * Index of the first step map to apply, counting across every mapping
     * passed in order: the position is in the document that step read.
     */
    from: number;
};
export type SweptPosition = {
    pos: number;
    deletedAcross: boolean;
};
/**
 * Map every query through `mappings` (one per transaction, in order), each
 * entering at its own step. O((positions + steps) x log positions) plus the
 * positions a step's changed ranges actually cover, rather than
 * O(positions x steps).
 */
export declare const sweepPositions: (mappings: readonly Mapping[], queries: readonly PositionQuery[]) => SweptPosition[];
