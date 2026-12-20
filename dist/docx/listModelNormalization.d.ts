/** Canonical edits retain authored fields; list rendering follows the current numbering. */
import { type DocumentOp, type OpStory } from "@stll/docx-core/ops";
import type { BlockContent, Document } from "../types/document.js";
import { type ComputeListMarkerOptions, type ListCounterAdvance } from "./listMarkerComputation.js";
type CanonicalListNormalization = {
    document: Document;
    inverse: DocumentOp[];
};
/** The package fields a block's normalization reads; the rest of it is never read. */
type ListNormalizationPackageInputs = Pick<Document["package"], "styles" | "numbering">;
/**
 * Normalized blocks kept across the normalizations of one session.
 *
 * Normalizing a block reads the block, the package's styles and numbering,
 * and the list counters the blocks before it advanced. A block an edit left
 * the same object, with the same kept facts and snapshot registration, that
 * normalized to itself before, normalizes to itself again from the same
 * counters. So a story is normalized again from its first changed block,
 * with the counters the earlier run had there, and after its last changed
 * block only while the counters differ from those the earlier run had at
 * the same block.
 */
export declare class ListNormalizationCache {
    private inputs;
    private runs;
    private readonly normalized;
    private readonly spacing;
    constructor({ checkpointSpacing, }?: {
        checkpointSpacing?: number;
    });
    /** Start over when the package inputs are not the ones the kept runs read. */
    use(inputs: ListNormalizationPackageInputs): void;
    /** How many blocks of `story` its latest normalization normalized. */
    normalizedBlocks(story: OpStory): number;
    /**
     * The blocks of one story normalized, from `counters` as a fresh story
     * starts them: the place of each block that normalized to another one, and
     * that one.
     */
    story(story: OpStory, blocks: readonly BlockContent[], counters: ComputeListMarkerOptions, normalize: (block: BlockContent, observe: (advance: ListCounterAdvance | null) => void) => {
        output: BlockContent;
        settled: boolean;
    }): (readonly [number, BlockContent])[];
    /**
     * Keep each replaced block of `story` as the block the normalized story
     * holds in its place. A container whose paragraphs normalized is rebuilt
     * where the document holds it; the record names that block, so the next
     * normalization reuses it.
     */
    held(story: OpStory, blocks: readonly BlockContent[], replaced: readonly (readonly [number, BlockContent])[]): void;
}
type ListNormalizationOptions = {
    /**
     * Whether to build the operations that undo the normalization. Only an edit
     * session needs them, and they name paragraphs by identity; a save that only
     * writes the normalized document must work on a package whose paragraphs
     * carry none.
     */
    inverse?: "record" | "omit";
    /**
     * Blocks an earlier normalization of the same session left as they were,
     * reused where the counters before them are the same.
     */
    cache?: ListNormalizationCache;
};
export declare const normalizeListModelRendering: (document: Document, { inverse: inverseMode, cache }?: ListNormalizationOptions) => CanonicalListNormalization;
export {};
