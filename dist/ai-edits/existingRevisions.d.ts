import type { Node as PMNode } from "prosemirror-model";
import type { BatchClaim } from "./batch-claims.js";
export declare const EXISTING_REVISION_CONFLICT_MESSAGE = "The edit touches another author's pending revision.";
type RevisionGuardOptions = {
    doc: PMNode;
    author: string;
};
export declare const createExistingRevisionGuard: ({ doc, author, }: RevisionGuardOptions) => (claim: BatchClaim) => boolean;
export {};
