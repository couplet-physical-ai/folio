/**
 * Removing inline items from a paragraph, without leaving it in a shape the
 * parse would not produce.
 *
 * Its own module rather than a member of `paragraphTraversal`: restoring the
 * consolidation needs `runConsolidator`, which reaches `paragraphTraversal`
 * again through `paragraphPropertySource`.
 */
import type { InlineContentSlot } from "./paragraphTraversal.js";
/**
 * Positions marked for removal, per inline-content array.
 *
 * Removal shifts every later index in that array, so a normaliser records the
 * positions while it reads and drops them once, after it has finished reading.
 */
export declare class InlineContentRemovals {
    #private;
    mark({ content, index }: Pick<InlineContentSlot, "content" | "index">): void;
    /**
     * Applies every marked removal and answers how many items were dropped.
     *
     * Consolidation is re-run over each array a removal touched, because every
     * inline item that is not a run is a merge boundary: `parseParagraph`
     * consolidated the array while the removed item still stood between its
     * neighbours, so dropping it leaves two runs adjacent that the next parse
     * merges. That is an oscillation rather than a loss, save 1 writes the pair
     * and save 2 writes one run, and it reaches every normaliser that removes an
     * item, not only the one it was found through. Restoring the invariant here
     * makes the parse a fixed point by construction; an array nothing was
     * removed from is not touched.
     */
    apply(): number;
}
