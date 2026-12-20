/**
 * Markup view — flow-block addressing stage.
 *
 * A review view other than All Markup lays out the document it reads (see
 * `prosemirror/markupViewProjection.ts`), so `toFlowBlocks` addresses its runs
 * by positions in that projection. Everything downstream of layout (caret,
 * selection, click-to-position, dirty-range remeasure, the painted
 * `data-pm-*` anchors) speaks editor positions, so this stage maps every
 * anchor back to the authored document the editor holds.
 *
 * A text run is one PM position per character. Where the view dropped text
 * inside what is now one run (an accepted deletion between two runs with the
 * same formatting merges them), the run is split at the drop, so each piece
 * keeps that invariant in editor positions: a character the page paints
 * addresses the editor character it shows. Splitting a run into pieces with
 * identical formatting does not change what the measurer sees.
 *
 * Blocks keep the positions of their own nodes; content the view hides lies
 * between two anchors, which caret placement already resolves to the nearest
 * painted boundary.
 */
import type { StepMap } from "prosemirror-transform";
import type { FlowBlock } from "../../layout-engine/types.js";
type PositionRange = {
    from: number;
    to: number;
};
export type MarkupViewFlowOptions = {
    /** Authored (editor) positions to the positions the blocks were built with. */
    positionMap: StepMap;
    /** Ranges, in the blocks' positions, whose paragraphs show a change bar. */
    changeBarRanges: readonly PositionRange[];
};
/**
 * Re-address blocks built from a view projection in editor positions, and mark
 * the paragraphs the view flags with a change bar.
 */
export declare function remapMarkupViewBlocks(blocks: readonly FlowBlock[], { positionMap, changeBarRanges }: MarkupViewFlowOptions): FlowBlock[];
export {};
