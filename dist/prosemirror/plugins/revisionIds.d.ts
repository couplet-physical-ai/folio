/**
 * Tracked-revision id minting (`w:id` on `<w:ins>` / `<w:del>`).
 *
 * Uniqueness comes from `seedRevisionIdsAbove` (called on load with the
 * document's own max id), NOT from the counter's starting value. A clock seed
 * bought uniqueness at the cost of ids no consumer could read — see
 * `MAX_REVISION_ID`. Port of eigenpal/docx-editor#1093.
 *
 * Kept free of `suggestionMode` imports so the suggestion plugin can mint
 * without a load-order cycle.
 */
import { type TaggedErrorClass } from "better-result";
import type { Node as PmNode } from "prosemirror-model";
declare const RevisionIdAllocationErrorBase: TaggedErrorClass<"RevisionIdAllocationError">;
export declare class RevisionIdAllocationError extends RevisionIdAllocationErrorBase<{
    message: string;
    first: number;
    next: number;
}> {
}
/** Deterministic package-local batches prefer ids above loaded revisions, then a free interval. */
export declare const revisionIdSeedAbove: (existingIds: Iterable<number>) => number;
/** The next free id, including after the signed 32-bit boundary wraps. */
export declare const nextRevisionId: () => number;
/**
 * A shared batch increments its seed locally, so a single free id is not
 * enough: start in the largest free interval. Every contiguous batch that
 * can fit anywhere fits here, including after loaded ids shorten the tail.
 * Continue within this interval until another producer changes the cursor.
 */
export declare const nextRevisionIdRange: () => number;
/** Reserve a deterministic batch without changing its caller-supplied ids. */
export declare const reserveRevisionIds: (first: number, next: number) => void;
/** Shared producers must never cross a loaded or already issued id on wrap. */
export declare const claimRevisionIds: (first: number, next: number) => void;
/** Mint a bounded id without reusing loaded or previously issued ids. */
export declare function mintRevisionId(): number;
/** Reserve a valid loaded id and prefer the range above it. */
export declare function seedRevisionIdsAbove(maxId: number): void;
export declare const maxAnnotationIdInDoc: (doc: PmNode) => number;
/** Visit every id in `doc` from any part of the annotation space. */
export declare const forEachAnnotationIdInDoc: (doc: PmNode, visit: (id: number) => void) => void;
/**
 * Raise the counter above every annotation id already present in `doc`.
 * Called from the suggestion-mode plugin's `state.init`.
 */
export declare function seedRevisionIdsFromDoc(doc: PmNode): void;
export {};
