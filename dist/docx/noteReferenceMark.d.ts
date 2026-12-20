/**
 * The run that shows a note's own number at the start of its text
 * (`w:footnoteRef` / `w:endnoteRef`).
 *
 * A parsed note carries it as a typed run child, so its revisions — a
 * deletion of the whole note, say — wrap it like any other run. A note made
 * in the editor gets the same run when it is created, rather than having the
 * save add one outside everything the note's content says about itself.
 */
import type { BlockContent, Endnote, Footnote, Run } from "../types/document.js";
type NoteKind = "footnote" | "endnote";
/** The run carrying a note's in-note reference mark, in the note reference style. */
export declare const noteReferenceMarkRun: (kind: NoteKind) => Run;
/** Whether a note already owns its typed marker, including inside tracked content. */
export declare const hasNoteReferenceMark: (kind: NoteKind, content: readonly BlockContent[]) => boolean;
/**
 * A note's content with its reference mark run at the start of its first
 * paragraph, added when the note has none.
 */
export declare const withNoteReferenceMark: (kind: NoteKind, content: readonly BlockContent[]) => BlockContent[];
/** A new note, as an editor adds one: its content led by its own reference mark. */
export declare function createNote(kind: "footnote", id: number, content: readonly BlockContent[]): Footnote;
export declare function createNote(kind: "endnote", id: number, content: readonly BlockContent[]): Endnote;
export {};
