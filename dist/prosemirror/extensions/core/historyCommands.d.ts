/**
 * Undo and redo: the commands and the keys that run them, apart from the
 * `prosemirror-history` plugin that keeps the stack.
 */
import type { Command } from "prosemirror-state";
import type { KeyboardShortcutMap } from "../types.js";
/**
 * Who answers the undo and redo keys (Mod-z, Mod-y, Mod-Shift-z).
 *  - `"editor"`: the extension binds them. Default.
 *  - `"host"`: nothing binds them. The host keeps its own undo stack and runs
 *    the `undo` / `redo` commands itself, so one press never undoes twice.
 */
export type HistoryShortcutOwner = "editor" | "host";
export declare const undoCommand: () => Command;
export declare const redoCommand: () => Command;
export declare const historyKeyboardShortcuts: KeyboardShortcutMap;
