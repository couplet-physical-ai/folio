/**
 * A header or footer story holds at most half the sheet height. The limit is
 * measured from the story's own first line, so the header and footer
 * distances and the page margins (`w:pgMar`, ECMA-376 §17.6.11) do not move
 * it. The first line that would end past the limit, and every in-flow block
 * after it, takes no height and paints nothing; the body then starts below
 * the last line that fits.
 *
 * A paragraph that loses lines keeps its block, so the objects anchored in it
 * keep their place: anchored objects never size the story. An in-flow table,
 * picture or text box that crosses the limit goes whole.
 */
import type { FlowBlock, Measure } from "../../layout-engine/types.js";
/** The tallest a header or footer story's flow may be on a sheet `pageHeight` tall. */
export declare const headerFooterStoryLimit: (pageHeight: number) => number;
type HeaderFooterStory = {
    /** The story's blocks, as painted. */
    readonly blocks: FlowBlock[];
    /** The blocks as measured, index for index with `blocks`. */
    readonly measuredBlocks: readonly FlowBlock[];
    readonly measures: Measure[];
    /** The flow height each block takes, index for index with `blocks`. */
    readonly flowHeightOf: (block: FlowBlock, measure: Measure) => number;
    readonly pageHeight: number;
};
/**
 * `story` cut to the half-sheet limit: the blocks and measures that still
 * paint, index for index. A story within the limit comes back as it is.
 */
export declare function limitHeaderFooterStory({ blocks, measuredBlocks, measures, flowHeightOf, pageHeight, }: HeaderFooterStory): {
    blocks: FlowBlock[];
    measures: Measure[];
};
export {};
