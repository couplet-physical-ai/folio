import type { Document } from "../types/document.js";
import { Subscribable } from "./Subscribable.js";
/** Auto-save status. */
export type AutoSaveStatus = "idle" | "saving" | "saved" | "error";
/** Configuration for {@link AutoSaveManager}. */
export type AutoSaveManagerOptions = {
    /**
     * Storage key for localStorage (default: 'docx-editor-autosave'). Recovery
     * offers whatever this key holds, so a host whose origin serves several
     * users or documents should derive the key from both.
     */
    storageKey?: string;
    /** Save interval in milliseconds (default: 30000 - 30 seconds). */
    interval?: number;
    /** Maximum age of auto-save before it is considered stale (default: 24 hours). */
    maxAge?: number;
    /** Whether to save on document change with debounce (default: true). */
    saveOnChange?: boolean;
    /** Debounce delay for saveOnChange in milliseconds (default: 2000). */
    debounceDelay?: number;
    /** Callback when save succeeds. */
    onSave?: (timestamp: Date) => void;
    /** Callback when save fails. */
    onError?: (error: Error) => void;
    /** Callback when recovery data is found. */
    onRecoveryAvailable?: (savedDocument: SavedDocumentData) => void;
};
/** Saved document data structure. */
export type SavedDocumentData = {
    /** The document. */
    document: Document;
    /** When the document was saved (ISO string). */
    savedAt: string;
    /** Version for format compatibility. */
    version: number;
    /** Optional document identifier. */
    documentId?: string;
};
/** AutoSaveManager snapshot for UI consumption. */
export type AutoSaveSnapshot = {
    status: AutoSaveStatus;
    lastSaveTime: Date | null;
    hasRecoveryData: boolean;
    isEnabled: boolean;
};
export declare class AutoSaveManager extends Subscribable<AutoSaveSnapshot> {
    private readonly storageKey;
    private readonly interval;
    private readonly maxAge;
    private readonly saveOnChange;
    private readonly debounceDelay;
    private readonly onSaveCallback;
    private readonly onErrorCallback;
    private readonly onRecoveryAvailableCallback;
    private readonly storageAvailable;
    private currentDocument;
    private lastSavedJson;
    private intervalTimer;
    private debounceTimer;
    private status;
    private lastSaveTime;
    private hasRecoveryData;
    private isEnabled;
    constructor(options?: AutoSaveManagerOptions);
    /** Update the current document. Triggers a debounced save if enabled. */
    onDocumentChanged(document: Document | null): void;
    /** Manually trigger a save. */
    save(): boolean;
    /** Clear auto-saved data from storage. */
    clear(): void;
    /** Get recovery data from storage. */
    getRecoveryData(): SavedDocumentData | null;
    /** Accept recovery and return the document. */
    acceptRecovery(): Document | null;
    /** Dismiss recovery and clear saved data. */
    dismissRecovery(): void;
    /** Enable auto-save and start the interval timer. */
    enable(): void;
    /** Disable auto-save and stop all timers. */
    disable(): void;
    /** Start the interval timer. Call after enabling or on init. */
    startInterval(): void;
    /** Save synchronously on destroy (best-effort). */
    destroy(): void;
    private checkRecoveryData;
    private persistToStorage;
    private debounceSave;
    private stopTimers;
    private updateStatus;
    private emitSnapshot;
}
/** Format last save time for display. */
export declare function formatLastSaveTime(date: Date | null): string;
/** Get auto-save status label. */
export declare function getAutoSaveStatusLabel(status: AutoSaveStatus): string;
/** Get storage size used by auto-save (bytes). */
export declare function getAutoSaveStorageSize(storageKey?: string): number;
/** Format storage size for display. */
export declare function formatStorageSize(bytes: number): string;
/** Check whether auto-save is supported. */
export declare function isAutoSaveSupported(): boolean;
