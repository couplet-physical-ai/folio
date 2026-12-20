import type { Node as PMNode } from "prosemirror-model";
import type { BatchClaim } from "./batch-claims.js";
import type { TableMutationPlanTarget } from "./table-mutation-plan.js";
import type { TableColumnDeletion, TableRowDeletion } from "./table-row-column-mutations.js";
/** Required snapshot facts shared by the native and canonical batch planners. */
export type SnapshotBatchOperation = Exclude<BatchClaim, {
    type: "deleteBlock" | "tableRemoval" | "tableStructure" | "unclaimed";
}> | {
    type: "deleteBlock";
    block: number;
    end: number;
    node: PMNode;
} | {
    type: "deleteTable";
    position: number;
    node: PMNode;
} | {
    type: "deleteTableRow";
    deletion: TableRowDeletion;
    row: PMNode;
    table: PMNode;
} | {
    type: "deleteTableColumn";
    deletion: TableColumnDeletion;
} | {
    type: "tableStructure";
    target: Exclude<TableMutationPlanTarget, {
        type: "none";
    }>;
    axis: "row" | "column" | "cell";
};
/** A paragraph mark that is a pending insertion (not a relocation's end). */
export declare const isInsertedPPrMark: (value: unknown) => boolean;
/** A paragraph mark that is a plain pending deletion (not a relocation's source). */
export declare const isPlainDeletedPPrMark: (value: unknown) => boolean;
/**
 * Whether everything after `position` in its container is paragraphs pending
 * deletion, or ones the batch deletes (`deletedByBatch`, by paragraph id): a
 * join there, once accepted, has no words after it, so a merge's separator
 * would separate nothing.
 */
export declare const followedOnlyByDeletedParagraphs: (doc: PMNode, position: number, deletedByBatch?: ReadonlySet<string>) => boolean;
type SnapshotBatchClaimOptions = {
    item: SnapshotBatchOperation;
    doc: PMNode;
    producesTrackedChanges: boolean;
};
/** Derive claims from the unchanged document against which the batch was read. */
export declare const snapshotBatchClaim: ({ item, doc, producesTrackedChanges, }: SnapshotBatchClaimOptions) => Exclude<BatchClaim, {
    type: "unclaimed";
}>;
export {};
