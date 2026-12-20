import type { FlowBlock, Measure, TableCellMeasure } from "../types.js";
import type { FloatingImageZone } from "./floatingZones.js";
/**
 * Space a slice opening inserted into a cell (`TableGapAnchor`), by block
 * index. The cell flow stacks a block gap into the block's leading spacing;
 * a line gap is already in its paragraph measure as the line's leading skip,
 * and a reader that measures the paragraph again lays it out again there.
 */
export type TableCellGaps = {
    readonly blocks: ReadonlyMap<number, number>;
    /** Before a paragraph's line after its first, by line index. */
    readonly lines: ReadonlyMap<number, ReadonlyMap<number, number>>;
};
/** A cell as measured: no placement has inserted space into it yet. */
export declare const NO_TABLE_CELL_GAPS: TableCellGaps;
/** A cell's measure as a placement lays it out, with the space it inserted. */
export type PlacedTableCellMeasure = TableCellMeasure & {
    readonly gaps: TableCellGaps;
};
export type TableCellBlockPlacement = {
    /**
     * Where the block's slot starts: below any gap a slice opening inserted
     * before it, so what is anchored to the block moves with it.
     */
    top: number;
    contentTop: number;
    contentHeight: number;
    /** From the previous block's end to the content, any gap included. */
    leadingSpacing: number;
};
declare const TABLE_CELL_FLOW_POSITION: {
    readonly start: "start";
    readonly interior: "interior";
};
type TableCellFlowPosition = (typeof TABLE_CELL_FLOW_POSITION)[keyof typeof TABLE_CELL_FLOW_POSITION];
declare const TABLE_CELL_TRAILING_SPACING_TYPE: {
    readonly none: "none";
    readonly retained: "retained";
    readonly suppressedAtCellEnd: "suppressedAtCellEnd";
};
type TableCellTrailingSpacing = {
    type: typeof TABLE_CELL_TRAILING_SPACING_TYPE.none;
} | {
    type: typeof TABLE_CELL_TRAILING_SPACING_TYPE.retained;
    value: number;
} | {
    type: typeof TABLE_CELL_TRAILING_SPACING_TYPE.suppressedAtCellEnd;
    value: number;
};
export type TableCellFlowState = {
    height: number;
    /**
     * The top a text box floating after the blocks placed so far is offset
     * from: the last paragraph's content top, or the end of any other block,
     * since a box after a table hangs from a shape-only paragraph the cell
     * leaves out, at the table's end.
     */
    floatAnchorTop: number;
    position: TableCellFlowPosition;
    previousParagraphWasEmpty: boolean;
    trailingSpacing: TableCellTrailingSpacing;
    /** Space a placement inserted before a block (`TableCellGaps.blocks`). */
    blockGaps: ReadonlyMap<FlowBlock, number>;
    /** Space it inserted before a paragraph's lines (`TableCellGaps.lines`). */
    lineGaps: ReadonlyMap<FlowBlock, ReadonlyMap<number, number>>;
    /** Gap a block placing no content passed on to the next one. */
    pendingGap: number;
};
/** A cell's blocks and the gaps its measure inserts into them, by index. */
export type TableCellFlowGaps = {
    readonly blocks: readonly FlowBlock[] | undefined;
    readonly gaps: TableCellGaps;
};
/** No gaps: a cell as measured, before any placement. */
export declare const NO_CELL_FLOW_GAPS: TableCellFlowGaps;
/**
 * A cell's block stacking from its top. Every reader passes the cell
 * measure's gaps, so the space a placement inserts moves the same blocks
 * for all of them, whichever blocks a reader skips.
 */
export declare const createTableCellFlowState: ({ blocks, gaps, }: TableCellFlowGaps) => TableCellFlowState;
export declare const finishTableCellFlow: (state: TableCellFlowState) => number;
export declare const getTableCellBlockContentHeight: (block: FlowBlock, measure: Measure) => number;
/**
 * Place one block in an unpaginated table-cell story.
 *
 * Adjacent paragraph spacing collapses to the larger side. Consecutive
 * authored empty paragraphs remain independent vertical spacers, including
 * at the end of the cell.
 */
export declare const placeTableCellBlock: (state: TableCellFlowState, block: FlowBlock, measure: Measure) => TableCellBlockPlacement;
/**
 * The width a reader wraps a cell's paragraphs to: as measured, or turned
 * (`w:textDirection` btLr, tbRl) along the cell's height, which always wraps
 * them again. Both wrap around the cell's floats.
 */
export type TableCellWrap = {
    readonly kind: "measured";
    readonly width: number;
} | {
    readonly kind: "turned";
    readonly width: number;
};
export type TableCellFlowStep = {
    readonly kind: "placed";
    readonly index: number;
    readonly block: FlowBlock;
    /** The block's measure as the reader wraps it. */
    readonly measure: Measure;
    readonly placement: TableCellBlockPlacement;
    /** Where a float anchored at the block sits, before it is placed. */
    readonly floatAnchorTop: number;
    /** The flow's bottom after the block. */
    readonly flowBottom: number;
} | {
    readonly kind: "missing";
    readonly index: number;
    readonly block: FlowBlock | undefined;
};
type WalkTableCellFlowOptions = {
    readonly blocks: readonly FlowBlock[];
    readonly measures: readonly Measure[];
    readonly gaps: TableCellGaps;
    readonly wrap: TableCellWrap;
    readonly floatingZones: FloatingImageZone[];
};
/**
 * A cell's blocks laid out as every reader lays them out: each paragraph
 * wrapped to the reader's width around the cell's floats where the flow
 * places it, then placed. Returns the flow's height.
 */
export declare const walkTableCellFlow: ({ blocks, measures, gaps, wrap, floatingZones }: WalkTableCellFlowOptions, visit: (step: TableCellFlowStep) => void) => number;
export {};
