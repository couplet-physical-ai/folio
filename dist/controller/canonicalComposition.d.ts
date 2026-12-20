import { EditorState, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
type CompositionOptions = {
    begin: () => boolean;
    end: () => void;
    replace: (input: {
        from: number;
        to: number;
        text: string;
        semantic: "composition";
        compositionPhase?: "correction";
    }) => void;
    refuse: (reason: string, ground: CanonicalRefusalGround) => void;
    /**
     * The view shows provisional composition text, or the baseline again, that
     * no commit published: it needs a layout pass but changes no document.
     */
    shown?: () => void;
};
type CompositionCompletionEvidence = "provisional" | "explicitFinal";
type CompositionPhase = {
    type: "active";
    completion: CompositionCompletionEvidence;
} | {
    type: "ended";
    data: string | null;
    completion: CompositionCompletionEvidence;
};
type CompositionState = {
    type: "committed";
} | {
    type: "provisional";
    baseline: EditorState;
    view: EditorView;
    phase: CompositionPhase;
} | {
    type: "refused";
    baseline: EditorState;
    view: EditorView;
    phase: CompositionPhase;
    text: string | null;
};
type CompositionFinish = {
    type: "idle" | "cancelled";
} | {
    type: "committed" | "refused";
    text: string | null;
};
/** Native IME owns the provisional view; the captured canonical projection stays unchanged. */
export declare const createCanonicalComposition: (options: CompositionOptions) => {
    readonly status: CompositionState["type"];
    readonly active: boolean;
    matchesCancellationRange: (view: EditorView, range: {
        from: number;
        to: number;
    }) => boolean;
    start: (view: EditorView) => void;
    ended: (view: EditorView, data: string | null) => void;
    forgetCompleted: () => void;
    readonly pendingFinal: boolean;
    authorizeLateFinal: (view: EditorView, text: string | null) => boolean;
    authorizeNative: (view: EditorView, completion: CompositionCompletionEvidence, finalText?: string | null) => void;
    flushed: (view: EditorView) => void;
    recover: (view: EditorView) => CompositionFinish;
    cancel: (view: EditorView) => CompositionFinish;
    reset: () => void;
    accept: (view: EditorView, transaction: Transaction) => boolean;
};
export {};
