/**
 * The comment threads of a ProseMirror session, held in its editor state.
 *
 * A thread's text, author, replies and resolution live beside the document,
 * not in it, yet they are part of what the user edits: deleting a comment
 * removes its record and its anchors together, and undoing that has to bring
 * both back. Keeping the records in a host list outside the editor made every
 * comment edit invisible to the editor's history, so undo restored the anchor
 * at best and the save then lost the thread.
 *
 * Here the records change only through {@link CommentRecordsStep}, a step that
 * leaves the document as it is and inverts to the records it replaced. Every
 * comment edit is a transaction holding that step and, when the anchors
 * change too, the mark and node steps beside it, so history undoes and redoes
 * a comment edit as one. Hosts mirror the records from the state; saving, the
 * controlled `comments` prop and document operations read the same records.
 */
import type { Node as PMNode, Schema } from "prosemirror-model";
import { type EditorState, Plugin, type Transaction } from "prosemirror-state";
import { Step, StepMap, StepResult } from "prosemirror-transform";
import type { EditorView } from "prosemirror-view";
import type { Comment } from "../types/content.js";
export type CommentRecords = readonly Comment[];
/**
 * Replace the session's comment records. The document is unchanged, so the
 * step maps nothing; its inverse puts back the records it replaced.
 */
export declare class CommentRecordsStep extends Step {
    readonly before: CommentRecords;
    readonly after: CommentRecords;
    constructor(before: CommentRecords, after: CommentRecords);
    apply(doc: PMNode): StepResult;
    getMap(): StepMap;
    invert(): CommentRecordsStep;
    map(): CommentRecordsStep;
    merge(other: Step): CommentRecordsStep | null;
    toJSON(): unknown;
    static fromJSON(_schema: Schema, json: unknown): CommentRecordsStep;
}
/**
 * Who changed the records: `edit` for user edits and history, which hosts
 * report to their listeners; `sync` when a host wrote its own value in.
 */
export type CommentRecordsOrigin = "edit" | "sync";
type CommentRecordsPluginState = {
    records: CommentRecords;
    origin: CommentRecordsOrigin;
};
/**
 * Told the records after every change; `null` when the view's state stops
 * holding records (another session took the view over, or it was destroyed).
 */
type CommentRecordsListener = (records: CommentRecords | null, origin: CommentRecordsOrigin) => void;
/**
 * The plugin that holds a session's comment records, starting from `initial`
 * (the loaded document's comments).
 */
export declare function createCommentRecordsPlugin(initial: CommentRecords): Plugin<CommentRecordsPluginState>;
/** The session's comment records, or `null` when the state holds none. */
export declare function commentRecordsOf(state: EditorState): CommentRecords | null;
/**
 * Call `listener` whenever the view's comment records change, including a
 * state the view is given for a newly loaded document. Returns the
 * unsubscribe function.
 */
export declare function subscribeCommentRecords(view: EditorView, listener: CommentRecordsListener): () => void;
/** The records a transaction ends on, given the state it started from. */
export declare function commentRecordsAfter(state: EditorState, transaction: Transaction): CommentRecords | null;
/**
 * Add the step replacing the records `transaction` ends on with `next`.
 * Returns false when the state holds no records.
 */
export declare function stepCommentRecords(state: EditorState, transaction: Transaction, next: CommentRecords): boolean;
/**
 * A transaction writing a host's value into the records: kept out of the
 * undo history and reported as `sync`, so it is not echoed back to the host.
 */
export declare function syncCommentRecords(state: EditorState, next: CommentRecords): Transaction | null;
/**
 * Whether a transaction only writes a host's comment list in: no document
 * content and no user edit changes, so it neither marks the document changed
 * nor needs an editable document.
 */
export declare function isCommentRecordsSync(transaction: Transaction): boolean;
/** A comment and every reply whose parent chain reaches it. */
export declare function commentThreadIds(records: CommentRecords, id: number): Set<number>;
/**
 * An undoable edit replacing the records with `next`, for a host change that
 * touches no anchor (a reply, a resolution, a list the host computed).
 */
export declare function editCommentRecords(state: EditorState, next: CommentRecords): Transaction | null;
/** Append comments (new threads or replies) to the records. */
export declare function appendCommentRecords(state: EditorState, additions: readonly Comment[]): Transaction | null;
/** Mark one comment resolved or open again. */
export declare function setCommentResolved(state: EditorState, id: number, done: boolean): Transaction | null;
export type CommentRange = {
    from: number;
    to: number;
};
type DispatchingView = Pick<EditorView, "state" | "dispatch">;
/**
 * Anchor a new thread on `range` and add its record, in one transaction.
 * Returns null when the range is empty or out of the document.
 */
export declare function addCommentThread(state: EditorState, range: CommentRange, comment: Comment): Transaction | null;
/**
 * Show the add-comment flow's highlight on `range`. The highlight is not an
 * edit: it stays out of the undo history, so undoing a comment never brings
 * it back.
 */
export declare function markPendingComment(view: DispatchingView, range: CommentRange, options?: {
    selectEnd?: boolean;
}): boolean;
/** Remove the add-comment flow's highlight from `range`. */
export declare function clearPendingComment(view: DispatchingView, range: CommentRange): void;
/**
 * The add-comment flow's commit: the highlight on `range` gives way to the
 * new thread's mark, and the thread joins the records, as one undoable edit.
 */
export declare function commitCommentThread(view: DispatchingView, range: CommentRange, comment: Comment): boolean;
/**
 * Remove every anchor of the comments in `ids` from the transaction's
 * document: their `comment` marks, references and range boundaries.
 */
export declare function removeCommentAnchors(transaction: Transaction, ids: ReadonlySet<number>): void;
/** Delete a thread: its record, every reply under it, and its anchors. */
export declare function deleteCommentThread(state: EditorState, id: number): Transaction | null;
/**
 * The comment ids a document names through a mark, reference or range
 * boundary.
 */
export declare function commentIdsNamedIn(doc: PMNode): Set<number>;
/**
 * Remove the threads a review resolution left without any anchor: accepting
 * the deletion of everything a comment covers, or rejecting the suggestion
 * that inserted it, retires the comment with its replies, in the same
 * transaction. Other edits keep records whose anchors are gone for now (a
 * cut keeps the thread for the paste).
 */
export declare function retireThreadsResolvedAway(state: EditorState, transaction: Transaction): void;
/**
 * Add the records of `created` comments that `transaction`'s document names
 * and the records lack, so comments a document operation anchors join the
 * records in the operation's own transaction.
 */
export declare function recordCreatedComments(state: EditorState, transaction: Transaction, created: readonly Comment[]): void;
/**
 * `view` for a document operation: its dispatch adds the records of the
 * `created` comments the operation anchors, in the operation's transaction.
 */
export declare function recordingCommentsView(view: DispatchingView, created: readonly Comment[]): DispatchingView;
/** Panic unless the state holds records; for callers that require them. */
export declare function expectCommentRecords(state: EditorState): CommentRecords;
export {};
