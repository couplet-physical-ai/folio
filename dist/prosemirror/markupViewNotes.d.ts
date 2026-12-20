/**
 * The notes a markup view shows: each note story with its revisions resolved
 * the way the view resolves the body's. Original shows every note as it was
 * before the revisions (a note whose reference's deletion takes its text
 * shows that text), No Markup and Simple Markup as it reads once they are
 * accepted. All Markup shows the notes as authored.
 *
 * Resolved notes are cached per note and view mode, so an unchanged note is
 * not resolved again on every layout pass.
 */
import type { EditorState } from "prosemirror-state";
import type { DisplayMode } from "../managers/EditorModeManager.js";
import type { Document, Endnote, Footnote } from "../types/document.js";
/** The footnotes or endnotes as `view` shows them. */
export declare const markupViewNotes: <TNote extends Footnote | Endnote>(notes: TNote[] | undefined, view: DisplayMode, _state: EditorState, document: Document | null) => TNote[] | undefined;
