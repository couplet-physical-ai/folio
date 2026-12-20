import { Plugin } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/** Take the caret the browser shows into the editor state before input. */
export declare const adoptNativeSelection: (view: EditorView) => void;
/** Whether a keydown belongs to an input method composition. */
export declare const isCompositionKeyDown: (event: KeyboardEvent) => boolean;
/**
 * Takes the caret a navigation key moved into the editor state when the
 * browser reports the move, before ProseMirror reads it.
 *
 * ProseMirror reads a caret that arrives at the start of the document within
 * 200 ms of the editor taking focus, with no click in the editor, as the
 * browser resetting the selection on focus, and puts its own selection back.
 * These editors take focus from a click on the painted page, never in the
 * editor, so Home pressed just after a header, footer or note opens would be
 * undone. A capturing listener on the window hears `selectionchange` before
 * the editor's own listener on the document, and the editor then reads the
 * caret it already holds.
 *
 * Home and End (with Shift, extending) go to the rendered line's edges on
 * every platform, set in the state as the key is handled: on some platforms
 * the browser's own Home and End scroll and leave the caret where it was.
 */
export declare const createNativeNavigationPlugin: () => Plugin;
/**
 * Where a browser caret for the editor's collapsed selection belongs: in the
 * text before it, or at a paragraph's start in the first text. ProseMirror
 * treats the end of one text node and the start of the next run as one
 * position, but the browser types and composes into the node it holds.
 * `null` when the selection is not a caret in text.
 */
export declare const textCaretOf: (view: EditorView) => {
    node: Node;
    offset: number;
} | null;
/**
 * Sets the browser's selection again after an update that changed the
 * document, unless it was just set where it belongs.
 *
 * ProseMirror leaves a DOM selection it reads as the same position, such as
 * the start of the next run instead of the end of the previous one, or a
 * caret beside a redrawn paragraph. Chromium's input method then resolves the
 * next composition's start from the start of the editable content, and it
 * picks the text node to compose into before `compositionstart`, so the
 * text in progress shows elsewhere. A caret goes into the text before it,
 * where a composition continues the run it follows. A caret with no text
 * beside it, such as one before a bookmark boundary at a paragraph's start,
 * is set again where it is.
 *
 * A selection the browser or ProseMirror set during the update has a new
 * range; one left alone keeps its range and is set again. The range held is
 * the one the last update or the last `selectionchange` left, so a caret set
 * between updates, by focus or a click, counts as left alone too.
 */
export declare const createNativeSelectionRefreshPlugin: () => Plugin;
