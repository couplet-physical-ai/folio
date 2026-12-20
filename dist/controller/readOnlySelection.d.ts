import type { EditorView } from "prosemirror-view";
type ReadOnlySelectionView = Pick<EditorView, "dispatch" | "state">;
type ReadOnlySelectionKeyEvent = Pick<KeyboardEvent, "altKey" | "ctrlKey" | "key" | "metaKey" | "preventDefault" | "shiftKey">;
/**
 * Handle Ctrl/Cmd+A and unmodified horizontal Shift arrows in LTR paragraphs.
 * Word/document navigation, vertical movement, and RTL visual arrows stay
 * native because this helper does not model their platform-specific semantics.
 */
export declare const handleReadOnlySelectionKeyDown: (view: ReadOnlySelectionView, event: ReadOnlySelectionKeyEvent) => boolean;
export {};
