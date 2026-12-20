/**
 * The measure of a table that a layout pass handed out again, or moved.
 *
 * A table an edit did not reach is handed out by the next pass as the same
 * block, or, when the edit was before it, as a copy with shifted positions
 * (`shiftFlowBlockPmAnchors`). Neither changes what measuring it reads: a
 * block handed out is never written again, and measures hold no positions
 * (`MEASURES_HOLD_NO_POSITIONS`). So the measure taken for the block, or for
 * the block it was moved from, holds at the same width, while the caches
 * measuring reads from stay as they were.
 */
import type { TableBlock, TableMeasure } from "../types.js";
/**
 * Record that `copy` measures as `origin` does: it is `origin` moved, or
 * `origin` with values derived from `origin` alone. Copies of copies lead to
 * the first block, so a measure recorded for any of them serves them all.
 */
export declare const noteTableOrigin: (copy: TableBlock, origin: TableBlock) => void;
/** The measure taken for `block` or the block it was moved from, at `width`. */
export declare const takenTableMeasure: (block: TableBlock, width: number) => TableMeasure | undefined;
export declare const recordTableMeasure: (block: TableBlock, width: number, measure: TableMeasure) => void;
/** Forget every table measure: what measuring reads from has changed. */
export declare const forgetTableMeasures: () => void;
