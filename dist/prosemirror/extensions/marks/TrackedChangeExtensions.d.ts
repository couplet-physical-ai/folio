/**
 * Tracked Change Mark Extensions — insertion and deletion marks
 *
 * Renders insertions with colored underline and deletions with colored
 * strikethrough, matching the standard MS Word display for tracked changes.
 * Colors are assigned per author via CSS custom properties (see editor.css).
 */
import type { MarkExtension } from "../types.js";
/**
 * Insertion mark — text added in tracked changes
 * Renders with per-author colored underline.
 */
export declare const InsertionExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Deletion mark — text removed in tracked changes
 * Renders with per-author colored strikethrough.
 */
export declare const DeletionExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
/**
 * Run property change — formatting changed while review tracking was active.
 *
 * The current formatting remains represented by the normal formatting marks;
 * this mark carries the previous run properties and revision metadata needed
 * to serialize, list, accept, and reject the change.
 */
export declare const RunPropertyChangeExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
