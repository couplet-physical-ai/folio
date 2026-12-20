/**
 * Header / Footer caret + selection projection utilities.
 *
 * Viewport-relative caret and selection rects for a persistent HF EditorView's
 * selection, resolved against the painter's `data-pm-start` / `data-pm-end`
 * spans inside `.layout-page-header` / `.layout-page-footer`. Lives in core so
 * the React + Vue adapters share a single implementation (they used to carry
 * byte-identical copies).
 *
 * @packageDocumentation
 * @public
 */
import type { EditorView } from "prosemirror-view";
/**
 * Drop the cached HF host + span lists. Hosts/painters call this after
 * a repaint (or HF mode toggle) so the next caret / selection compute
 * re-walks the DOM. Public so adapters can call it from their painter
 * commit signal.
 *
 * @public
 */
export declare function invalidateHfDomCache(): void;
/**
 * Viewport-relative caret rect for a persistent HF EditorView's selection
 * head. Resolves against the painter's `data-pm-start`/`data-pm-end` spans
 * inside `.layout-page-header` / `.layout-page-footer`. The same HF doc is
 * painted on every page (multi-page docs, titlePg), so this walks every
 * candidate host and picks the one whose spans bracket the PM head; falls
 * back to the first so empty paragraphs still resolve to a paragraph anchor.
 *
 * Public so the React + Vue adapters can share a single implementation
 * (`packages/{react,vue}` adapters used to carry byte-identical copies).
 *
 * @public
 */
export declare function computeHfCaretRectFromView(view: EditorView, section: "header" | "footer", doc?: globalThis.Document): {
    top: number;
    left: number;
    height: number;
} | null;
/**
 * Selection-rect set for a non-empty HF selection, projected against the
 * painted HF spans. Mirror of `computeSelectionRectsFromDom` but scoped to
 * `.layout-page-header` / `.layout-page-footer` instead of the body. Used
 * so the painter draws a visible highlight when the user drag-selects
 * inside a header/footer in edit mode.
 *
 * Returns viewport-relative `{top, left, width, height}` rects. Empty
 * array when selection is collapsed or no painted spans overlap the range.
 *
 * @public
 */
export declare function computeHfSelectionRectsFromView(view: EditorView, section: "header" | "footer", doc?: globalThis.Document): Array<{
    top: number;
    left: number;
    width: number;
    height: number;
}>;
