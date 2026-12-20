/**
 * Pure DOM helpers — locate the element that vertically scrolls the paginated
 * editor. Shared by scroll-to-position, arrow-key line navigation, and drag
 * auto-scroll so every framework adapter uses the same logic.
 */
/**
 * First ancestor of `el` with `overflow-y: auto|scroll` and a scrollable
 * overflow height. The walk starts at `el.parentElement` (it does not treat
 * `el` itself as the scroller). Returns `null` when no such ancestor exists
 * before `document.documentElement`.
 */
export declare function findVerticalScrollParent(el: HTMLElement): HTMLElement | null;
/**
 * Same as {@link findVerticalScrollParent} but falls back to
 * `document.documentElement` so callers always get a valid scroll target.
 */
export declare function findVerticalScrollParentOrRoot(el: HTMLElement): HTMLElement;
