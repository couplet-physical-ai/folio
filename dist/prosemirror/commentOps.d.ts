/**
 * Comment + tracked-change (proposeChange) PM transaction builders shared by
 * the React and Vue adapters. They locate the target range, apply the mark(s),
 * dispatch, and return a result. ID allocation lives in `commentIdAllocator.ts`
 * and is injected. Adapter-specific state mutation, event emission, and sidebar
 * UI stay in each adapter.
 */
import type { EditorView } from "prosemirror-view";
import type { Comment } from "../types/content.js";
import type { CommentIdAllocator } from "./commentIdAllocator.js";
/** Build a Comment object with a freshly-allocated ID. */
export declare function createComment(allocator: CommentIdAllocator, text: string, authorName: string, parentId?: number): Comment;
export type AddCommentOptions = {
    paraId: string;
    text: string;
    author: string;
    search?: string;
};
/**
 * Locate the comment range (paragraph, narrowed by `search`), add the comment
 * mark, dispatch, and return the created Comment. Returns null when the schema
 * lacks a comment mark or the range can't be resolved. The caller owns adding
 * the comment to its own state and showing the sidebar.
 */
export declare function addCommentToRange(view: EditorView, options: AddCommentOptions, allocator: CommentIdAllocator): Comment | null;
export type ProposeChangeOptions = {
    paraId: string;
    search: string;
    replaceWith: string;
    author: string;
};
/**
 * Apply a tracked change (insertion / deletion / replace) to the located range.
 * `search === ''` means a pure insertion at the paragraph end; `replaceWith ===
 * ''` means a pure deletion. Refuses to layer onto an existing tracked change.
 * Returns true when a change was dispatched, false otherwise.
 */
export declare function applyProposedChange(view: EditorView, options: ProposeChangeOptions, allocator: CommentIdAllocator): boolean;
