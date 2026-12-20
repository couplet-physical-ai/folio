import type { FlowBlock, Layout, Measure, ParagraphMeasure } from "../types.js";
import { type FacingTableOffsets } from "./floatingTablePosition.js";
import { type MeasureBlocksOptions } from "./measureBlocks.js";
import type { FloatingImageZone } from "./measureParagraph.js";
import { type TableAnchorPageYs } from "./pageAnchoredTable.js";
export type RaisedTableWrapInputs = ReadonlyMap<FlowBlock["id"], readonly FloatingImageZone[]>;
export declare const hasSettledRaisedTableWrap: (measure: ParagraphMeasure) => boolean;
type TableWrapInputs = {
    raisedTableWrap: RaisedTableWrapInputs;
    tableAnchorPageYs: TableAnchorPageYs;
    facingTableOffsets: FacingTableOffsets;
};
type SettleTableWrapOptions = {
    blocks: readonly FlowBlock[];
    measures: Measure[];
    layout: (measures: Measure[]) => Layout;
    measure: (inputs: TableWrapInputs) => Measure[];
};
export type FloatingWrapInputs = Pick<MeasureBlocksOptions, "raisedTableWrap" | "textBoxClearancePageStarts" | "facingTableOffsets" | "tableAnchorPageYs">;
type SettleBodyFloatingWrapOptions = Omit<SettleTableWrapOptions, "measure"> & {
    measure: (inputs: FloatingWrapInputs) => Measure[];
};
export declare function settleBodyFloatingWrap({ blocks, measures, layout, measure, }: SettleBodyFloatingWrapOptions): {
    measures: Measure[];
    layout: Layout;
};
export {};
