import type { Command, EditorState } from "prosemirror-state";
import { type TrackedChangeEntry } from "./utils/extractTrackedChanges.js";
/**
 * Add a comment mark to the current selection.
 */
export declare function addCommentMark(commentId: number): Command;
/**
 * Remove a comment mark by ID from the entire document.
 */
export declare function removeCommentMark(commentId: number): Command;
export type ParagraphBoundaryChange = {
    from: number;
    to: number;
    type: "insertion" | "deletion";
    author?: string;
    date?: string;
    revisionId?: number;
};
export declare function findParagraphBoundaryChangeAtPosition(state: EditorState, pos: number): ParagraphBoundaryChange | null;
/** Every revision id one sidebar entry stands for. */
export declare const trackedChangeEntryRevisionIds: (entry: TrackedChangeEntry) => number[];
type ChangeRange = {
    from: number;
    to: number;
    type: "insertion" | "deletion";
};
/**
 * Find the tracked change mark range at a given cursor position.
 * If the cursor is inside a tracked change, returns the full extent
 * of that mark (expanding to cover all adjacent nodes with the same
 * revision ID). If from !== to (range selection), returns {from, to}.
 */
export declare function findChangeAtPosition(state: EditorState, from: number, to: number): {
    from: number;
    to: number;
};
/**
 * Find the next tracked change after the given position. Returns the full
 * range of the change (including adjacent text nodes that share the same
 * insertion/deletion mark instance), not just the first text node.
 */
export declare function findNextChange(state: EditorState, startPos: number): ChangeRange | null;
/**
 * Find the previous tracked change before the given position. Returns the
 * full range of the change (including adjacent text nodes that share the
 * same insertion/deletion mark instance), not just the last text node.
 */
export declare function findPreviousChange(state: EditorState, startPos: number): ChangeRange | null;
export {};
