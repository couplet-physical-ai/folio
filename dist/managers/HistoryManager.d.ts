/**
 * HistoryManager
 *
 * Framework-agnostic undo/redo stack and document-snapshot history, extracted
 * from the React `useHistory` hook. Owns the current state plus the undo/redo
 * stacks and runs push (with rapid-change grouping), undo, redo, redo
 * invalidation, stack-size capping, and bulk state transforms.
 *
 * Adapters bind to it through `Subscribable` (React:
 * `useSyncExternalStore(manager.subscribe, manager.getSnapshot)`). The adapter
 * keeps the genuinely framework-bound concerns: keyboard shortcuts, the
 * render-cycle timing that lowers the undo/redo re-entrancy guard, and routing
 * the optional `onUndo` / `onRedo` host callbacks.
 *
 * `HistoryManager<Document | null>` structurally satisfies the
 * `DocumentLoaderHistory` shape that `DocumentLoaderManager` consumes
 * (`{ readonly state; reset(document) }`).
 */
import { Subscribable } from "./Subscribable.js";
/** History entry containing state and metadata. */
export type HistoryEntry<T> = {
    /** The state at this point. */
    state: T;
    /** Timestamp when this entry was created. */
    timestamp: number;
    /** Optional description of what changed. */
    description?: string;
};
/** Reactive snapshot adapters render from. */
export type HistorySnapshot<T> = {
    /** Current state. */
    state: T;
    /** Whether undo is available. */
    canUndo: boolean;
    /** Whether redo is available. */
    canRedo: boolean;
    /** Number of entries in the undo stack. */
    undoCount: number;
    /** Number of entries in the redo stack. */
    redoCount: number;
};
export type HistoryManagerOptions<T> = {
    /** Maximum number of entries in the undo stack (default: 100). */
    maxEntries?: number;
    /** Time in ms within which rapid pushes are grouped (default: 500). */
    groupingInterval?: number;
    /** Custom comparison used to skip no-op pushes (default: JSON compare). */
    isEqual?: (a: T, b: T) => boolean;
};
/** Default equality check using JSON stringify. */
export declare const defaultHistoryIsEqual: <T>(a: T, b: T) => boolean;
/** History action a keyboard chord maps to. */
export type HistoryShortcut = "undo" | "redo";
/** Minimal keyboard-event shape the shortcut classifier reads. */
export type HistoryShortcutEvent = {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
};
/**
 * Classify a keydown as an undo/redo shortcut, framework-agnostically.
 *
 * `key` is compared case-insensitively: while Shift is held the browser reports
 * the uppercase `"Z"`, so the standard redo chord Ctrl/Cmd+Shift+Z would slip
 * past an exact `=== "z"` check and never trigger redo. Ctrl/Cmd+Z is undo;
 * Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y are redo.
 */
export declare const classifyHistoryShortcut: (event: HistoryShortcutEvent) => HistoryShortcut | null;
export declare class HistoryManager<T> extends Subscribable<HistorySnapshot<T>> {
    private currentState;
    private readonly initialState;
    private undoStack;
    private redoStack;
    private lastPushTime;
    /**
     * Raised while an undo/redo is settling. Pushes that arrive during this
     * window (e.g. the editor re-syncing to the restored document) adopt the new
     * state without creating a fresh history entry. The adapter lowers it once
     * its render cycle has flushed.
     */
    private undoRedoActive;
    private readonly maxEntries;
    private readonly groupingInterval;
    private readonly isEqual;
    constructor(initialState: T, options?: HistoryManagerOptions<T>);
    /** The current state (satisfies `DocumentLoaderHistory.state`). */
    get state(): T;
    /** Whether the undo/redo re-entrancy guard is currently raised. */
    get isUndoRedoActive(): boolean;
    /** Push a new state to history. */
    push(newState: T, description?: string): void;
    /** Undo to the previous state, raising the re-entrancy guard. */
    undo(): T | undefined;
    /** Redo to the next state, raising the re-entrancy guard. */
    redo(): T | undefined;
    /**
     * Lower the undo/redo re-entrancy guard. The adapter calls this once its
     * render cycle (and the effects it triggered) has flushed, so a follow-up
     * edit records a fresh entry again.
     */
    endUndoRedo(): void;
    /** Clear both stacks, keeping the current state. */
    clear(): void;
    /** Reset to the initial (or a supplied) state and clear history. */
    reset(newInitialState?: T): void;
    /** Snapshot copy of the undo stack (for debugging/display). */
    getUndoStack(): HistoryEntry<T>[];
    /** Snapshot copy of the redo stack (for debugging/display). */
    getRedoStack(): HistoryEntry<T>[];
    /**
     * Transform every stored state (current + both stacks). Useful for bulk
     * cleanup such as stripping cached snapshots.
     */
    transformAll(fn: (state: T) => T): void;
    private emit;
}
