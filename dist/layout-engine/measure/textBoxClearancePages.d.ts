import type { FlowBlock, Layout, Measure, ParagraphMeasure } from "../types.js";
type BlockId = FlowBlock["id"];
export type TextBoxClearancePageStarts = ReadonlyMap<BlockId, readonly BlockId[]>;
export declare function recordTextBoxClearance(measure: ParagraphMeasure, textBoxIds: readonly BlockId[]): void;
export declare function markTextBoxClearancePageStart(measure: ParagraphMeasure, sources: readonly BlockId[]): ParagraphMeasure;
export declare const textBoxClearancePageSources: (measure: Measure) => readonly import("../index.js").BlockId[] | undefined;
type FloatingWrapResult = {
    measures: Measure[];
    layout: Layout;
};
type SettleTextBoxClearanceOptions = {
    blocks: readonly FlowBlock[];
    settle: (pageStarts?: TextBoxClearancePageStarts) => FloatingWrapResult;
};
/** Re-measure page openings without clearance from a box on a previous page. */
export declare function settleTextBoxClearance({ blocks, settle, }: SettleTextBoxClearanceOptions): FloatingWrapResult;
export {};
