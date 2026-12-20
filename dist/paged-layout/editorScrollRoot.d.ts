export declare const getEditorScrollRoot: (element: HTMLElement | null) => HTMLElement | null;
/** Resolve the root even when a caller holds a painted descendant or viewport. */
export declare const scrollEditorTo: (element: HTMLElement | null, options: ScrollToOptions) => void;
/**
 * Scroll a box that only clips (such as the hidden editor's wrapper) back to
 * its origin. It is not the editor's scroll root; the browser scrolls it to
 * reveal a caret, and nothing it shows may move with that scroll.
 */
export declare const scrollClipBoxToOrigin: (box: {
    scrollLeft: number;
    scrollTop: number;
}) => void;
export declare const scrollEditorBy: (element: HTMLElement | null, delta: number) => void;
type ScrollEditorElementOptions = {
    block?: "start" | "center" | "end" | "nearest";
    /**
     * Omitted: smooth (instant under `prefers-reduced-motion`) within two
     * viewport heights, instant beyond.
     */
    behavior?: ScrollBehavior;
    /** Space to leave between the target and the visible root edge. */
    margin?: number;
    /** Measured target range when only part of the element should be revealed. */
    rect?: DOMRectReadOnly;
};
/** Scroll only the marked root, including when the target is inside a scaled viewport. */
export declare const scrollEditorElementIntoView: (element: HTMLElement | null, { block, behavior, margin, rect, }?: ScrollEditorElementOptions) => void;
export {};
