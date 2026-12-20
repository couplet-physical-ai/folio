import type { Node as PMNode, ResolvedPos } from "prosemirror-model";
/**
 * Whether the paragraph starting at `at` is the one its container ENDS with,
 * where a paragraph break cannot join into a following paragraph.
 *
 * Added boundaries normally rotate onto a preceding paragraph, so rejecting
 * them joins back into this one. If an occupied boundary or a table prevents
 * rotation, the final inserted paragraph must retain its own revision: the
 * resolver removes the whole paragraph after rejecting its inserted content.
 * A terminal deletion, by contrast, clears without removing the container's
 * required ending. Bodies, table cells, headers, footers, notes and text boxes
 * share these rules.
 *
 * A paragraph before a TABLE is not one of those: the table is a following
 * sibling, so the paragraph does not end anything and carries its own mark
 * like any other.
 */
export declare const paragraphEndsItsContainer: (at: ResolvedPos, paragraphTypeName: string) => boolean;
/** Whether a container ends at the position between its children `at`. */
export declare const containerEndsAt: (at: ResolvedPos, paragraphTypeName: string) => boolean;
/**
 * Every paragraph a container ENDS with in `doc`, with its position.
 *
 * One walk for the whole document: asking the question of each paragraph in
 * turn costs a scan of its siblings each time, which is quadratic in a body
 * whose paragraphs a batch has just filled.
 */
export declare const finalParagraphsOf: (doc: PMNode, paragraphTypeName: string) => {
    position: number;
    node: PMNode;
}[];
type AddedBreakCarrierBeforeOptions = {
    at: ResolvedPos;
    paragraphTypeName: string;
    canCrossTable?: (table: PMNode) => boolean;
};
/**
 * The paragraph an added break can rotate BACK onto from the one at `at`: the
 * paragraph the run of inserted ones was appended after.
 *
 * The walk crosses the inserted paragraphs — their own marks stay where they
 * are, and only which paragraph is left markless changes — and stops at the
 * first one whose mark is free. A table blocks the walk unless the caller
 * authorizes a wholly inserted table: rejecting it removes that barrier too.
 * `null` when there is no carrier: a table the caller cannot cross, a
 * paragraph whose mark the rotation must not overwrite, or a container whose
 * every paragraph is new.
 */
export declare const addedBreakCarrierBefore: ({ at, paragraphTypeName, canCrossTable, }: AddedBreakCarrierBeforeOptions) => {
    position: number;
    node: PMNode;
} | null;
export {};
