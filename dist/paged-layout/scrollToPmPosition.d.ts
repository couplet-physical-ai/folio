/**
 * Scroll the visible paged layout to a ProseMirror position.
 *
 * The paged editor's editing PM view is hidden off-screen
 * (HiddenProseMirror); only the painted pages are visible. Scrolling
 * therefore cannot use `view.coordsAtPos` — those coordinates belong
 * to the hidden, unpaginated mirror, not the pages the user sees.
 * This module owns the painted-DOM scroll path: per-run anchors when
 * the target is in the rendered buffer, page shells (always present
 * under virtualization) when it is not.
 *
 * `PagedEditor` delegates its `scrollToPosition` ref method here;
 * external hosts that only hold the hidden `EditorView` (e.g. the AI
 * suggestion thread) use {@link scrollFolioPositionIntoView}.
 */
import type { EditorView } from "prosemirror-view";
/** Class on the pages container `PagedEditor` paints into. */
export declare const PAGES_CONTAINER_CLASS = "paged-editor__pages";
/** Scroll visible pages to a ProseMirror position. */
export declare const scrollPagesToPmPosition: (pageContainer: HTMLElement, pmPos: number) => void;
/**
 * Scroll the paged layout that mirrors `view` so `pmPos` is centered
 * in the viewport. The hidden editing view sits inside the editor's
 * scroll container, so the painted pages are reachable from its DOM.
 * Returns false when no paged layout is found (non-paged host) so
 * callers can fall back to coordinate-based scrolling.
 */
export declare const scrollFolioPositionIntoView: (view: EditorView, pmPos: number) => boolean;
