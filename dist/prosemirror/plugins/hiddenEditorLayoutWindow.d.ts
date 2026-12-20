/**
 * The blocks of the hidden body editor the browser lays out.
 *
 * The pages paint the document, so the hidden editor needs layout only where
 * the browser edits natively: around the selection. Each top-level block the
 * selection reaches, and the block before and after them, carries
 * {@link HIDDEN_EDITOR_LAID_OUT_CLASS}; the adapters' stylesheets let the
 * browser skip the layout of every other block (`content-visibility: auto`).
 * The class lands in the same view update as the selection, so the browser
 * never deletes, composes or moves the caret in a block it has skipped.
 */
import { Plugin } from "prosemirror-state";
import { DecorationSet } from "prosemirror-view";
/** The class of a hidden editor block the browser lays out. */
export declare const HIDDEN_EDITOR_LAID_OUT_CLASS = "folio-hidden-laid-out";
type LayoutWindow = {
    /** Index of the first top-level block laid out. */
    first: number;
    /** Index of the last top-level block laid out. */
    last: number;
    decorations: DecorationSet;
};
/** Mark the hidden body editor's blocks around the selection as laid out. */
export declare const createHiddenEditorLayoutWindowPlugin: () => Plugin<LayoutWindow>;
export {};
