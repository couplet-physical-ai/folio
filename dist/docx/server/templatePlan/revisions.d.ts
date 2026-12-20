/**
 * Tracked changes resolved to one view.
 *
 * A document with tracked changes is two texts at once: what it reads with
 * every change accepted, and what it reads with every change rejected. A
 * plan is made for one of them. This module rewrites the story parts of a
 * package into the chosen view: no insertion, deletion, move or recorded
 * formatting change is left, and nothing else of the parts changes.
 *
 * - Accepted: inserted content stays and loses its wrapper, deleted content
 *   goes. Rejected: the reverse, and deleted text is ordinary text again.
 * - A paragraph mark that the view removes (deleted and accepted, inserted
 *   and rejected) joins its paragraph to the next one of the same container,
 *   whose mark, and with it whose properties, the joined paragraph keeps.
 * - A table row that the view removes goes whole; so does a cell.
 * - A recorded formatting change is dropped when accepted. Rejected, the
 *   properties it recorded come back.
 */
import { Result } from "better-result";
import type { XmlElement } from "../../xmlParser.js";
import type { DocxTrackedChanges, TemplatePlanTrackedView } from "./types.js";
import { TemplatePlanError } from "./types.js";
type Tally = {
    insertions: number;
    deletions: number;
    moves: number;
    paragraphMarks: number;
    tableRows: number;
    formattingChanges: number;
    authors: Set<string>;
    first: string | null;
    last: string | null;
};
/**
 * The text a deleted paragraph mark is carried as, inside a deletion of
 * its own, by a reading that keeps tracked changes: a private-use character
 * no document's text holds.
 */
export declare const DELETED_PARAGRAPH_MARK = "\uE000";
/**
 * The element a deleted table row is kept in by a reading that keeps
 * tracked changes. The accepted view has no such row, so it may be no row
 * of the table to the readers of blocks; in a namespace of its own it is
 * none, and the writer and verification find it by this name.
 */
export declare const KEPT_DELETED_ROW_NAMESPACE = "urn:stll:folio:kept-deleted-row";
/** The row a kept-deleted-row element holds, or null for any other element. */
export declare const keptDeletedRowOf: (element: XmlElement) => XmlElement | null;
/** The deletion a row's properties record, or null. */
export declare const deletedRowMarkOf: (row: XmlElement) => XmlElement | null;
/** The insertion a row's properties record, or null. */
export declare const insertedRowMarkOf: (row: XmlElement) => XmlElement | null;
/** What a deleted row held: its cells' text, deleted text included, a tab
 *  between cells and a line break between paragraphs. */
export declare const rowTextOf: (row: XmlElement) => string;
/**
 * The row revisions a table carries in the kept form, in order: an inserted
 * row by the place it has among the table's rows, a deleted one by the
 * place it was taken from and by its text; each with who made the change.
 * Rows of a table nested in a cell are that table's.
 */
export declare const tableRowRevisions: (table: XmlElement) => string[];
/** One part with its deleted paragraph marks carried as deletions; null
 *  when it cannot be read whole. */
export declare const joinDeletedMarksInPart: (path: string, xml: string) => string | null;
/**
 * A package in the form a reading that keeps tracked changes takes it in:
 * the main document and the notes with their deleted paragraph marks
 * carried as deletions. The bytes are the document's own when it has none.
 */
export declare const withDeletedMarksJoined: (docx: Uint8Array) => Promise<Result<Uint8Array, TemplatePlanError>>;
/** Changes a plan that keeps tracked changes cannot carry yet, counted. */
export type KeptRevisionObstacles = {
    paragraphMarks: number;
    tableRows: number;
    tableCells: number;
    moves: number;
};
/**
 * What a document tracks, and which of it a plan that keeps tracked changes
 * cannot carry: a change that makes the paragraphs of the accepted and the
 * rejected view differ.
 */
export declare const keptRevisionObstacles: (docx: Uint8Array) => Promise<Result<{
    tracked: DocxTrackedChanges;
    obstacles: KeptRevisionObstacles;
}, TemplatePlanError>>;
/** One part in the chosen view, or null when it cannot be read whole. */
export declare const resolvePartRevisions: (path: string, xml: string, view: TemplatePlanTrackedView) => {
    xml: string;
    tally: Tally;
} | null;
/**
 * A package with the tracked changes of its main document and its notes
 * resolved to `view`, and what was resolved. The bytes are the source's own
 * when it tracks nothing.
 */
export declare const resolveTrackedChanges: (docx: Uint8Array, view: TemplatePlanTrackedView) => Promise<Result<{
    docx: Uint8Array;
    resolved: DocxTrackedChanges;
}, TemplatePlanError>>;
export {};
