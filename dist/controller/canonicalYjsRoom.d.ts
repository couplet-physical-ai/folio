import { Result, type TaggedErrorClass } from "better-result";
import type { Awareness } from "y-protocols/awareness";
import type * as Y from "yjs";
import { type IdLeaseState, type SequencedBatch } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import type { CanonicalRoomTransport } from "./canonicalRoomTransport.js";
/** The Yjs client id the authority writes the journal under, unless the host picks another. */
export declare const CANONICAL_YJS_AUTHORITY = 1179601993;
/**
 * The awareness field a peer's presence travels in. A host that vouches for
 * its participants' identities overwrites the `user` each state names here.
 */
export declare const CANONICAL_YJS_AWARENESS_FIELD = "folioCanonical";
declare const CanonicalYjsRoomErrorBase: TaggedErrorClass<"CanonicalYjsRoomError">;
/**
 * What went wrong in a Yjs room. `snapshotMismatch`: the room was seeded
 * from another DOCX. `restoreFailed`: the journal does not rebuild the
 * room's sequencer. `foreignJournalEntry`: a client other than the authority
 * wrote the journal; the entry is refused and the room goes on.
 * `journalRewritten`: an authority entry was deleted. `journalConflict`: two
 * authority entries claim one revision. `invalidJournalEntry`: an authority
 * entry is malformed. `invalidInboxEntry`: the authority could not read a
 * request and dropped it. `invalidAnswer`: an answer is malformed. A client
 * stops following the room on every reason but `foreignJournalEntry` and
 * `invalidAnswer`.
 */
export declare class CanonicalYjsRoomError extends CanonicalYjsRoomErrorBase<{
    message: string;
    reason: "snapshotMismatch" | "restoreFailed" | "foreignJournalEntry" | "journalRewritten" | "journalConflict" | "invalidJournalEntry" | "invalidInboxEntry" | "invalidAnswer";
    cause?: unknown;
}> {
}
export type ServeCanonicalYjsRoomOptions = {
    /** The server's copy of the room's Yjs document, with its stored state loaded. */
    doc: Y.Doc;
    /** `canonicalSnapshotId` of the DOCX the room was seeded from. */
    snapshot: string;
    /** Revision 0: the document a canonical session reads from that DOCX. */
    document: Document;
    idBlockSizes?: IdLeaseState["blockSizes"];
    /** The Yjs client id the journal is written under; the clients name the same. */
    authority?: number;
    onError?: (error: CanonicalYjsRoomError) => void;
};
export type CanonicalYjsAuthority = {
    readonly document: Document;
    readonly headRev: number;
    readonly journal: readonly SequencedBatch[];
    /** Stop answering; the document keeps what was written. */
    stop(): void;
};
export type ReadCanonicalYjsJournalOptions = {
    /** A copy of the room's Yjs document, such as one a stored update restores. */
    doc: Y.Doc;
    /** `canonicalSnapshotId` of the DOCX the journal is replayed over. */
    snapshot: string;
    /** The Yjs client id the room's authority writes under. */
    authority?: number;
};
/**
 * The batches a room's authority sequenced, in revision order: what a server
 * replays over the room's base DOCX (`FolioDocxReviewer.applyRoomJournal`) to
 * save the room. Entries another client wrote are not the authority's and
 * are left out, as every peer leaves them out.
 */
export declare const readCanonicalYjsJournal: ({ doc, snapshot, authority, }: ReadCanonicalYjsJournalOptions) => Result<SequencedBatch[], CanonicalYjsRoomError>;
/**
 * Run a room's authority on the host server's copy of its Yjs document. It
 * rebuilds the sequencer from the journal's authority entries, then takes
 * every request in the inbox, in order: sequences a submission, leases ids,
 * and in one transaction appends the records, writes the answer and removes
 * the request. The host persists the document's updates before it sends
 * them on, so a restarted authority finds every entry a client saw.
 */
export declare const serveCanonicalYjsRoom: ({ doc, snapshot, document, idBlockSizes, authority, onError, }: ServeCanonicalYjsRoomOptions) => Result<CanonicalYjsAuthority, CanonicalYjsRoomError>;
/** A provider's connection state (y-websocket's `status`, for example). */
export type CanonicalYjsConnection = {
    readonly connected: boolean;
    /** Returns the unsubscribe. */
    onChange(listener: (connected: boolean) => void): () => void;
};
export type OpenCanonicalYjsRoomOptions = {
    /** This client's copy of the room's Yjs document. */
    doc: Y.Doc;
    /** `canonicalSnapshotId` of the DOCX this client opened. */
    snapshot: string;
    /** The Yjs client id the room's authority writes under. */
    authority?: number;
    /** Without one the room counts as connected throughout. */
    connection?: CanonicalYjsConnection;
    /** The provider's awareness, to carry presence. */
    awareness?: Awareness;
    onError?: (error: CanonicalYjsRoomError) => void;
};
export type CanonicalYjsRoom = CanonicalRoomTransport & {
    /** Why the room stopped following the journal, if it did. */
    readonly error: CanonicalYjsRoomError | undefined;
    /** Stop reading and writing the document. */
    close(): void;
};
/** A client's transport to a room carried by `doc`. */
export declare const openCanonicalYjsRoom: ({ doc, snapshot, authority, connection, awareness, onError, }: OpenCanonicalYjsRoomOptions) => CanonicalYjsRoom;
export {};
