/**
 * Base Keymap Extension — wraps prosemirror-commands baseKeymap
 *
 * Priority: Low (150) — must be the last keymap so other extensions can override keys
 */
import type { Command } from "prosemirror-state";
import type { Extension } from "../types.js";
export declare const splitBlockClearBorders: Command;
export declare const BaseKeymapExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
