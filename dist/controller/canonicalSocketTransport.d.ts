import type { CanonicalPresenceChannel } from "./canonicalPresence.js";
import type { CanonicalRoomTransport } from "./canonicalRoomTransport.js";
/** A message socket, as a WebSocket carries text; nothing here needs the WebSocket global. */
export type CanonicalMessageSocket = {
    /** Whether the socket is open now. */
    readonly open: boolean;
    /** Send a message; dropped while the socket is not open. */
    send(text: string): void;
    /** Each returns the unsubscribe. */
    onMessage(listener: (text: string) => void): () => void;
    onOpen(listener: () => void): () => void;
    onClose(listener: () => void): () => void;
};
export type CanonicalSocketTransportOptions = {
    socket: CanonicalMessageSocket;
    /** `canonicalSnapshotId` of the DOCX the room was seeded from. */
    snapshot: string;
    /** A message from the server was malformed and was ignored. */
    onError?: (message: string, cause?: unknown) => void;
};
export type CanonicalSocketTransport = CanonicalRoomTransport & {
    readonly presence: CanonicalPresenceChannel;
    /** Stop using the socket: answer nothing more, withdraw presence. */
    close(): void;
};
/** Reach a served room's authority over `socket`. */
export declare const createCanonicalSocketTransport: ({ socket, snapshot, onError, }: CanonicalSocketTransportOptions) => CanonicalSocketTransport;
