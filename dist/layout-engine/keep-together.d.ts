/**
 * Keep Together Logic - Handle keepNext and keepLines paragraph properties
 *
 * DOCX paragraphs can have keepNext (keep with next paragraph) and keepLines
 * (keep all lines together) properties that affect pagination.
 */
import type { FlowBlock, Measure, ParagraphBlock, TableBlock, TableMeasure } from "./types.js";
/**
 * A chain of paragraphs that Word keeps with following content. This includes
 * explicit keepNext links and a trailing table separator that would otherwise
 * be stranded at the bottom of a page.
 */
export type KeepNextChain = {
    /** Index of the first paragraph in the chain. */
    startIndex: number;
    /** Index of the last keepNext or pass-through empty member. */
    endIndex: number;
    /** All keepNext and pass-through empty paragraph indices in the chain. */
    memberIndices: number[];
    /** Index of the anchor paragraph (first non-keepNext after chain), or -1 if none. */
    anchorIndex: number;
};
/**
 * Pre-scan blocks to find all keepNext chains.
 *
 * A chain starts with a paragraph whose keepNext=true or with an empty
 * separator immediately following a table. It continues through further
 * keepNext paragraphs and structural empty separators. The first visible
 * non-keepNext paragraph is its anchor.
 *
 * Returns a map from chain start index to chain info.
 */
export declare function computeKeepNextChains(blocks: FlowBlock[]): Map<number, KeepNextChain>;
/** A `w:keepNext` group (§17.3.1.15) priced where its first member would go. */
export type KeepNextGroupPlan = {
    /**
     * Flow height from the cursor through the opening of what the group keeps
     * with: see {@link planKeepNextGroup}.
     */
    height: number;
    /**
     * Index of the last member that fits whole in the room, after members that
     * all fit whole, and that may split under its own keeps; -1 when there is
     * none. When the group does not fit, this is the member nearest the overflow
     * that can give its last lines to the next page.
     */
    lastSplittableMember: number;
};
/** What {@link planKeepNextGroup} prices a `w:keepNext` group from. */
export type KeepNextGroupInput = {
    chain: KeepNextChain;
    /** The member the group is priced from: the chain start or a later member. */
    fromIndex: number;
    blocks: FlowBlock[];
    measures: Measure[];
    /** Space placement leaves above the first line of `fromIndex`. */
    lead: number;
    /** Flow height left below the cursor in this column. */
    room: number;
    /** Pricing stops once the group is taller than this; defaults to `room`. */
    limit?: number;
    tableOpeningHeight?: (block: TableBlock, measure: TableMeasure) => number;
};
/**
 * Price a `w:keepNext` group (§17.3.1.15) from one of its members.
 *
 * `w:keepNext` holds the last line of a paragraph on the page where the next
 * paragraph opens. Each member is priced in order:
 *
 * - A member that fits whole in the room keeps its successor's opening beside
 *   it, so pricing continues through the successor.
 * - A member that does not fit whole but may split (see
 *   {@link minimumOpeningLineCount}) splits where the room ends, and its last
 *   lines open the next page with its successor. The group ends at its
 *   shortest opening.
 * - A member that may not split is counted whole.
 *
 * The group ends at the opening of the paragraph after the last member, or of
 * a table: `tableOpeningHeight` gives the part of a table that must start
 * beside the paragraph before it.
 *
 * A paragraph measure's `totalHeight` already includes its own spacing before
 * and after. The group accounts for spacing separately (collapsing each gap to
 * the larger side, as the paginator does), so members contribute only their
 * line advances; otherwise every gap would be counted twice.
 */
export declare function planKeepNextGroup({ chain, fromIndex, blocks, measures, lead, room, limit, tableOpeningHeight, }: KeepNextGroupInput): KeepNextGroupPlan;
/**
 * Lines a `w:keepNext` member gives to the next page so that it opens that
 * page with the rest of its group (compatibility mode 15), or 0.
 *
 * When the group priced from this member does not fit, the member nearest the
 * overflow that fits whole and may split breaks early: two lines go over under
 * `w:widowControl` (§17.3.1.44), otherwise one. A member before it stays
 * whole, and a member after it moves with those lines.
 */
export declare function keepNextTailLineCount(block: ParagraphBlock, index: number, plan: KeepNextGroupPlan, room: number): number;
/**
 * Check if a paragraph has keepLines property (all lines must stay together).
 */
export declare function hasKeepLines(block: FlowBlock): boolean;
/**
 * Check if a paragraph should start on a new page (pageBreakBefore).
 */
export declare function hasPageBreakBefore(block: FlowBlock): boolean;
