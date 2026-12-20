import type { SectionLayoutConfig } from "../layout-engine/index.js";
import type { SectionStartAdvance } from "../layout-engine/section-breaks.js";
import type { FlowBlock } from "../layout-engine/types.js";
type ComputePerBlockMeasureInput = {
    blocks: FlowBlock[];
    bodyConfig: SectionLayoutConfig;
    finalConfig: SectionLayoutConfig;
};
type PerBlockPhysicalPageGeometry = {
    pageHeights: number[];
    pageWidths: number[];
    marginTops: number[];
    marginLefts: number[];
    marginRights: number[];
    marginBottoms: number[];
};
type PerBlockMeasureInputs = {
    widths: number[];
    /** Authored section top, retained for section-relative text-box semantics. */
    marginTops: number[];
    pageHeights: number[];
    pageWidths: number[];
    marginLefts: number[];
    marginRights: number[];
    marginBottoms: number[];
    /** Absolute page X of the active column's content origin. */
    contentLefts: number[];
    columnIndices: number[];
    columnCounts: number[];
    /** Resolved paginator transition at each section-break block. */
    sectionAdvances: (SectionStartAdvance | undefined)[];
    physicalPageGeometry: PerBlockPhysicalPageGeometry;
};
/**
 * Compute per-block measurement widths by scanning for section breaks.
 * Blocks in multi-column sections must be measured at column width, not full content width.
 *
 * OOXML note: Each section break carries the CURRENT section's properties.
 * Section N's blocks use config from sectionBreak[N].
 * The final section (after all breaks) uses body-level config.
 */
export declare function computePerBlockWidths({ blocks, bodyConfig, finalConfig, }: ComputePerBlockMeasureInput): number[];
export declare function computePerBlockMeasureInputs({ blocks, bodyConfig, finalConfig, }: ComputePerBlockMeasureInput): PerBlockMeasureInputs;
export {};
