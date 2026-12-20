import type { FlowBlock, Measure } from "../layout-engine/types.js";
export type DirtyRange = {
    from: number;
    to: number;
};
export type IncrementalMeasureInput = {
    previousBlocks: FlowBlock[];
    previousMeasures: Measure[];
    previousBlockWidths: number[];
    nextBlocks: FlowBlock[];
    nextBlockWidths: number[];
    dirtyRange: DirtyRange;
    measureBlock: (block: FlowBlock, blockWidth: number, blockIndex: number) => Measure;
};
export type IncrementalMeasureResult = {
    measures: Measure[];
    measuredBlockIndexes: number[];
};
export declare function findDirtyBlockIndexes(blocks: FlowBlock[], dirtyRange: DirtyRange): number[];
export declare function tryBuildIncrementalMeasures({ previousBlocks, previousMeasures, previousBlockWidths, nextBlocks, nextBlockWidths, dirtyRange, measureBlock, }: IncrementalMeasureInput): IncrementalMeasureResult | null;
