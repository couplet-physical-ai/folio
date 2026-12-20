import { type HistoryShortcutOwner } from "../prosemirror/extensions/core/historyCommands.js";
import type { AnyExtension } from "../prosemirror/extensions/types.js";
import type { SelectionChangeCallback } from "../prosemirror/plugins/selectionTracker.js";
/** Options for the DOCX editor extension set. */
export type StarterKitOptions = {
    /** Extensions to disable by name */
    disable?: string[];
    /** @deprecated The session owns history. This option has no effect. */
    historyDepth?: number;
    /** @deprecated The session owns history grouping. This option has no effect. */
    historyNewGroupDelay?: number;
    /** Who answers the undo and redo keys (default: `"editor"`). */
    historyShortcuts?: HistoryShortcutOwner;
    /** Selection change callback */
    onSelectionChange?: SelectionChangeCallback;
};
/**
 * Assemble the DOCX extension set shared with the reference editor.
 */
export declare function createStarterKitExtensions(options?: StarterKitOptions): AnyExtension[];
