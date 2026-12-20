/**
 * Section Break Commands
 * @packageDocumentation
 * @public
 */
import type { Command, EditorState } from "prosemirror-state";
import { type SectionBreakType } from "../sectionCarrier.js";
/**
 * Run a command, keeping every section break on the paragraph whose mark
 * survived it.
 *
 * A section break is a property of a paragraph *mark*. The transfer is keyed on
 * the mark's position surviving the transaction, not on which command ran, so
 * deleting a section-ending paragraph outright still removes its section: that
 * mark is gone, and nothing inherits it.
 */
export declare const keepSectionBreaksOnSurvivingMarks: (command: Command) => Command;
/** Section endpoints are valid only on paragraphs directly owned by the document body. */
export declare const sectionBreakSelectionIsTopLevel: (state: EditorState) => boolean;
/**
 * End the selection's sections with `breakType`.
 *
 * A paragraph that already ends a section keeps its page size, margins,
 * columns and header references and changes only `w:type` (§17.6.22), which is
 * the one field the type names; a paragraph that ends none mints a record
 * stating that type alone, and inherits the rest from the section that follows
 * it.
 */
export declare const setSectionBreakType: (breakType: SectionBreakType) => Command;
/**
 * Remove the section break the selection's paragraphs carry.
 *
 * The record goes, and with it the section boundary: the paragraphs it
 * governed become part of the section that follows, whose `w:sectPr` governs
 * them from then on (§17.6.18). A header or footer type that section took
 * from the removed one (§17.10.5, §17.10.2) moves to its own record, so it
 * keeps showing the headers and footers it showed.
 */
export declare const removeSectionBreakAtSelection: Command;
/**
 * Insert a "next page" section break at the cursor — starts a new section on a
 * new page.
 */
export declare const insertSectionBreakNextPage: Command;
/**
 * Insert a "continuous" section break at the cursor — starts a new section on
 * the same page.
 */
export declare const insertSectionBreakContinuous: Command;
