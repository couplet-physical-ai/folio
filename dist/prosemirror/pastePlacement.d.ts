/** Where a paste or a drop puts its content. */
import type { Transaction } from "prosemirror-state";
import { type StepMap } from "prosemirror-transform";
/** Positions in a document, end exclusive. */
export type PlacedRange = {
    from: number;
    to: number;
};
export declare const mapPlacedRanges: (ranges: readonly PlacedRange[], maps: readonly StepMap[]) => PlacedRange[];
/** One place holding content its paste put in an earlier place already. */
export type PastedRepeat = readonly PlacedRange[];
/**
 * Record where a paste put the same content again, as a paste into several
 * selected table cells does, in the transaction's document.
 */
export declare const setPastedRepeats: (transaction: Transaction, repeats: readonly PastedRepeat[]) => void;
export declare const pastedRepeatsOf: (transaction: Transaction) => readonly PastedRepeat[];
