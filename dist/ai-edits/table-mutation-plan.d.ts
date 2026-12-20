import type { Node as PMNode } from "prosemirror-model";
export type TableRectangle = {
    left: number;
    top: number;
    right: number;
    bottom: number;
};
export type TableMutationPlanTarget = {
    type: "none";
} | {
    type: "tableStructure";
    tablePosition: number;
} | {
    type: "mergeCells";
    tablePosition: number;
    rectangle: TableRectangle;
} | {
    type: "splitCell";
    tablePosition: number;
    rectangle: TableRectangle;
};
type TableMutationPlanCandidate<T> = {
    item: T;
    operationId: string;
    target: TableMutationPlanTarget;
};
type TableMutationPlanSkip = {
    id: string;
    reason: "noopOperation" | "unsupportedBlock";
};
type TableMutationPlan<T> = {
    executable: T[];
    skipped: TableMutationPlanSkip[];
};
export declare const planTableMutations: <T>(candidates: readonly TableMutationPlanCandidate<T>[], doc: PMNode) => TableMutationPlan<T>;
type MergesRemoveRowOptions = {
    doc: PMNode;
    tablePosition: number;
    rectangles: readonly TableRectangle[];
};
/**
 * Disjoint merges can still share a row's survival. Direct merging closes a
 * row left without cells, invalidating other rectangles' original row indices;
 * tracked merging cannot record that removal. Keep a row-removing merge alone
 * and refuse the later merge when their combined folded cells empty a row.
 */
export declare const mergesRemoveRow: ({ doc, tablePosition, rectangles, }: MergesRemoveRowOptions) => boolean;
export declare const tableRectanglesOverlap: (left: TableRectangle, right: TableRectangle) => boolean;
export declare const tableRectanglesEqual: (left: TableRectangle, right: TableRectangle) => boolean;
export {};
