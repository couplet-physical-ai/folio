import { Result } from "better-result";
import { type CanonicalDocx, type CanonicalDocxInputFailure } from "../docx/canonicalSessionInput.js";
import type { Document } from "../types/document.js";
import { type CanonicalSession, type CanonicalSessionAdmission, type CanonicalSessionError } from "./canonicalSession.js";
/** A room's base snapshot identity: the SHA-256 of the DOCX bytes, in hex. */
export declare const canonicalSnapshotId: (docx: ArrayBuffer | Uint8Array) => Promise<string>;
/** A room's revision 0. */
export type CanonicalRoomBase = {
    /** The document the canonical session reads from the room's DOCX. */
    document: Document;
    /** `canonicalSnapshotId` of that DOCX. */
    snapshot: string;
};
export type CanonicalDocxSession = CanonicalDocx & {
    session: CanonicalSession;
};
type OpenCanonicalDocxSessionOptions = {
    password?: string | undefined;
    lockAdmission?: CanonicalSessionAdmission;
};
/** Open `docx` in a canonical session, as an editor opens it. */
export declare const openCanonicalDocxSession: (docx: ArrayBuffer, { password, lockAdmission }?: OpenCanonicalDocxSessionOptions) => Promise<Result<CanonicalDocxSession, CanonicalDocxInputFailure | CanonicalSessionError>>;
/**
 * A room's revision 0 for its authority: the document an editor's canonical
 * session reads from `docx`, and that DOCX's snapshot identity.
 */
export declare const openCanonicalRoomBase: (docx: ArrayBuffer) => Promise<Result<CanonicalRoomBase, CanonicalDocxInputFailure | CanonicalSessionError>>;
export {};
