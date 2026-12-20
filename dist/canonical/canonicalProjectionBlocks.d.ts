/**
 * A story projection's addresses held per top-level block, so the next
 * projection can keep every block an edit left and walk only the ones it
 * changed.
 *
 * A paragraph's start is kept relative to the top-level node holding it, and
 * the paragraph ids are indexed by block, so the blocks after an edit keep
 * their records: their starts follow from the new block starts and their
 * index entries from the number of blocks the edit added or removed.
 */
import type { Result } from "better-result";
import type { Node as PMNode } from "prosemirror-model";
import { type ParagraphCommentMarkers } from "../docx/commentAnchorIndex.js";
import type { BlockContent, Paragraph } from "../types/document.js";
import type { CanonicalInlineGaps } from "./canonicalInlineGaps.js";
export type ParagraphAddress = {
    blockId: string;
    container: readonly BlockContent[];
    start: number;
    text: string;
    /** Each offset's editor positions and the seams they stand for. */
    gaps: CanonicalInlineGaps;
    node: PMNode;
    source: Paragraph;
};
/** A paragraph's text and the editor positions of each of its offsets. */
export type ParagraphInline = Pick<ParagraphAddress, "text" | "gaps">;
/** A paragraph as the top-level block holding it projects it. */
export type BlockParagraph = {
    blockId: string;
    /** The blocks holding the paragraph, or undefined for the story's own. */
    container: readonly BlockContent[] | undefined;
    /** From the start of the top-level node holding it. */
    offset: number;
    /**
     * The paragraph's text and gaps, worked out on the first call: a
     * projection that opens a story aligns each paragraph's source with its
     * editor node only when the paragraph is first addressed. The message
     * says why the two do not align.
     */
    inline: () => Result<ParagraphInline, string>;
    node: PMNode;
    source: Paragraph;
};
/** What projecting one top-level node found. */
export type ProjectedBlock = {
    /** The node the projection walked. */
    node: PMNode;
    /** The story block at the node's index, which the node was projected from when the projection is reusable. */
    source: BlockContent | undefined;
    paragraphs: readonly BlockParagraph[];
    /** The id of every source paragraph the block holds, addressed or not. */
    sourceIds: readonly string[];
    /** The comment ranges open at the block's start and after it, in their set's order. */
    openBefore: readonly number[];
    openAfter: readonly number[];
};
/** The story-wide facts every paragraph's gaps read. */
export type StoryProjectionFacts = {
    pairedBookmarkIds: ReadonlySet<number>;
    rangedIds: ReadonlySet<number>;
    pointIds: ReadonlySet<number>;
};
/** Where a paragraph id stands: its block, and its paragraph there or -1 when it has no address. */
export type ParagraphSlot = {
    block: number;
    paragraph: number;
};
export declare class ParagraphIdIndex {
    private readonly own;
    private readonly base;
    private readonly depth;
    private constructor();
    /** Every id of `blocks`; an addressed paragraph's slot over an unaddressed one of the same id. */
    static of(blocks: readonly ProjectedBlock[]): ParagraphIdIndex;
    get(id: string): ParagraphSlot | undefined;
    /**
     * This index with its blocks from `start` up to `end` replaced by
     * `window`, the blocks after them moved by the difference. `blocks` is the
     * new projection's every block, read when the index is rebuilt flat.
     */
    replaced({ start, end, removed, window, blocks, }: {
        start: number;
        end: number;
        removed: ReadonlySet<string>;
        window: readonly ProjectedBlock[];
        blocks: readonly ProjectedBlock[];
    }): ParagraphIdIndex;
}
/** Whether two id lists hold the same ids in the same order. */
export declare const sameIdOrder: (left: readonly number[], right: readonly number[]) => boolean;
/**
 * The story-wide facts `blocks` contribute, in document order: each bookmark
 * boundary and its placement, each comment range start and each comment reference. Two runs of
 * blocks contributing the same sequence leave the story's facts as they were
 * when one stands in for the other.
 */
export declare const storyFactContributions: (blocks: readonly BlockContent[], markersOf: ParagraphCommentMarkers) => number[];
