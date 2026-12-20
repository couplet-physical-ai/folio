import type { Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
/** The gap a block put on `side` of the block at `boundary` lands in. */
export declare const insertionGap: (doc: PMNode, boundary: number, side: "before" | "after") => number;
/**
 * Where the gap a block lands in at `boundary` ends: past the blocks right
 * after it that accepting removes whole. Accepted, the gap is one place, so
 * a batch orders what it puts or edits anywhere in it as at that place, as
 * it does once those blocks are removed directly.
 */
export declare const insertionGapEnd: (doc: PMNode, boundary: number) => number;
/** The blocks a batch has put into each gap so far, in the order it names them. */
export declare class InsertionGapOrder {
    #private;
    landing(tr: Transaction, gap: number, orders: readonly number[], container: number): number | undefined;
    holdsBlockIn(tr: Transaction, from: number, to: number): boolean;
    record(tr: Transaction, gap: number, landed: readonly {
        order: number;
        size: number;
    }[], at: number): void;
}
