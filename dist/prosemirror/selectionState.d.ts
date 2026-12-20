/**
 * Selection State Utilities
 *
 * Extracts selection state from ProseMirror for toolbar integration.
 */
import type { EditorState } from "prosemirror-state";
import type { ParagraphFormatting, TextFormatting } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type ListState } from "./listState.js";
/**
 * Canonical selection projection shared by toolbar and selection-change APIs.
 * Adapter-specific context belongs on top of this snapshot rather than in a
 * second formatting extractor.
 */
export type SelectionSnapshot = {
    /** Whether there's an active selection (not just cursor) */
    hasSelection: boolean;
    /** Whether selection spans multiple paragraphs */
    isMultiParagraph: boolean;
    /** Current text formatting at selection/cursor, read from the editor state. */
    textFormatting: DeepReadonly<TextFormatting>;
    /** Current paragraph formatting, read from the editor state. */
    paragraphFormatting: DeepReadonly<ParagraphFormatting>;
    /** Current paragraph style ID (e.g., 'Heading1', 'Normal') */
    styleId: string | null;
    /** Start paragraph index */
    startParagraphIndex: number;
    /** End paragraph index */
    endParagraphIndex: number;
    /** Which list the selection is in, resolved against the numbering definitions. */
    listState: ListState;
};
/** Compatibility name for the public toolbar selection contract. */
export type SelectionState = SelectionSnapshot;
/**
 * Extract the canonical selection snapshot from editor state.
 * Used by both the toolbar callback and the selection tracker plugin.
 */
export declare function extractSelectionSnapshot(state: EditorState): SelectionSnapshot;
/** Compatibility entry point used by existing React and Vue integrations. */
export declare function extractSelectionState(state: EditorState): SelectionState | null;
