/**
 * History hook for undo/redo functionality
 *
 * Thin React binding around the framework-agnostic HistoryManager (core). The
 * manager owns the undo/redo stacks, rapid-change grouping, redo invalidation,
 * and the snapshot state; this hook keeps the React glue:
 * - the `useSyncExternalStore` subscription,
 * - the keyboard shortcuts (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z),
 * - the render-cycle timing that lowers the undo/redo re-entrancy guard,
 * - routing the optional `onUndo` / `onRedo` host callbacks.
 */
import type { HistoryEntry } from "@stll/folio-core/managers/HistoryManager";
export type { HistoryEntry } from "@stll/folio-core/managers/HistoryManager";
/**
 * Options for the useHistory hook
 */
export type UseHistoryOptions<T> = {
    /** Maximum number of entries in history (default: 100) */
    maxEntries?: number;
    /** Time in ms to group rapid changes (default: 500) */
    groupingInterval?: number;
    /** Whether to enable keyboard shortcuts (default: true) */
    enableKeyboardShortcuts?: boolean;
    /** Custom comparison function for detecting changes */
    isEqual?: (a: T, b: T) => boolean;
    /** Callback when undo is triggered */
    onUndo?: (state: T) => void;
    /** Callback when redo is triggered */
    onRedo?: (state: T) => void;
    /** Ref to the container element for keyboard events */
    containerRef?: React.RefObject<HTMLElement>;
};
/**
 * Return type of the useHistory hook
 */
export type UseHistoryReturn<T> = {
    /** Current state */
    state: T;
    /** Whether undo is available */
    canUndo: boolean;
    /** Whether redo is available */
    canRedo: boolean;
    /** Number of entries in undo stack */
    undoCount: number;
    /** Number of entries in redo stack */
    redoCount: number;
    /** Push a new state to history */
    push: (newState: T, description?: string) => void;
    /** Undo to previous state */
    undo: () => T | undefined;
    /** Redo to next state */
    redo: () => T | undefined;
    /** Clear all history */
    clear: () => void;
    /** Reset to initial state and clear history */
    reset: (newInitialState?: T) => void;
    /** Get all undo entries (for debugging/display) */
    getUndoStack: () => HistoryEntry<T>[];
    /** Get all redo entries (for debugging/display) */
    getRedoStack: () => HistoryEntry<T>[];
    /** Transform all stored states (current + undo/redo stacks) */
    transformAll: (fn: (state: T) => T) => void;
};
/**
 * Custom hook for managing undo/redo history
 */
export declare function useHistory<T>(initialState: T, options?: UseHistoryOptions<T>): UseHistoryReturn<T>;
/**
 * Simplified hook that just tracks state changes automatically
 */
export declare function useAutoHistory<T>(value: T, options?: UseHistoryOptions<T>): Omit<UseHistoryReturn<T>, "push">;
/**
 * Hook for document history with specialized comparison
 */
export declare function useDocumentHistory<T extends {
    package?: {
        document?: unknown;
        headers?: unknown;
        footers?: unknown;
    } | null;
} | null>(document: T, options?: Omit<UseHistoryOptions<T>, "isEqual">): UseHistoryReturn<T>;
