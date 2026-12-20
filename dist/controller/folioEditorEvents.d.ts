import type { Layout } from "../layout-engine/types.js";
import type { Document } from "../types/document.js";
export type FolioSelectionEvent = {
    from: number;
    to: number;
};
export type FolioEditorEventMap = {
    selectionChange: FolioSelectionEvent;
    docChange: Document;
    layoutComplete: Layout;
};
export type FolioEditorEventName = keyof FolioEditorEventMap;
export type FolioEditorEventListener<K extends FolioEditorEventName> = (payload: FolioEditorEventMap[K]) => void;
export type FolioEditorEmitter = {
    /** Subscribe to an event. Returns an unsubscribe function. */
    on: <K extends FolioEditorEventName>(event: K, listener: FolioEditorEventListener<K>) => () => void;
    /** Emit an event to all current listeners. */
    emit: <K extends FolioEditorEventName>(event: K, payload: FolioEditorEventMap[K]) => void;
    /** Drop all listeners (call on controller teardown). */
    clear: () => void;
};
export declare const createFolioEditorEmitter: () => FolioEditorEmitter;
