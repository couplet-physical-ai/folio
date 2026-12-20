import type { Transaction } from "prosemirror-state";
import type { DirtyRange } from "./incrementalMeasure.js";
export declare function getTransactionDirtyRange(transaction: Transaction): DirtyRange | null;
