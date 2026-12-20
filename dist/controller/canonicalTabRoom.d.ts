import { type TaggedErrorClass } from "better-result";
import type { IdLeaseState } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import type { CanonicalPresenceChannel } from "./canonicalPresence.js";
import type { CanonicalRoomRecord } from "./canonicalRoomAuthority.js";
import type { CanonicalRoomTransport } from "./canonicalRoomTransport.js";
/**
 * The durable store a room's leaders share, in this origin: what one leader
 * stored, the next one reads. A leader stores each record before it
 * broadcasts or answers anything that depends on it.
 */
export type CanonicalTabJournal = {
    /** The records stored so far, in order, and the last leadership term. */
    load(): Promise<{
        records: readonly unknown[];
        term: number;
    }>;
    /** Store the term of a leader taking over; resolves once it is durable. */
    storeTerm(term: number): Promise<void>;
    /** Store records after the stored ones; resolves once they are durable. */
    append(records: readonly CanonicalRoomRecord[]): Promise<void>;
};
/** A message channel to every other tab of the room (a BroadcastChannel). */
export type CanonicalTabChannel = {
    post(message: string): void;
    /** Returns the unsubscribe. */
    onMessage(listener: (message: unknown) => void): () => void;
    close(): void;
};
/** What a tab room needs from the browser. */
export type CanonicalTabEnvironment = {
    openChannel(name: string): CanonicalTabChannel;
    /**
     * Run `lead` once this tab holds the exclusive lock `name`, and hold it
     * until `lead` settles or the tab goes away (`navigator.locks.request`).
     * Aborting `signal` gives up waiting. Settles once the lock is released or
     * the request is given up.
     */
    requestLock(name: string, signal: AbortSignal, lead: () => Promise<void>): Promise<void>;
};
/** BroadcastChannel and the Web Locks API, as a browser tab has them. */
export declare const browserTabEnvironment: () => CanonicalTabEnvironment;
declare const CanonicalTabRoomErrorBase: TaggedErrorClass<"CanonicalTabRoomError">;
/**
 * What went wrong in a tab room. `journalUnavailable`: the durable journal
 * could not be read or written; a leader that cannot store steps down
 * without answering. `restoreFailed`: the stored records do not rebuild the
 * room's sequencer. `lockUnavailable`: the tab could not ask for the room's
 * lock. `invalidMessage`: a message on the room's channel was malformed and
 * was ignored.
 */
export declare class CanonicalTabRoomError extends CanonicalTabRoomErrorBase<{
    message: string;
    reason: "journalUnavailable" | "restoreFailed" | "lockUnavailable" | "invalidMessage";
    cause?: unknown;
}> {
}
export type CanonicalTabRoomOptions = {
    /** The room's name in this origin, for example the document's id. */
    room: string;
    /** `canonicalSnapshotId` of the DOCX every tab of the room opened. */
    snapshot: string;
    /** Revision 0: the document a canonical session reads from that DOCX. */
    document: Document;
    /** The durable journal every leader of the room reads and appends to. */
    journal: CanonicalTabJournal;
    /** How many ids one lease block holds, per kind; the same in every tab. */
    idBlockSizes?: IdLeaseState["blockSizes"];
    /** The browser by default. */
    environment?: CanonicalTabEnvironment;
    /**
     * How often a tab publishes its presence again, and a third of how long
     * a silent tab's presence is kept (a closed tab says goodbye, a crashed one
     * cannot). 0 publishes only on change and keeps presence until goodbye.
     */
    presenceRefreshMs?: number;
    onError?: (error: CanonicalTabRoomError) => void;
};
export type CanonicalTabRoom = CanonicalRoomTransport & {
    readonly presence: CanonicalPresenceChannel;
    /** Whether this tab runs the room's authority now. */
    readonly leading: boolean;
    /** Leave the room: lead no more, answer nothing more, say goodbye. */
    close(): void;
};
/**
 * Join this tab to the room the same-origin tabs share. The tab runs the
 * room's authority while it holds the room's lock and is one of the room's
 * clients throughout.
 */
export declare const openCanonicalTabRoom: ({ room, snapshot, document, journal, idBlockSizes, environment, presenceRefreshMs, onError, }: CanonicalTabRoomOptions) => CanonicalTabRoom;
export {};
