/**
 * Page Break Commands
 */
import type { Command } from "prosemirror-state";
/**
 * Insert a page-break run at the current text cursor.
 *
 * Keeping the atom inline preserves its authored run, revision marks, and exact
 * position among neighbouring run content. Block-level `pageBreak` remains a
 * legacy input boundary and is never emitted by this command.
 */
export declare const insertPageBreak: Command;
