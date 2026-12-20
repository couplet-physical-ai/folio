/**
 * Imperative body-selection painter shared by framework adapters. The editable
 * ProseMirror view is hidden, so its caret, range selection, and table-cell
 * selection must be projected onto the paginated DOM.
 */
import { type EditorState } from "prosemirror-state";
import type { DisplayMode } from "../managers/EditorModeManager.js";
export type BodySelectionOverlayResult = {
    type: "text";
} | {
    type: "image";
    element: HTMLElement;
    pmPos: number;
};
export type SyncBodySelectionOverlayOptions = {
    pagesContainer: HTMLElement;
    state: EditorState;
    /** The review view the pages were laid out for; a caret in text it hides paints at its edge. */
    markupView: DisplayMode;
    zoom: number;
    zIndex?: number;
    caretColor?: string;
    selectionColor?: string;
};
export declare class BodySelectionOverlay {
    clear(pagesContainer: HTMLElement): void;
    sync({ pagesContainer, state, markupView, zoom, zIndex, caretColor, selectionColor, }: SyncBodySelectionOverlayOptions): BodySelectionOverlayResult;
}
