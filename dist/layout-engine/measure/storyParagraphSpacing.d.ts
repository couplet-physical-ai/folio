import type { FlowBlock, Measure } from "../types.js";
type CollapseStoryParagraphSpacingOptions = {
    /** The story's blocks as measured. */
    readonly blocks: readonly FlowBlock[];
    /** Their measures, index for index with `blocks`. */
    readonly measures: Measure[];
    /** The height a block takes in the story's flow; zero when it is out of it. */
    readonly flowHeightOf: (block: FlowBlock, measure: Measure) => number;
};
/**
 * The space above the lines of a footnote's block. Its measured height holds
 * the paragraph's spacing, so both painters and the page cuts start its lines
 * below this. A block measured to no height holds none.
 */
export declare const noteSpaceBefore: (block: FlowBlock | undefined, measure: Measure) => number;
/**
 * A header, a footer, a footnote or a note separator stacks its blocks by their
 * measured heights, and a paragraph's height holds its space before and its
 * space after. Two
 * paragraphs in a row share the larger of the spaces between them, as in the
 * body, so the first gives up the part both hold.
 */
export declare const collapseStoryParagraphSpacing: ({ blocks, measures, flowHeightOf, }: CollapseStoryParagraphSpacingOptions) => Measure[];
export {};
