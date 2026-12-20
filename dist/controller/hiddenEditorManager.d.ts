import { type TaggedErrorClass } from "better-result";
import type { EditorState, Plugin, Transaction } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { type CanonicalHistoryDrop, type CanonicalHistoryEffect } from "../canonical/canonicalSession.js";
import { type FieldClock } from "../fields/fieldClock.js";
import { type HiddenEditorStateReason } from "../layout-engine/layoutInstrumentation.js";
import type { Layout } from "../layout-engine/types.js";
import type { EditorMode } from "../managers/EditorModeManager.js";
import type { ExtensionManager } from "../prosemirror/extensions/ExtensionManager.js";
import type { HistoryShortcutOwner } from "../prosemirror/extensions/core/historyCommands.js";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { StyleDefinitions } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import type { FolioDerivedFields } from "../types/fields.js";
import type { RemoteSelection } from "../types/remote-selection.js";
import { type FolioAnonymizationTerm } from "./anonymizationHighlights.js";
import { type CanonicalPasteWarning } from "./canonicalClipboard.js";
import { type CanonicalRoomCollaboration } from "./canonicalRoomEditor.js";
import { type HiddenEditorApi } from "./hiddenEditorApi.js";
declare const CanonicalSessionRefusalErrorBase: TaggedErrorClass<"CanonicalSessionRefusalError">;
/** A refused input, with whether the session lacks the capability or the document forbids it. */
export declare class CanonicalSessionRefusalError extends CanonicalSessionRefusalErrorBase<{
    ground: CanonicalRefusalGround;
    message: string;
}> {
}
export type HiddenProseMirrorRemoteSelection = RemoteSelection;
/**
 * Create ProseMirror state from document
 *
 * When an ExtensionManager is provided, it supplies the schema. The state
 * paints the document before the canonical session's state replaces it, so it
 * carries none of the extensions' editing plugins.
 */
export type CreateHiddenEditorStateOptions = {
    /** The model; the editor state is built from it through `readModel`. */
    document: ReadonlyDocument | null;
    styles?: DeepReadonly<StyleDefinitions> | null | undefined;
    manager?: ExtensionManager | undefined;
    externalPlugins?: Plugin[] | undefined;
    reason?: HiddenEditorStateReason | undefined;
};
export declare function createHiddenEditorState(options: CreateHiddenEditorStateOptions): EditorState;
export type HiddenEditorManagerDeps = {
    getHost: () => HTMLElement | null;
    getDocument: () => ReadonlyDocument | null;
    getStyles: () => DeepReadonly<StyleDefinitions> | null | undefined;
    getExtensionManager: () => ExtensionManager | undefined;
    getExternalPlugins: () => Plugin[];
    /** The room the session joins. */
    getCanonicalRoom?: () => CanonicalRoomCollaboration | undefined;
    getReadOnly: () => boolean;
    /** The terms the host wants highlighted; none when unset. */
    getAnonymizationTerms?: () => readonly FolioAnonymizationTerm[];
    /** The fields whose display text the host derives; none when unset. */
    getDerivedFields?: () => FolioDerivedFields | undefined;
    /**
     * Who answers the undo and redo keys in a canonical session; the editor's
     * when unset. With `"host"`, the keys change nothing in any story's view and
     * the host undoes through the API.
     */
    getHistoryShortcuts?: () => HistoryShortcutOwner;
    /**
     * A canonical commit was published in any story, with what it did to the
     * session's undo history; for a host that mirrors the steps in its own
     * undo stack.
     */
    onCanonicalHistory?: (effect: CanonicalHistoryEffect) => void;
    /**
     * A peer's edit left local history steps unusable; for a host that
     * mirrors the steps, how many it dropped from the bottom of each stack.
     */
    onCanonicalHistoryDrop?: (drop: CanonicalHistoryDrop) => void;
    getEditingMode?: () => EditorMode;
    getSuggestionAuthor?: () => string;
    onSessionRefusal?: (reason: string, ground: CanonicalRefusalGround, error?: Error) => void;
    /**
     * Identity of the loaded document as tracked by the adapter's loader: the
     * same value across internal edits (so typing does not trigger an external
     * re-sync) and a distinct value per load.
     */
    getDocumentIdentity: () => string;
    /** Document context for the API's `getDocument` (PM state -> Document). */
    getDocumentContext: () => ReadonlyDocument | null;
    /** Latest paginated layout for page-dependent field updates (PAGEREF, PAGE, STYLEREF). */
    getLayout?: () => Layout | null;
    /** Clock for DATE/TIME field updates; defaults to the environment. */
    getFieldClock?: () => FieldClock;
    onTransaction: (update: HiddenEditorTransactionUpdate) => void;
    /**
     * A canonical composition changed what the view shows without a document
     * change: its provisional text grew or shrank, or it ended. A layout pass
     * reads the live view, so the painted text and caret follow the composition
     * as it grows, and the pass after it ends replaces the provisional text.
     * Nothing reaches the host's change callbacks, the history or a room until
     * the composition commits.
     */
    onCanonicalCompositionLayout: () => void;
    /**
     * The embedded-font families the painter resolves runs with, so the view
     * draws text with the faces painted text uses.
     */
    getEmbeddedFontFamilyMap: () => ReadonlyMap<string, string> | undefined;
    onSelectionChange: (state: EditorState) => void;
    onKeyDown: (view: EditorView, event: KeyboardEvent) => boolean;
    onCopy?: () => void;
    onCut?: () => void;
    onPaste?: () => void;
    /**
     * A paste in any story put something else in place of kept markup whose
     * package parts could not come with it: its preview picture, the text it
     * holds, or nothing.
     */
    onCanonicalPasteWarnings?: (warnings: readonly CanonicalPasteWarning[]) => void;
    onReadOnlyEditAttempt: () => void;
    onEditorViewReady: (view: EditorView) => void;
    onEditorViewDestroy: () => void;
    onRemoteSelectionsChange: (selections: HiddenProseMirrorRemoteSelection[]) => void;
};
export type HiddenEditorTransactionUpdate = {
    transactions: readonly Transaction[];
    newState: EditorState;
    docChanged: boolean;
};
type PreventableDomEvent = {
    preventDefault: () => void;
};
export declare const createHiddenEditorClipboardHandlers: (deps: Pick<HiddenEditorManagerDeps, "getReadOnly" | "onCopy" | "onCut" | "onPaste" | "onReadOnlyEditAttempt">) => {
    copy: () => boolean;
    cut: (_view: unknown, event: PreventableDomEvent) => boolean;
    paste: (_view: unknown, event: PreventableDomEvent) => boolean;
};
export type HiddenEditorManager = {
    /** Whether the canonical owner still holds a provisional composition. */
    isCanonicalComposing: () => boolean;
    /** Draw the view's text again with the painter's current font context. */
    refreshFonts: () => void;
    /** Request the view (sets the requested flag, then attempts creation). */
    ensureView: () => void;
    /** Re-attempt a previously-requested-but-deferred creation (no-op otherwise). */
    retryViewCreation: () => void;
    isViewRequested: () => boolean;
    destroyView: () => void;
    syncExternalDocument: () => void;
    syncEditable: () => void;
    getView: () => EditorView | null;
    isInitialized: () => boolean;
    api: HiddenEditorApi;
    /**
     * The canonical session's own document, or null outside one, without the
     * copy `api.getCanonicalDocument` makes for hosts. Each edit replaces it, so
     * it stays as read; the editor's own story managers read it and never
     * change it.
     */
    readCanonicalDocument: () => ReadonlyDocument | null;
};
export declare const createHiddenEditorManager: (hostDeps: HiddenEditorManagerDeps) => HiddenEditorManager;
export {};
