/**
 * Bidi Shortcut Extension — Ctrl/Cmd+Left Shift → LTR, Ctrl/Cmd+Right Shift → RTL
 *
 * Uses KeyboardEvent.code to distinguish ShiftLeft vs ShiftRight, matching the
 * standard Google Docs shortcut behavior. The keydown/keyup state machine lives
 * in {@link createBidiShortcutController}; this module only wires it to the
 * editor view and dispatches the schema command on keyup.
 *
 * Priority: High (50) — should intercept before other keymaps
 */
import type { Extension } from "../types.js";
export declare const BidiShortcutExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
