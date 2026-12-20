import { type TaggedErrorClass } from "better-result";
import { type Node as PMNode } from "prosemirror-model";
import { Plugin, type Transaction } from "prosemirror-state";
declare const NoteReferenceEditRefusalBase: TaggedErrorClass<"NoteReferenceEditRefusal">;
export declare class NoteReferenceEditRefusal extends NoteReferenceEditRefusalBase<{
    message: string;
}> {
}
declare const NoteReferenceReplayDefectBase: TaggedErrorClass<"NoteReferenceReplayDefect">;
export declare class NoteReferenceReplayDefect extends NoteReferenceReplayDefectBase<{
    message: string;
}> {
}
export declare const markNoteReferenceReplay: (transaction: Transaction) => void;
export declare const noteReferenceTransactionIssue: (transaction: Transaction) => NoteReferenceEditRefusal | NoteReferenceReplayDefect | undefined;
export declare const mintNoteReferenceOccurrenceId: () => string;
/** Saving asserts the edit-owner invariant and emits each occurrence once. */
export declare const coalesceNoteReferenceOccurrences: (paragraph: PMNode) => PMNode;
export declare const assertNoteReferenceOccurrences: (doc: PMNode) => void;
/** Production edit boundary: refuse before committing an unsaveable occurrence. */
export declare const noteReferenceOccurrencePlugin: () => Plugin;
export {};
