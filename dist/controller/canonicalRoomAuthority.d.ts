import { Result, type TaggedErrorClass } from "better-result";
import { type BatchSubmission, type DocumentBatch, type IdBlock, type IdLease, type IdLeaseGrant, type IdLeaseKind, type IdLeaseRefusal, type IdLeaseState, type SequencedBatch } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
/**
 * What a room's authority keeps durably, in order: every sequenced batch and
 * every id block it leased. Replaying them over the room's base document
 * gives back the same sequencer: the same journal, the same lease table, and
 * the same answer to a batch submitted again under an operation id it
 * already sequenced.
 */
export type CanonicalRoomRecord = {
    type: "sequenced";
    batch: SequencedBatch;
} | {
    type: "leased";
    grant: IdLeaseGrant;
    renewalRequest?: string;
};
declare const CanonicalRoomAuthorityErrorBase: TaggedErrorClass<"CanonicalRoomAuthorityError">;
/**
 * Why an authority could not be rebuilt from its records. `invalidRecord`: a
 * record is malformed. `invalidLeases`: the leased blocks do not form a lease
 * table. `replayDiverged`: a sequenced batch did not sequence again at its
 * own revision, so the records are not one room's journal.
 */
export declare class CanonicalRoomAuthorityError extends CanonicalRoomAuthorityErrorBase<{
    message: string;
    reason: "invalidRecord" | "invalidLeases" | "replayDiverged";
    cause?: unknown;
}> {
}
/** What an authority call answers, and the records to store before anyone hears it. */
export type CanonicalRoomAuthorityResult<T> = {
    answer: T;
    records: readonly CanonicalRoomRecord[];
};
/**
 * A room's sequencer, rebuilt from its records. Each call returns the
 * records it added; the caller stores them durably before it broadcasts or
 * answers, so a successor rebuilt from the store never forgets an edit
 * somebody heard of.
 */
export type CanonicalRoomAuthority = {
    submit(batch: DocumentBatch): CanonicalRoomAuthorityResult<BatchSubmission>;
    grantIdLease(actor: string): CanonicalRoomAuthorityResult<Result<IdLease, IdLeaseRefusal>>;
    renewIdLease(options: {
        actor: string;
        kind: IdLeaseKind;
        request: string;
    }): CanonicalRoomAuthorityResult<Result<IdBlock, IdLeaseRefusal>>;
    readonly document: Document;
    readonly headRev: number;
    readonly journal: readonly SequencedBatch[];
};
/**
 * A stored record, or undefined when it is not one. A record it returns
 * holds every invariant a record holds on its own: a leased block the lease
 * table can take (whether it overlaps another is the authority's to check
 * on restore) and a batch the sequencer numbered.
 */
export declare const decodeRoomRecord: (value: unknown) => CanonicalRoomRecord | undefined;
export type RestoreCanonicalRoomAuthorityOptions = {
    /** Revision 0: the document a canonical session reads from the room's DOCX. */
    document: Document;
    /** What earlier authorities of the room stored, in order. */
    records: readonly unknown[];
    /** How many ids one lease block holds, per kind; the same for every authority of a room. */
    idBlockSizes?: IdLeaseState["blockSizes"];
};
/**
 * Rebuild a room's authority from its records: every leased block is given
 * back to the lease table, then every sequenced batch is submitted again at
 * its own revision, in order, and must sequence there. Only then does the
 * authority take new submissions.
 */
export declare const restoreCanonicalRoomAuthority: ({ document, records, idBlockSizes, }: RestoreCanonicalRoomAuthorityOptions) => Result<CanonicalRoomAuthority, CanonicalRoomAuthorityError>;
export {};
