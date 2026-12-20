import { type DocumentOp, type IdLease, type LeasedId } from "@stll/docx-core/ops";
type ReplayRejection = "lease" | "suggestion" | "windowShape" | "identity";
type ReplayMember = {
    id: string;
    ops: readonly DocumentOp[];
    ids: readonly LeasedId[];
};
type AdmissionLease = {
    type: "ordinary";
} | {
    type: "bounded";
    lease: IdLease;
    start: number;
} | {
    type: "fallback";
    reason: ReplayRejection | "exhausted";
};
/**
 * Once ordinary allocation succeeds, smaller paragraph IDs remain held
 * for the rest of a plain insertion window. Advance only when an actual
 * native insertion with exactly one new paragraph was admitted.
 */
export declare const startParagraphAdmissionCursor: (reason: ReplayRejection | undefined) => {
    nextLease: () => AdmissionLease;
    commit: (paragraphs: readonly number[] | undefined) => void;
};
/**
 * A plain insertion only adds its one paragraph id. Every smaller id that
 * blocked it at admission is still held by the package or the retired set,
 * or belongs to another admitted sibling. The member's own id remains free.
 * Keep this proof for the whole window, including replayed placements.
 */
export declare const planReplayParagraphIds: (rejection: ReplayRejection | undefined, members: readonly ReplayMember[]) => {
    type: "fallback";
    reason: ReplayRejection;
} | {
    type: "admitted";
    leases: ReadonlyMap<string, IdLease>;
};
export {};
