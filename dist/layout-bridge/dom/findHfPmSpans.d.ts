/**
 * Slot-scoped sibling of `findBodyPmSpans` — locates `data-pm-start` markers
 * inside a single painted header/footer slot. The pointer pipeline uses these
 * to translate a click coordinate inside `.layout-page-header[data-rid="…"]`
 * (or footer) to a PM position on the matching hidden HF EditorView.
 *
 * Slot identity is the part-relationship id (`rId`) emitted by the painter on
 * the HF DOM node — never the `(hdrFtrType, kind)` tuple (two sections that
 * share a header by rId share both the painted spans and the EditorView).
 */
export type HfSlotKind = "header" | "footer";
export declare function findHfPmSpans(container: ParentNode, kind: HfSlotKind, rId: string): HTMLElement[];
export declare function findHfPmAnchors(container: ParentNode, kind: HfSlotKind, rId: string): HTMLElement[];
export declare function findHfPmAnchor(container: ParentNode, kind: HfSlotKind, rId: string, pmStart: number): HTMLElement | null;
/**
 * Locate the span that covers a PM position for caret rendering, including
 * `pmEnd` boundaries. `findHfPmAnchor` only matches `data-pm-start="${pos}"`
 * exactly; when the caret sits at the end of a run / paragraph,
 * `selection.from` equals that span's `data-pm-end` and the exact lookup
 * returns null. This helper falls back to a range scan over the slot's
 * `[data-pm-start][data-pm-end]` spans and reports the edge the caret
 * should hug so the renderer can pick `left` vs `right`.
 */
export type HfCaretSpanHit = {
    element: HTMLElement;
    /** Which edge of the span's getBoundingClientRect to anchor the caret to. */
    edge: "left" | "right";
};
export declare function findHfCaretSpan(container: ParentNode, kind: HfSlotKind, rId: string, pos: number): HfCaretSpanHit | null;
/**
 * Slot-scoped click-to-position mapper. `clickToPositionDom`'s fallback
 * (`findNearestSpan`) is hardcoded to `.layout-page-content` — body — so when
 * the user clicks HF whitespace (right of the text, between lines, etc.),
 * the body fallback can return a body PM position that the HF dispatch then
 * applies to the HF EditorView (clamped) and the caret leaps to an
 * unrelated HF doc position (Codex #487 P2: 21:02 review).
 *
 * Scope everything to the slot element: try the exact-span lookup via
 * `document.elementsFromPoint` filtered to descendants of `slot`; fall back
 * to nearest-span-in-line + start/end edge math within the same slot.
 */
export declare function clickToPositionInHfSlot(container: ParentNode, kind: HfSlotKind, rId: string, clientX: number, clientY: number): number | null;
export declare function findHfSlotForTarget(target: Node | null): {
    kind: HfSlotKind;
    rId: string;
    element: HTMLElement;
} | null;
/**
 * Resolve only the header/footer KIND of the slot under `target`, whether or
 * not it has an assigned rId yet. `findHfSlotForTarget` matches only a slot
 * that already carries a `data-rid` (an existing HF part); but the painter also
 * renders an EMPTY `.layout-page-header` / `.layout-page-footer` box — the
 * hover-hint and double-click-to-add target — that has no rId. Entering edit
 * mode to *create* a header needs only the kind (the handler mints the part),
 * so this looser resolver matches that empty box too.
 */
export declare function findHfSlotKindForTarget(target: Node | null): {
    kind: HfSlotKind;
    element: HTMLElement;
} | null;
