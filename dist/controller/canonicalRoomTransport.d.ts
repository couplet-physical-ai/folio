import type { Result } from "better-result";
import { type BatchSubmission, type DocumentBatch, type IdBlock, type IdLease, type IdLeaseKind, type IdLeaseRefusal, type IdLeaseState, type SequencedBatch, type SequencerOptions } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import type { CanonicalPresenceChannel } from "./canonicalPresence.js";
/**
 * A submission the transport lost to a disconnection: it may or may not have
 * reached the authority. The sender submits the same batch, under the same
 * operation id, once connected again; the authority answers a repeated id
 * from the same actor with its first outcome.
 */
export type CanonicalRoomUnanswered = {
    type: "disconnected";
    opId: string;
};
export type CanonicalRoomSubmission = BatchSubmission | CanonicalRoomUnanswered;
/**
 * How one actor reaches a room's authority (a sequencer) and its journal. It
 * carries batches and leases only; the controller owns the protocol. Neither
 * `submit` nor `subscribe` calls back before returning.
 */
export type CanonicalRoomTransport = {
    /**
     * The room's base snapshot: `canonicalSnapshotId` of the DOCX the room was
     * seeded from, which revision 0 is.
     */
    readonly snapshot: string;
    /** The last revision the authority had sequenced, as last heard. */
    readonly headRev: number;
    readonly connected: boolean;
    /** Ask the authority to sequence `batch`. */
    submit(batch: DocumentBatch): Promise<CanonicalRoomSubmission>;
    /**
     * Deliver every sequenced batch after `afterRev`, then each new one. A
     * delivery may repeat or arrive out of order; the receiver orders them by
     * revision. A disconnection ends the subscription: subscribe again once
     * connected. Returns the unsubscribe.
     */
    subscribe(afterRev: number, onSequenced: (batch: SequencedBatch) => void): () => void;
    /** Called on every connection change; returns the unsubscribe. */
    onConnection(listener: (connected: boolean) => void): () => void;
    /** The actor's remaining id lease; the first call grants one block per kind. */
    grantIdLease(actor: string): Promise<Result<IdLease, IdLeaseRefusal>>;
    /** One more block of `kind` for an actor running low. */
    renewIdLease(actor: string, kind: IdLeaseKind): Promise<Result<IdBlock, IdLeaseRefusal>>;
    /** Where the room's peers share their selections, when the transport has one. */
    readonly presence?: CanonicalPresenceChannel;
};
export type CanonicalMemoryConnection = CanonicalRoomTransport & {
    /** Lose the connection: undelivered batches and unanswered submissions are dropped. */
    disconnect(): void;
    reconnect(): void;
};
export type CanonicalMemoryRoom = {
    /** One actor's transport to the room, connected. */
    connect(): CanonicalMemoryConnection;
    readonly document: Document;
    readonly headRev: number;
    readonly journal: readonly SequencedBatch[];
    /** The lease table to persist with the journal. */
    readonly idLeases: IdLeaseState;
};
export type CanonicalMemoryRoomOptions = {
    /** Revision 0: the document a canonical session reads from the room's DOCX. */
    document: Document;
    /** `canonicalSnapshotId` of that DOCX. */
    snapshot: string;
    sequencer?: SequencerOptions;
    /**
     * Runs each hop between the room and a connection: a submission reaching
     * the authority, its answer, a sequenced batch reaching a subscriber. The
     * default runs it on a microtask; a test may delay, reorder or repeat them.
     */
    schedule?: (hop: () => void) => void;
};
/**
 * A room in memory around `createSequencer`, for tests and for hosts whose
 * actors share one process. Lease calls are answered directly.
 */
export declare const createCanonicalMemoryRoom: ({ document, snapshot, sequencer: sequencerOptions, schedule, }: CanonicalMemoryRoomOptions) => CanonicalMemoryRoom;
