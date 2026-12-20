import type { Command, EditorState } from "prosemirror-state";
import { type TableRect } from "prosemirror-tables";
import { type CanonicalCommandIntent } from "./canonicalCommands.js";
/**
 * What an attribute-only table command does, as table formatting patches.
 *
 * The command runs against the state without dispatching to the view. Every
 * table, row and cell whose attributes it changed lowers to a patch of the
 * formatting the save would write for it, so the session applies exactly what
 * the editor would have saved. A command that changes anything else (content,
 * a node's type, a span) has no attribute lowering and stays refused.
 */
export declare const lowerTableAttributeCommand: (command: Command, state: EditorState) => readonly CanonicalCommandIntent[] | undefined;
/** Register a command whose whole effect is table, row and cell attributes. */
export declare const withCanonicalTableAttributeCommand: (command: Command) => Command;
/**
 * Register a command whose whole effect is the selection, such as selecting a
 * table, a row or a column: it runs as it is and changes no content. A
 * command that would change the document has no such description.
 */
export declare const withCanonicalSelectionCommand: (command: Command) => Command;
/** A paragraph in a cell with a slot outside the columns being removed. */
export declare const tableAnchor: (rect: TableRect, avoid?: {
    left: number;
    right: number;
}) => number | undefined;
export declare const withCanonicalColumnInsertion: (command: Command, side: "left" | "right") => Command;
export declare const withCanonicalColumnDeletion: (command: Command) => Command;
export declare const withCanonicalCellMerge: (command: Command) => Command;
export declare const withCanonicalCellSplit: (command: Command) => Command;
/** A paragraph of the table's own in the given row. */
export declare const rowAnchor: (rect: TableRect, row: number) => number | undefined;
export declare const withCanonicalRowInsertion: (command: Command, side: "above" | "below") => Command;
export declare const withCanonicalRowDeletion: (command: Command) => Command;
export declare const withCanonicalTableDeletion: (command: Command) => Command;
/**
 * Register the insert table command, lowered to a table and an empty
 * paragraph after the paragraph that holds the caret, as the command places
 * them. The table is the one the command built, without the revision marks
 * it put on its rows; in suggesting mode the engine records its own.
 */
export declare const withCanonicalTableInsertion: (command: Command) => Command;
