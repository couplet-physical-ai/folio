/**
 * Viewport rectangle of the painted text selection.
 *
 * The paged editor's editing PM view is hidden off-screen
 * (HiddenProseMirror); the selection the user sees is painted by
 * SelectionOverlay as highlight divs inside the zoom-scaled pages
 * viewport. Hosts anchoring floating UI to the selection (popovers,
 * floating toolbars) therefore cannot use `view.coordsAtPos` — those
 * coordinates belong to the hidden, unpaginated mirror, not the pages
 * the user sees. This module reads the painted highlight rects instead
 * and returns their union in client (viewport) coordinates, which
 * already include zoom and scroll.
 */
import type { EditorView } from "prosemirror-view";
/** Attribute SelectionOverlay stamps on every painted highlight rect. */
export declare const FOLIO_SELECTION_RECT_ATTRIBUTE = "data-folio-selection-rect";
/** Attribute SelectionOverlay stamps on the painted collapsed caret. */
export declare const FOLIO_CARET_RECT_ATTRIBUTE = "data-folio-caret-rect";
/**
 * Attribute the paged editor sets on its selection overlay while typed
 * content lays out again: the caret the overlay still holds stands where the
 * text was, so it is hidden, and it does not anchor anything.
 */
export declare const FOLIO_INPUT_HIDDEN_ATTRIBUTE = "data-folio-input-hidden";
/**
 * Union bounding rect (client coordinates) of the painted selection
 * highlights mirroring `view`'s selection. Returns null for a collapsed
 * selection or while the overlay has not painted yet — the selection
 * geometry is computed asynchronously after each selection change, so
 * callers should retry on a later frame instead of treating null as
 * "no selection".
 */
export declare const getFolioSelectionViewportRect: (view: EditorView) => DOMRect | null;
/**
 * Client-coordinate rect of the painted collapsed caret mirroring `view`'s
 * cursor. The paged editor's editing view is hidden off-screen, so
 * `view.coordsAtPos` cannot anchor caret-relative floating UI (the slash
 * menu); this reads the painted caret div instead. Returns null while the
 * overlay has not painted the caret yet (it is computed asynchronously after
 * each selection change) or when the selection is a range rather than a caret,
 * so callers should retry on a later frame instead of treating null as "no
 * caret".
 */
export declare const getFolioCaretViewportRect: (view: EditorView) => DOMRect | null;
