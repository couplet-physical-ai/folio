/**
 * What an edit did to the paragraph marks that end sections.
 *
 * A section ends at the mark of the paragraph holding its record (ECMA-376
 * Part 1 §17.6.18). Deleting that mark deletes the break: Backspace or Delete
 * across it, a selection or a cut spanning it, a paste over it, a join. The
 * section's content then runs on into the next section, whose properties it
 * takes, which is what deleting the paragraph as a block does too.
 *
 * ProseMirror does not see marks: a replacement that joins two paragraphs
 * keeps the FIRST paragraph's node and attrs, so a joined paragraph would go on
 * holding the break whose mark was deleted, and would drop the one whose mark
 * survived. This reads each replacement of an edit for the marks it deleted,
 * and says which record every joined paragraph must hold: the record of the
 * paragraph whose mark now ends it.
 *
 * @packageDocumentation
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { SectionProperties } from "../types/document.js";
export type SectionMarkEdits = {
    /** Section records whose paragraph mark a replacement deleted. */
    deletedMarks: ReadonlySet<SectionProperties>;
    /**
     * Paragraphs of the final document, by position, and the section record
     * each must hold because of the mark it now ends with.
     */
    carriers: readonly {
        position: number;
        record: SectionProperties | null;
    }[];
};
/** Read `transactions`, applied in order and ending at `finalDoc`. */
export declare const sectionMarkEditsOf: (transactions: readonly Transaction[], finalDoc: PMNode) => SectionMarkEdits;
