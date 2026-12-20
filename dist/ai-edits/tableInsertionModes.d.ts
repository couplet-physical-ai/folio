import type { FolioAIEditApplyMode, FolioAIEditOperation } from "./types.js";
/** The published modes shared by table placement and both execution engines. */
export declare const TABLE_INSERTION_MODES: Readonly<{
    readonly insertTable: readonly ["direct", "tracked-changes"];
    readonly insertSignatureTable: readonly ["direct", "suggested"];
}>;
export type TableInsertionOperation = Extract<FolioAIEditOperation, {
    type: keyof typeof TABLE_INSERTION_MODES;
}>;
export declare const supportsTableInsertionMode: (type: TableInsertionOperation["type"], mode: FolioAIEditApplyMode) => boolean;
