import type { Mark, Node as ProseMirrorNode } from "prosemirror-model";
import type { EditorState, Transaction } from "prosemirror-state";
import { Plugin } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
type TextInputHandler<TView> = (view: TView, from: number, to: number, text: string, defaultTransaction: () => Transaction) => unknown;
type TextInputDispatchTarget<TView> = {
    dispatch: (tr: Transaction) => void;
    someProp: (propName: "handleTextInput", f: (handler: TextInputHandler<TView>) => unknown) => unknown;
    state: EditorState;
};
type TextInput = {
    text: string;
    from: number;
    to: number;
};
type FormattingMarksBesideLockedControlOptions = {
    state: EditorState;
    from: number;
    to: number;
};
export declare const formattingMarksBesideLockedControl: ({ state, from, to, }: FormattingMarksBesideLockedControlOptions) => Mark[] | undefined;
/**
 * The comment marks every piece of content in `[from, to]` carries: the
 * comments whose content typing over the range replaces. Anchors without
 * content (comment references, range boundaries) do not decide it.
 */
export declare const commentMarksCovering: (doc: ProseMirrorNode, from: number, to: number) => readonly Mark[];
/**
 * Keep typed text inside the comments it belongs to.
 *
 * Typing over a range keeps the comments that cover all of it on the typed
 * text, and the caret stays inside them: the next characters typed at the
 * caret join them, until the caret moves. Without this the text typed over a
 * comment's whole range lands outside it, and the comment loses its text.
 */
export declare const keepTypedTextInComments: ({ state, tr, replaced, typed, }: {
    /** The state the typing started from. */
    state: EditorState;
    tr: Transaction;
    /** The range the typing replaced, in `state.doc`. */
    replaced: {
        from: number;
        to: number;
    };
    /** The typed text, in `tr.doc`. */
    typed: {
        from: number;
        to: number;
    };
}) => void;
export declare const dispatchEditorTextInput: <TView extends TextInputDispatchTarget<TView>>(view: TView, input: string | TextInput) => void;
export declare const getEditorInputTargetRange: (view: EditorView, event: InputEvent) => {
    from: number;
    to: number;
} | null;
/** Shared DOM boundary for editor runtimes and standalone suggestion views. */
export declare const handleEditorBeforeInput: (view: EditorView, event: InputEvent) => boolean;
/**
 * Plugin compositionend handlers run before ProseMirror queues its final DOM
 * flush. A second microtask runs after that flush and sees the committed state.
 */
export declare const afterNativeCompositionFlush: (callback: () => void) => void;
/** Route committed text through the model before the browser mutates mark spans. */
export declare const createTextInputPlugin: () => Plugin;
export {};
