/**
 * The class of the box hosts put the hidden editor's host in: a tiny clipping
 * box off-screen, which the browser may scroll to reveal the native caret.
 */
export declare const HIDDEN_EDITOR_WRAPPER_CLASS = "paged-editor__hidden-pm-wrapper";
type ImeCaretHost = {
    style: {
        transform: string;
    };
    readonly parentElement?: {
        closest: (selectors: string) => unknown;
    } | null;
};
type ImeCaretEditorView = {
    readonly composing: boolean;
    readonly dom?: HTMLElement;
    readonly state: {
        readonly selection: {
            readonly empty: boolean;
            readonly head: number;
        };
    };
    hasFocus: () => boolean;
    coordsAtPos: (position: number) => {
        left: number;
        top: number;
    };
};
type VisibleCaretViewportRect = {
    left: number;
    top: number;
};
type SyncImeCaretAnchorOptions = {
    hiddenHost: ImeCaretHost | null | undefined;
    editorView: ImeCaretEditorView | null | undefined;
    visibleCaret: VisibleCaretViewportRect | null | undefined;
};
/**
 * Align the real off-screen ProseMirror caret with the painted document caret.
 *
 * Native IME candidate windows follow the focused contenteditable selection,
 * not folio's visual caret overlay. Translating the hidden input host preserves
 * split rendering while anchoring CJK candidate UI at the visible insertion
 * point.
 */
export declare const syncImeCaretAnchor: ({ hiddenHost, editorView, visibleCaret, }: SyncImeCaretAnchorOptions) => boolean;
export declare const resetImeCaretAnchor: (hiddenHost: ImeCaretHost | null | undefined) => void;
export {};
