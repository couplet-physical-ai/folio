/**
 * EditorModeManager
 *
 * Framework-agnostic store for the editor's mode state.
 * Extracted from the React `useEditorMode` hook.
 *
 * Holds the uncontrolled internal editing mode and the tracked-changes display
 * mode; the host adapter layers controlled-prop reconciliation on top. The
 * mode derivations (read-only, track-changes, toggle target) are pure helpers
 * so any adapter can compute them without the store.
 */
import { Subscribable } from "./Subscribable.js";
/** Editor mode. Mirrors Google Docs editing/suggesting/viewing semantics. */
export type EditorMode = "editing" | "suggesting" | "viewing";
/** How tracked changes render. Drives the display mode dropdown. */
export declare const DISPLAY_MODES: readonly ["all-markup", "simple-markup", "no-markup", "original"];
export type DisplayMode = (typeof DISPLAY_MODES)[number];
/** Why a user action cannot edit the displayed document. */
export type EditorReadOnlyReason = "host-read-only" | "viewing-mode" | "review-display-mode";
/** Catalog key (under `folio`) explaining each reason on a refused control. */
export declare const READ_ONLY_REASON_MESSAGE_KEY: {
    readonly "host-read-only": "readOnlyReason.hostReadOnly";
    readonly "viewing-mode": "readOnlyReason.viewingMode";
    readonly "review-display-mode": "readOnlyReason.reviewDisplayMode";
};
/**
 * A toolbar over a document that cannot be edited: why, and whom to tell when
 * a reader uses an edit control anyway. `null` means editable.
 */
export type ToolbarReadOnly = {
    reason: EditorReadOnlyReason;
    onEditAttempt: () => void;
};
export declare const getReviewViewReadOnlyReason: (displayMode: DisplayMode) => EditorReadOnlyReason | null;
type EditorReadOnlyReasonOptions = {
    editingMode: EditorMode;
    readOnlyProp: boolean;
    displayMode: DisplayMode;
};
export declare const getEditorReadOnlyReason: ({ editingMode, readOnlyProp, displayMode, }: EditorReadOnlyReasonOptions) => EditorReadOnlyReason | null;
/** EditorModeManager snapshot. */
export type EditorModeSnapshot = {
    /** Uncontrolled internal editing mode (the host's controlled prop wins over this). */
    editingMode: EditorMode;
    /** Tracked-changes display mode (`all-markup` by default). */
    displayMode: DisplayMode;
};
/** True when the host opts into read-only OR the mode is `"viewing"`. */
export declare const isReadOnlyMode: (editingMode: EditorMode, readOnlyProp: boolean) => boolean;
/** True when the mode is `"suggesting"`. */
export declare const isTrackChangesMode: (editingMode: EditorMode) => boolean;
/** The mode produced by toggling track changes between `"editing"` and `"suggesting"`. */
export declare const toggledTrackChangesMode: (editingMode: EditorMode) => EditorMode;
export declare class EditorModeManager extends Subscribable<EditorModeSnapshot> {
    constructor(initialEditingMode: EditorMode);
    /** Set the internal editing mode. */
    setEditingMode(mode: EditorMode): void;
    /** Set the tracked-changes display mode. */
    setDisplayMode(mode: DisplayMode): void;
}
export {};
