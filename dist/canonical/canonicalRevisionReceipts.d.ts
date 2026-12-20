import type { FolioAIEditAppliedOperation } from "../ai-edits/types.js";
import type { Document } from "../types/document.js";
type StandingRevisionReceiptOptions = {
    document: Document;
    applied: ReadonlyMap<string, FolioAIEditAppliedOperation>;
};
/**
 * A receipt names only revisions the committed document holds. A later
 * operation of the batch can settle an earlier one's change away, as a run
 * patched back to the properties its pending change started from keeps none;
 * a fold into a pending change keeps that change's id, so the earlier receipt
 * still names the change it now shares.
 */
export declare const keepStandingRevisionReceipts: ({ document, applied, }: StandingRevisionReceiptOptions) => void;
export {};
