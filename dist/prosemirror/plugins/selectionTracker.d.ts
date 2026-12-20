/**
 * Selection Tracker Plugin
 *
 * Tracks selection changes and emits events for toolbar state updates.
 * Provides the current selection context including:
 * - Text formatting at cursor/selection
 * - Paragraph formatting
 * - Selection range information
 */
import { Plugin } from "prosemirror-state";
import type { EditorState, PluginKey } from "prosemirror-state";
import type { ParagraphFormatting, TextFormatting } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
import { type ListState } from "../listState.js";
/**
 * Selection context for toolbar state
 */
export type SelectionContext = {
    /** Whether there's a non-collapsed selection */
    hasSelection: boolean;
    /** Whether selection spans multiple paragraphs */
    isMultiParagraph: boolean;
    /** Current text formatting at cursor/selection */
    textFormatting: DeepReadonly<TextFormatting>;
    /** Current paragraph formatting */
    paragraphFormatting: DeepReadonly<ParagraphFormatting>;
    /** Start paragraph index */
    startParagraphIndex: number;
    /** End paragraph index */
    endParagraphIndex: number;
    /** Which list the cursor is in, resolved against the numbering definitions. */
    listState: ListState;
    /** Active comment IDs at cursor position */
    activeCommentIds: number[];
    /** Whether cursor is inside a tracked insertion */
    inInsertion: boolean;
    /** Whether cursor is inside a tracked deletion */
    inDeletion: boolean;
};
/**
 * Plugin key for accessing selection tracker state
 */
export declare const selectionTrackerKey: Readonly<{
    key: string;
    createKey: () => PluginKey<SelectionContext>;
    owns: (plugin: Plugin<SelectionContext>) => boolean;
    get: (state: EditorState) => Plugin<SelectionContext> | undefined;
    getState: (state: EditorState) => SelectionContext | undefined;
}>;
/**
 * Callback type for selection changes
 */
export type SelectionChangeCallback = (context: SelectionContext) => void;
/**
 * Extract selection context from editor state
 */
export declare function extractSelectionContext(state: EditorState): SelectionContext;
/**
 * Create selection tracker plugin
 */
export declare function createSelectionTrackerPlugin(onSelectionChange?: SelectionChangeCallback): Plugin;
/**
 * Get current selection context from editor state
 */
export declare function getSelectionContext(state: EditorState): SelectionContext | null;
