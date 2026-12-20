/**
 * Drop Cursor Extension — shows a visual indicator when dragging content
 *
 * Uses prosemirror-dropcursor to display a cursor line at the drop position
 * when dragging images or other content within the editor.
 */
import type { Extension } from "../types.js";
export declare const DropCursorExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
