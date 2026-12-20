import { type CanonicalPresenceChannel } from "./canonicalPresence.js";
import type { CanonicalRoomTransport } from "./canonicalRoomTransport.js";
import { type CanonicalRoomFrame } from "./canonicalRoomWire.js";
/** @internal */
export type CanonicalRoomClientOptions = {
    snapshot: string;
    /** This client's name in the frames it sends. */
    self: string;
    /** Send a frame toward the room's authority and its peers. */
    post(frame: CanonicalRoomFrame): void;
    /** Whether a frame addressed to `to` is for this client; by default, `to` is its name. */
    addressed?: (to: string) => boolean;
    /**
     * How often the client publishes its presence again, and a third of how
     * long a silent peer's presence is kept. 0 publishes only on change and
     * keeps presence until the peer withdraws it.
     */
    presenceRefreshMs: number;
    /** A frame's payload is malformed and was ignored. */
    onInvalid(message: string, cause?: unknown): void;
};
/** @internal */
export type CanonicalRoomClient = {
    readonly transport: CanonicalRoomTransport & {
        readonly presence: CanonicalPresenceChannel;
    };
    /** The term followed, or last followed. */
    readonly term: number;
    receive(frame: CanonicalRoomFrame): void;
    /**
     * Follow no authority: unanswered calls are lost. `forgetTerm` follows the
     * next one announced at any term (a new connection), not only a later one.
     */
    unfollow(options: {
        forgetTerm: boolean;
    }): void;
    /** Publish this client's presence again and ask every peer for theirs. */
    queryPresence(): void;
    /** Withdraw this client's presence while the transport can still post. */
    withdrawPresence(): void;
    /** Leave: withdraw presence, lose every call, settle every lease call. */
    close(): void;
};
/** @internal */
export declare const createCanonicalRoomClient: ({ snapshot, self, post, addressed, presenceRefreshMs, onInvalid, }: CanonicalRoomClientOptions) => CanonicalRoomClient;
