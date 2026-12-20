/**
 * Section breaks a paste or a drop would put inside a table cell.
 *
 * A section ends at a paragraph outside every table, so a paragraph that lands
 * in a cell, or that stands in a pasted cell, comes without the break it ended
 * its own section with.
 */
import { type Node as PMNode, Slice } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/**
 * Where a drop put a section break in a table cell. The drop's target is not
 * the selection its slice was read in, so the slice still carries the breaks
 * of the paragraphs dropped.
 */
export declare const droppedCellSections: (transactions: readonly Transaction[], before: PMNode, after: PMNode) => number[];
/**
 * A pasted slice without the section breaks its paragraphs would end in a
 * cell: in its own cells, and everywhere when it replaces a selection in one.
 * A drag lands elsewhere; {@link droppedCellSections} reads where.
 */
export declare const withoutPastedCellSections: (slice: Slice, view: Pick<EditorView, "dragging" | "state">) => Slice;
