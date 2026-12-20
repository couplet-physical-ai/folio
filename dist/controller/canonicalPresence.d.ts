import { type SequencedBatch, type TextPosition } from "@stll/docx-core/ops";
export type CanonicalPresenceUser = {
    name: string;
    color: string;
};
export type CanonicalPresenceSelection = {
    anchor: TextPosition;
    head: TextPosition;
};
/** One peer's presence as it travels between peers. */
export type CanonicalPresenceState = {
    actor: string;
    /**
     * Orders one sender's states: `instance` is fresh each time the actor
     * joins, `clock` grows within it. A viewer keeps the latest.
     */
    instance: string;
    clock: number;
    user: CanonicalPresenceUser;
    /**
     * The revision the sender had applied when it took `selection`. The
     * positions also count the sender's own edits not sequenced yet.
     */
    rev: number;
    selection: CanonicalPresenceSelection | null;
};
/**
 * How presence travels: an awareness channel beside a room transport. It
 * carries the latest state of each peer and nothing else; the controller
 * validates and orders what arrives.
 */
export type CanonicalPresenceChannel = {
    /** Publish this peer's state; null withdraws it. */
    publish(state: CanonicalPresenceState | null): void;
    /**
     * Called with every other peer's state as published, unvalidated, keyed by
     * the channel's own peer id; null when that peer left. The peers known
     * when subscribing are reported after `subscribe` returns. Returns the
     * unsubscribe.
     */
    subscribe(listener: (peer: string, state: unknown) => void): () => void;
};
/** Another peer's presence, mapped into this session's document. */
export type CanonicalRemotePresence = {
    actor: string;
    user: CanonicalPresenceUser;
    /** Undefined when an edit since the peer published removed an end of it. */
    selection: CanonicalPresenceSelection | undefined;
};
/** A peer's published presence, or undefined when it is not one. */
export declare const parseCanonicalPresence: (value: unknown) => CanonicalPresenceState | undefined;
/**
 * Every other peer's latest presence, moved over the batches this session
 * applies. Owned by the collaboration controller.
 * @internal
 */
export declare const createPresenceTracker: (self: string) => {
    /** A state the channel delivered; true when what a host shows changed. */
    receive(peer: string, value: unknown): boolean;
    /** A sequenced batch this session applied, in revision order. */
    applied(batch: SequencedBatch): boolean;
    peers(): CanonicalRemotePresence[];
};
