/**
 * editorShortcuts
 *
 * Framework-agnostic keyboard-shortcut logic for the editor.
 * Extracted from the React `useKeyboardShortcuts` hook.
 *
 * The hook itself carries no state — it wires a document `keydown` listener and
 * routes to host callbacks. This module owns the pieces that are not React: the
 * platform/input predicates, the modifier+key classification, and the
 * whole-table deletion check against ProseMirror state. The adapter keeps only
 * the listener lifecycle and the host-callback dispatch.
 */
import type { EditorView } from "prosemirror-view";
import type { HistoryShortcutOwner } from "../prosemirror/extensions/core/historyCommands.js";
export declare const DEFAULT_KEYBOARD_SHORTCUT_SCOPE = "editor";
export declare function isMacPlatform(): boolean;
/**
 * `target` is an input-like element (text field, select, contenteditable
 * other than `editorDom`) that owns its keys. Editor and toolbar shortcuts
 * must not intercept them there; only when focus is in the editor surface,
 * on a plain control, or nowhere at all.
 */
export declare function isFocusInInputLike(target: EventTarget | null, editorDom: HTMLElement | null | undefined): boolean;
/** The editor action a keydown maps to, or `none` when it is not a shortcut. */
export type EditorKeydownIntent = {
    type: "deleteSelectedTable";
} | {
    type: "openFind";
} | {
    type: "print";
} | {
    type: "none";
};
/**
 * An editor shortcut the host binds itself. The editor leaves its keys alone,
 * so the host's binding (an IDE's undo stack, its own print command) is the
 * only one that runs.
 *  - `"history"`: undo and redo (Mod-z, Mod-y, Mod-Shift-z).
 *  - `"print"`: Cmd/Ctrl+P.
 */
export type HostShortcut = "history" | "print";
/** Who answers the undo and redo keys when the host owns `hostShortcuts`. */
export declare const historyShortcutOwner: (hostShortcuts: readonly HostShortcut[]) => HistoryShortcutOwner;
export type ClassifyEditorKeydownOptions = {
    /** Whether the platform uses Cmd (Mac) rather than Ctrl as the primary modifier. */
    isMac: boolean;
    /** Whether focus is in a non-editor input/textarea/contenteditable. */
    isInputLike: boolean;
    /** Shortcuts the host binds itself; their keys map to `none`. */
    hostShortcuts: readonly HostShortcut[];
};
/**
 * Map a keydown to an editor intent:
 *  - Cmd/Ctrl+F or Cmd/Ctrl+H → open find
 *  - Cmd/Ctrl+P (no auto-repeat) → custom print, unless the host owns print
 *  - Delete/Backspace (no modifiers, focus not in an input) → delete selected table
 */
export declare function classifyEditorKeydown(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "repeat">, { isMac, isInputLike, hostShortcuts }: ClassifyEditorKeydownOptions): EditorKeydownIntent;
/**
 * Which key presses the editor's page-level shortcuts answer.
 *  - `"document"`: every press on the page.
 *  - `"editor"`: only a press whose target is inside the editor.
 *  - `"none"`: no page-level listener; the host dispatches shortcuts itself.
 */
export type KeyboardShortcutScope = "document" | "editor" | "none";
/**
 * The containment surface a scope root has to offer. Structural rather than
 * `Element` so the predicate carries no DOM dependency and answers the same
 * under a server render and a DOM-less test runtime.
 */
export type ShortcutScopeRoot = {
    contains(other: unknown): boolean;
};
export type IsKeydownInShortcutScopeOptions = {
    scope: KeyboardShortcutScope;
    /**
     * Elements a press must land inside under `"editor"`: the editor root plus
     * any surface it owns outside that subtree (a portaled dialog). A nullish
     * entry — an unmounted ref — never matches.
     */
    roots: readonly (ShortcutScopeRoot | null | undefined)[];
};
/**
 * Whether a keydown is one the editor answers under `scope`. The adapters own
 * the listener; this decides, from the event target alone, whether the press
 * belongs to this editor or to whatever else the host has on the page.
 */
export declare function isKeydownInShortcutScope(event: {
    target: unknown;
}, { scope, roots }: IsKeydownInShortcutScopeOptions): boolean;
/**
 * If the selection is a ProseMirror `CellSelection` covering every cell of its
 * table, delete the table and return `true`. Returns `false` for any other
 * selection so the caller can fall back to a layout-overlay table selection.
 */
export declare function deleteSelectedTable(view: EditorView): boolean;
