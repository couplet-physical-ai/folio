import type { ParagraphAbsorption } from "@stll/docx-core/ops";
import type { FolioAIEditAppliedOperation } from "../ai-edits/types.js";
import type { FolioDocumentOperation } from "../document-operations.js";
type JoinedReceiptOptions = {
    absorptions: readonly ParagraphAbsorption[] | undefined;
    operations: readonly FolioDocumentOperation[];
    applied: ReadonlyMap<string, FolioAIEditAppliedOperation>;
};
/** A receipt names the first join that absorbed or kept its addressed paragraph. */
export declare const addJoinedParagraphReceipts: ({ absorptions, operations, applied, }: JoinedReceiptOptions) => void;
export {};
