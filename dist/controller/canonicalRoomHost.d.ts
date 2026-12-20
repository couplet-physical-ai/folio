import { Result, type TaggedErrorClass } from "better-result";
import { type DocumentBatch, type IdLeaseKind, type IdLeaseState } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import { type CanonicalRoomRecord } from "./canonicalRoomAuthority.js";
import { type CanonicalRoomFrame } from "./canonicalRoomWire.js";
/** Why a store refused an append; see `CanonicalRoomStore.append`. */
export type CanonicalRoomAppendConflict = {
    reason: "staleTerm" | "seqConflict";
};
/** What a host appends: `records` at positions `fromSeq` on, under `term`. */
export type CanonicalRoomAppend = {
    term: number;
    /** How many records the store holds before these, as the host counts them. */
    fromSeq: number;
    records: readonly CanonicalRoomRecord[];
};
/**
 * Where a room's hosts keep its records, in order, fenced by term. A store
 * that cannot be reached rejects.
 */
export type CanonicalRoomStore = {
    /**
     * Store a term above every earlier one, then read every record stored.
     * Once it resolves, appends under any lower term are refused.
     */
    takeOver(): Promise<{
        term: number;
        records: readonly unknown[];
    }>;
    /**
     * Store `records` after the stored ones, durably, or refuse: `staleTerm`
     * when a later term took the room over, `seqConflict` when the store does
     * not hold exactly `fromSeq` records.
     */
    append(append: CanonicalRoomAppend): Promise<Result<void, CanonicalRoomAppendConflict>>;
};
declare const CanonicalRoomHostErrorBase: TaggedErrorClass<"CanonicalRoomHostError">;
/**
 * What went wrong in a room's host. The host stops on `storeUnavailable`
 * (the store rejected), `staleTerm` and `seqConflict` (it refused an
 * append), and cannot start on `restoreFailed` (the stored records do not
 * rebuild the room's sequencer). `invalidRequest`: a peer's frame or batch
 * is malformed and was dropped unanswered. `taskFailed`: request handling
 * failed unexpectedly. `socketUnavailable`: a peer socket failed.
 */
export declare class CanonicalRoomHostError extends CanonicalRoomHostErrorBase<{
    message: string;
    reason: "storeUnavailable" | "restoreFailed" | "staleTerm" | "seqConflict" | "invalidRequest" | "taskFailed" | "socketUnavailable";
    cause?: unknown;
}> {
}
/** A request a host may admit or refuse; a lease without `kind` is a grant. */
export type CanonicalRoomRequest = {
    type: "submit";
    batch: DocumentBatch;
} | {
    type: "lease";
    actor: string;
    kind?: IdLeaseKind;
} | {
    type: "presence";
    state: unknown;
};
/**
 * A host's decision on a request. A refused submission is answered as a
 * `notAdmitted` rejection and a refused lease call as a `notAdmitted`
 * refusal, both with `message`; a refused presence state is not relayed.
 */
export type CanonicalRoomAdmission = {
    type: "admit";
} | {
    type: "refuse";
    message: string;
};
/**
 * The author names a batch writes, and whether they are all of them.
 * `opaque`: the batch carries markup that could not be read, which may name
 * authors the list lacks; a host that vouches for authorship refuses it.
 */
export type CanonicalBatchAuthors = {
    authors: ReadonlySet<string>;
    listing: "complete" | "opaque";
};
/**
 * Every author name a batch writes into the document: the stamps of the
 * tracked changes and comments it makes, and the attribution its content
 * carries (a paste keeps the authors of the tracked changes and comments it
 * copies; an undo restores the attribution it took away).
 *
 * The walk reads modeled authors and preserved attributes, verbatim XML
 * fields, and XML part bytes. A malformed markup fragment or unreadable XML
 * part makes the listing `opaque`.
 */
export declare const listBatchAuthors: (batch: DocumentBatch) => CanonicalBatchAuthors;
export type LeadCanonicalRoomOptions = {
    /** Revision 0: the document a canonical session reads from the room's DOCX. */
    document: Document;
    store: CanonicalRoomStore;
    /** How many ids one lease block holds, per kind; the same for every host of a room. */
    idBlockSizes?: IdLeaseState["blockSizes"];
    /** Send a frame to the peer its `to` names, or to every peer without one. */
    send(frame: CanonicalRoomFrame): void;
    /** Decide on each request from `peer` (the `from` it came with); every one is admitted by default. */
    admit?: (peer: string, request: CanonicalRoomRequest) => CanonicalRoomAdmission;
    /** The host stopped serving on its own: the store refused an append or failed. */
    onStop?: (error: CanonicalRoomHostError) => void;
    /** A request was dropped unanswered. */
    onError?: (error: CanonicalRoomHostError) => void;
};
export type CanonicalRoomLeader = {
    readonly term: number;
    /**
     * The head revision of the stored batches: a batch sequenced but not yet
     * stored does not count, so a peer told this head never waits for one the
     * store may refuse.
     */
    readonly headRev: number;
    /** False once the host stepped down or was stopped. */
    readonly serving: boolean;
    /**
     * Handle a frame from the peer it names in `from`: answer `discover`,
     * sequence `submit`, catch up on `catchUp`, lease on `lease`. Frames of
     * another term, and every other kind, are ignored. A host that knows its
     * peers overwrites `from` with its own name for the sender first.
     */
    receive(frame: CanonicalRoomFrame): void;
    /** Serve no more; nothing queued is answered. */
    stop(): void;
};
/**
 * Take a room over and serve its authority: every frame the host sends goes
 * through `send`. Resolves once the authority is rebuilt from the store;
 * the caller then announces it to its peers, a `leader` frame with its term
 * and head revision.
 */
export declare const leadCanonicalRoom: ({ document, store, idBlockSizes, send, admit, onStop, onError, }: LeadCanonicalRoomOptions) => Promise<Result<CanonicalRoomLeader, CanonicalRoomHostError>>;
/** The server's end of one peer's connection. */
export type CanonicalRoomPeerSocket = {
    send(text: string): void;
    /** Close the connection; the peer reconnects to the room's next host. */
    close(): void;
};
/** A peer attached to a served room. */
export type CanonicalRoomAttachment = {
    /** Hand the server a message the peer sent. */
    receive(text: string): void;
    /** The peer is gone: its presence is withdrawn. */
    detach(): void;
};
export type ServeCanonicalRoomOptions<Peer> = Omit<LeadCanonicalRoomOptions, "send" | "admit"> & {
    /** Decide on each request from `peer`; every one is admitted by default. */
    admit?: (peer: Peer, request: CanonicalRoomRequest) => CanonicalRoomAdmission;
};
export type CanonicalRoomServer<Peer> = {
    readonly term: number;
    /** The head revision of the stored batches, as the leader's. */
    readonly headRev: number;
    readonly serving: boolean;
    /**
     * Attach one peer's connection, which is told the room's authority at
     * once. `peer` is the host's own value for it, handed back to `admit`.
     */
    attach(peer: Peer, socket: CanonicalRoomPeerSocket): CanonicalRoomAttachment;
    /** Serve no more and close every attached connection. */
    stop(): void;
};
/**
 * Serve a room to the peers a host attaches, one connection each, as
 * `leadCanonicalRoom` does, and relay their presence. The server names each
 * peer itself: a name a peer puts in a frame is never trusted. When the
 * host steps down it closes every connection, so the peers reconnect to the
 * room's next host.
 */
export declare const serveCanonicalRoom: <Peer>({ admit, onStop, onError, ...options }: ServeCanonicalRoomOptions<Peer>) => Promise<Result<CanonicalRoomServer<Peer>, CanonicalRoomHostError>>;
export {};
