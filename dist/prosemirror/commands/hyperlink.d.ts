/**
 * Hyperlink popup commands
 *
 * Framework-agnostic ProseMirror operations behind the Google Docs-style
 * hyperlink popup (edit text + URL, remove). Extracted from the React
 * `useHyperlinkHandlers` hook so the adapter keeps only the popup state and the
 * browser glue (navigate, clipboard copy, toast).
 *
 * Both operate on the contiguous run of text nodes around the cursor that carry
 * a hyperlink mark with the same href, mirroring how Word/Docs treat a link as
 * one unit.
 */
import type { EditorView } from "prosemirror-view";
export type EditHyperlinkInput = {
    displayText: string;
    href: string;
};
/**
 * Replace the text and href of the hyperlink at the cursor.
 *
 * Returns whether the adapter should close the popup and refocus the editor:
 * true after a successful edit and when the schema has no hyperlink behaviour
 * to act on at the cursor; false only when a hyperlink mark is present but no
 * contiguous range contains the cursor (the original's silent bail).
 */
export declare const editHyperlinkAtCursor: (view: EditorView, { displayText, href }: EditHyperlinkInput) => boolean;
export type RemoveHyperlinkInput = {
    /** href from the popup, used as a fallback when the cursor reports no mark. */
    popupHref: string | undefined;
};
/**
 * Remove the hyperlink mark from the contiguous run at the cursor. Returns
 * whether a link was actually removed (so the adapter can toast + refocus).
 */
export declare const removeHyperlinkAtCursor: (view: EditorView, { popupHref }: RemoveHyperlinkInput) => boolean;
