/**
 * Building a table from another document's table rather than from a grid of
 * strings.
 *
 * `insertTable` and `insertTableRow` describe their content as cell texts,
 * which is the right shape for a caller that writes a table from nothing. A
 * comparison is not that caller: the table it adds already exists in the
 * document it is comparing against, complete with its `w:tblPr`, its
 * `w:tblGrid` widths, per-row `w:trPr`, per-cell `w:tcPr` — spans, vertical
 * merges, shading, borders, margins, alignment — and cell paragraphs carrying
 * their own properties. Rebuilding that from text loses every one of them, and
 * a consumer accepting the redline then gets a table that is not the one it
 * was compared to.
 *
 * So the operation may be handed the node it should place. The copy is
 * structural and keeps everything by default; what it cannot bring is what
 * only the package it came from can resolve — a relationship id (a drawing, a
 * hyperlink), a note or comment id, a bookmark, a paragraph identity, or a
 * tracked change belonging to the other document's history. Everything that
 * describes the table itself travels.
 */
import { type Mark, type Node as PMNode, type Schema } from "prosemirror-model";
import type { TrackedChangeProvenance } from "../prosemirror/schema/marks.js";
/** The node an operation should place, by the id of the operation placing it. */
export type FolioTableTemplates = ReadonlyMap<string, PMNode>;
/**
 * What crossing into another package carries. `strict` carries nothing
 * package-bound. `comparison-story` is a header or footer a comparison
 * recreates in the base: it rebinds the external links, and its inline atom
 * match restores each embedded picture with a relationship of the part.
 */
type CrossPackageMode = "strict" | "comparison-story";
/**
 * Whether a target table can cross into the base package without semantic
 * content being stripped from its template.
 *
 * Paragraph identities are deliberately excluded: they are regenerated in
 * the receiving document. Package-owned relationships, annotations,
 * bookmarks and unresolved revision metadata are not portable and therefore
 * make a replacement unsafe. Callers can retain their granular plan instead.
 */
export declare const tableTemplateCanCrossPackageLosslessly: (template: PMNode, mode?: CrossPackageMode) => boolean;
/**
 * A structural tracked change on a table row.
 *
 * A whole-table insertion has no element of its own in the format: every row
 * carries `w:trPr/w:ins`, and every run inside it carries `w:ins` as well. A
 * consumer that reads only run-level revisions keeps the text of a rejected
 * insertion when the row marker stands alone, so the two are always written
 * together.
 */
export type TableStructureRevision = {
    revisionId: number;
    author: string;
    date: string;
    /** Optional author initials (w:initials), carried for round-trip. */
    initials?: string;
    /**
     * `"suggested"` marks the produced `trIns`/`trDel`/`cellMarker` as an AI
     * proposal that is stripped from serialized DOCX until accepted.
     */
    provenance?: TrackedChangeProvenance;
    suggestionId?: string;
};
type TableFromTemplateOptions = {
    schema: Schema;
    template: PMNode;
    /** Present in tracked mode: the whole table is stamped as one insertion. */
    revision?: TableStructureRevision;
};
/**
 * The template table, ready to insert: its properties, grid, rows and cells
 * carried verbatim, nested tables included, and every row plus every run
 * stamped as an insertion when the caller is tracking changes.
 *
 * `null` when the template is not a table or holds no rows, so the caller can
 * fall back to the operation's own cell texts rather than place something that
 * is not one.
 */
export declare const tableFromTemplate: ({ schema, template, revision, }: TableFromTemplateOptions) => PMNode | null;
type TableRowFromTemplateOptions = {
    template: PMNode;
    /** Grid columns the row has to occupy, from the table receiving it. */
    columnCount: number;
};
/**
 * The template row, ready to insert into an existing table.
 *
 * Refused — `null`, so the caller falls back to the operation's cell texts —
 * when the row's cells do not span exactly the receiving table's grid: a row
 * of a different width would leave the table's map inconsistent with its own
 * grid. A cell that merged vertically in the document it came from is placed
 * unmerged, because the rows it reached into are not this table's.
 */
export declare const tableRowFromTemplate: ({ template, columnCount, }: TableRowFromTemplateOptions) => PMNode | null;
export type TableCellShape = {
    /** An empty cell with the neighbour's cell and first-paragraph properties. */
    cell: PMNode;
    /** The character formatting of the neighbour's first run. */
    runMarks: readonly Mark[];
};
type TableCellShapeOptions = {
    /** The cell in the same column of the neighbouring row. */
    neighbour: PMNode;
    /**
     * The grid column, counted from the neighbour's first, the new cell sits
     * under. A neighbour spanning several columns gives each new cell its own.
     */
    columnOffset: number;
};
/**
 * A new cell shaped like the one beside it, for an inserted row: the
 * neighbour's `w:tcPr` (widths, borders, shading, margins, alignment),
 * its first paragraph's properties (style, spacing, justification,
 * numbering), and its first run's character formatting for the text that
 * goes in.
 *
 * `null` when the neighbour is not a cell the new one can take a look from —
 * an omitted grid slot — so the caller builds a plain cell instead.
 */
export declare const tableCellShapeFrom: ({ neighbour, columnOffset, }: TableCellShapeOptions) => TableCellShape | null;
export {};
