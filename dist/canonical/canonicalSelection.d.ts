import { type Transaction } from "prosemirror-state";
import type { CanonicalProjection, CanonicalSelection } from "./canonicalSession.js";
type RestoreCanonicalSelectionOptions = {
    transaction: Transaction;
    projection: CanonicalProjection;
    selection: CanonicalSelection;
    unavailable: {
        type: "refuse";
    } | {
        type: "near";
        anchor: number;
    };
};
/** Restore the admitted selection kind after a canonical projection changes. */
export declare const restoreCanonicalSelection: ({ transaction, projection, selection, unavailable, }: RestoreCanonicalSelectionOptions) => boolean;
export {};
