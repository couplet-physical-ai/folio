import type { EditorView } from "prosemirror-view";
/**
 * Where the previous vertical step left the caret: the column later steps keep
 * (`stickyX`), the visual line it settled on, and the caret position both
 * describe. The line index is not redundant with the position — a soft-wrap
 * boundary position belongs to two visual lines (the end of the wrapped line
 * and the start of the next), so the painted DOM alone cannot say which one the
 * caret sits on.
 *
 * @internal
 */
type VisualLineStep = {
    stickyX: number;
    lineIndex: number;
    pmPos: number;
};
/** @internal */
export type VisualLineState = {
    /**
     * Only describes the caret while it is still at `step.pmPos`. Any other move
     * (a click, a find result, an agent edit, typing) leaves the caret elsewhere,
     * and the next vertical step re-resolves both column and line from the DOM
     * instead of continuing from a line the caret has left.
     */
    step: VisualLineStep | null;
};
/** @internal */
export declare function createVisualLineState(): VisualLineState;
/** @internal */
export declare function getCaretClientX(container: HTMLElement, pmPos: number): number | null;
/** @internal */
export declare function findLineElementAtPosition(container: HTMLElement, pmPos: number): HTMLElement | null;
/** @internal */
export declare function findPositionOnLineAtClientX(lineEl: HTMLElement, clientX: number): number | null;
/**
 * Handle PM ArrowUp / ArrowDown with visual-line awareness + sticky
 * X, and Home / End against the painted line. Returns true if the event
 * was handled and PM should not run its default behaviour. Mutates
 * `state` so consecutive presses keep the same sticky X.
 *
 * @internal
 */
export declare function handleVisualLineKeyDown(state: VisualLineState, view: EditorView, event: KeyboardEvent, container: HTMLElement | null): boolean;
export {};
