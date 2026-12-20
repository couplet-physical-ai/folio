import type { EditorState, Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
/** Deletions whose extent the browser measures: by word or by line. */
export declare const WORD_AND_LINE_DELETIONS: ReadonlySet<string>;
/**
 * Why a document change the session cannot read as an intent is refused. A
 * change a plugin or a host made names the transaction's meta keys, so its
 * source can express the edit as document operations instead.
 */
export declare const unclassifiedMutationMessage: (transactions: readonly Transaction[], unnamed?: string) => string;
export declare const CANONICAL_COMPOSITION_INPUT_TYPES: readonly ["insertCompositionText", "insertFromComposition", "deleteCompositionText", "deleteByComposition"];
type ReplaceTextInput = {
    from: number;
    to: number;
    text: string;
} & ({
    semantic: "composition";
    compositionPhase?: "correction";
} | {
    semantic?: "typing" | "deleteBackward" | "deleteForward";
    compositionPhase?: never;
});
/** A paragraph structure edit a key asks for. */
export type CanonicalStructureInput = "split" | "joinBackward" | "joinForward" | "lineBreak" | "pageBreak" | "tab" | "indent" | "outdent" | "indentParagraphs" | "outdentParagraphs" | "deleteTable" | "nextCell" | "previousCell";
type CanonicalInputOptions = {
    replace: (input: ReplaceTextInput) => void;
    structure?: (type: CanonicalStructureInput) => void;
    command?: (name: "toggleBold" | "toggleItalic" | "toggleUnderline") => void;
    breakUndoGroup?: () => void;
    beginComposition?: () => boolean;
    endComposition?: () => void;
    /** A composition's provisional text changed what the view shows. */
    compositionShown?: () => void;
    pastePlainText?: (view: EditorView) => void;
    cut?: (view: EditorView, event: ClipboardEvent) => boolean;
    undo: () => boolean;
    redo: () => boolean;
    updateFields?: () => void;
    refuse: (reason: string, ground: CanonicalRefusalGround) => void;
};
export declare const createCanonicalInputBoundary: (options: CanonicalInputOptions) => {
    reset: () => void;
    readonly isComposing: boolean;
    acceptComposition: (view: EditorView, transaction: Transaction) => boolean;
    handleTextInput: (view: EditorView, from: number, to: number, text: string) => boolean;
    handleKeyDown: (view: EditorView, event: KeyboardEvent) => boolean;
    handleKeyPress: (view: EditorView, event: KeyboardEvent) => boolean;
    handleDOMEvents: {
        keydown: (view: EditorView, event: KeyboardEvent) => boolean;
        compositionstart: (view: EditorView) => boolean;
        compositionend: (view: EditorView, event: Event) => boolean;
        mousedown: (view: EditorView) => boolean;
        blur: (view: EditorView) => boolean;
        beforeinput: (view: EditorView, event: InputEvent) => boolean;
        input: (view: EditorView) => boolean;
        paste: (_view: EditorView, event: Event) => boolean;
        cut: (view: EditorView, event: ClipboardEvent) => boolean;
        drop: (_view: EditorView, event: Event) => boolean;
    };
    /** Returns a classified intent only; the proposed PM document is never authoritative. */
    takeNativeProposal: (state: EditorState, transaction: Transaction) => ReplaceTextInput | null;
    refuseNativeMutation: (view: EditorView, transaction?: Transaction) => void;
    commitNativeProposal: (view: EditorView, transaction: Transaction) => boolean;
};
export {};
