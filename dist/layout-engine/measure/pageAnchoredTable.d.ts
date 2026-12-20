/**
 * Where the flow stood when a page-anchored floating table was placed.
 *
 * Measuring runs before pagination and cannot see a page filling up, so its own
 * page cursor is only right until the first page the text overflows. A table
 * held to the page needs the real cursor: without it the blocks below cannot
 * tell whether they reach the table.
 */
import type { FlowBlock, Layout, Measure, TableFragment } from "../types.js";
/** Page Y of the flow cursor at each page-anchored table. */
export type TableAnchorPageYs = ReadonlyMap<FlowBlock["id"], number>;
export declare const isPageAnchoredTable: (block: FlowBlock) => boolean;
export declare const recordTableAnchorPageY: (fragment: TableFragment, pageY: number) => void;
/** The page Y a table was measured at, before any page was laid out. */
export declare const recordAssumedTableAnchorPageY: (measure: Measure, pageY: number) => void;
type TableAnchorsAgreeOptions = {
    blocks: readonly FlowBlock[];
    measures: readonly Measure[];
    anchorPageYs: TableAnchorPageYs;
};
/** Whether every table was placed where the blocks below it were measured for. */
export declare const tableAnchorsAgree: ({ blocks, measures, anchorPageYs: placed, }: TableAnchorsAgreeOptions) => boolean;
export declare const collectTableAnchorPageYs: (layout: Layout) => TableAnchorPageYs;
export {};
