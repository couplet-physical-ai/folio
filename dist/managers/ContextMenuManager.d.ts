/**
 * ContextMenuManager
 *
 * Framework-agnostic store for the editor context-menu state.
 * Extracted from the React `useContextMenu` hook.
 *
 * `openMenu` derives the selection- and table-aware menu flags from the live
 * ProseMirror state. The tracked change is the one under the pointer, which
 * the adapter resolves from the event's position, never from the selection:
 * a right-click inside a range selection keeps the range, which can start
 * outside the change the pointer is on.
 */
import type { EditorState } from "prosemirror-state";
import { Subscribable } from "./Subscribable.js";
import type { ContextMenuAnchor, ContextMenuSnapshot, ContextMenuTrackedChange } from "./types.js";
export type OpenContextMenuOptions = {
    /** Live editor state, or null when the editor view is not mounted. */
    state: EditorState | null;
    /**
     * For the PagedEditor child callback path, which already knows from a
     * layout-overlay selection whether the user highlighted text. When omitted,
     * `hasSelection` is derived from the ProseMirror selection.
     */
    hasSelectionOverride?: boolean | undefined;
    /** The tracked change under the pointer (resolved by the adapter). */
    trackedChange: ContextMenuTrackedChange | null;
};
export declare class ContextMenuManager extends Subscribable<ContextMenuSnapshot> {
    constructor();
    /** Open the menu at `anchor`, deriving menu flags from the editor state. */
    openMenu(anchor: ContextMenuAnchor, { state, hasSelectionOverride, trackedChange }: OpenContextMenuOptions): void;
    /** Close the menu. */
    closeMenu(): void;
}
