import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { DisplayMode } from "../managers/EditorModeManager.js";
import type { Document } from "../types/document.js";
import type { FindMatch, FindOptions, FindSearchContext } from "../utils/findReplace.js";
/**
 * Positional fields of a document search match that the range resolver needs.
 *
 * The React find-replace producer carries a richer match shape (content index,
 * matched text) for its UI; resolution only consumes the paragraph-relative
 * offsets, so this declares exactly that subset and keeps core free of any
 * adapter-side type.
 */
export type FindMatchPosition = {
    /** Index of the paragraph containing the match. */
    paragraphIndex: number;
    /** Character offset of the match start within the paragraph. */
    startOffset: number;
    /** Character offset of the match end within the paragraph. */
    endOffset: number;
};
export type FindMatchRange = {
    from: number;
    to: number;
    /** Navigation anchors inside a logical match are excluded from decorations. */
    excludedRanges?: {
        from: number;
        to: number;
    }[];
    /** Character subranges inside source atoms, whose text exceeds their PM size. */
    atomicTextRanges?: {
        from: number;
        to: number;
        startOffset: number;
        endOffset: number;
    }[];
};
export type ProseMirrorFindMatch = FindMatchPosition & FindMatchRange & {
    text: string;
};
export declare function resolveFindMatchRange(doc: ProseMirrorNode, match: FindMatchPosition): FindMatchRange | null;
/** Resolve a result set in one paragraph traversal, preserving result order. */
export declare const resolveFindMatchRanges: (doc: ProseMirrorNode, matches: readonly FindMatchPosition[]) => (FindMatchRange | null)[];
export declare function findInProseMirrorDocument(doc: ProseMirrorNode, searchText: string, options: FindOptions): ProseMirrorFindMatch[];
type FindInMarkupViewOptions = {
    state: EditorState;
    markupView: DisplayMode;
    searchText: string;
    options: FindOptions;
};
/** Search the displayed story; returned ranges address the authored editor document. */
export declare const findInMarkupView: ({ state, markupView, searchText, options, }: FindInMarkupViewOptions) => ProseMirrorFindMatch[];
type FindInDisplayedDocumentOptions = {
    document: Document;
    /**
     * Live body editor state. A review view reads its body from this state's
     * projection, so null defers that search until the body editor mounts.
     * Hosts without an editor state omit it and search the package model.
     */
    state?: EditorState | null | undefined;
    searchText: string;
    options: FindOptions;
    context?: FindSearchContext | undefined;
};
/**
 * Search every story a display mode shows. All Markup searches the package
 * stories. A resolved review view searches its body through the projection the
 * layout paints, so body ranges address the authored editor document; anchored
 * shapes, headers, footers, notes and comments keep the package search owner
 * with the same display mode. Returns null while a review view has no body
 * editor state to project.
 */
export declare const findInDisplayedDocument: ({ document, state, searchText, options, context, }: FindInDisplayedDocumentOptions) => FindMatch[] | null;
export {};
