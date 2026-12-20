/**
 * The character styles folio's serializers write into every document that
 * carries a comment or a note, and the definitions that keep those references
 * from dangling.
 *
 * `commentSerializer`, `paragraphSerializer` and `noteSerializer` each emit
 * `<w:rStyle w:val="…"/>` for the reference mark, because that is what Word
 * writes and what makes the mark superscript. Nothing guaranteed the document
 * *defined* those styles: a package folio assembled from the generic style set
 * referenced `FootnoteReference` while declaring only seven paragraph styles,
 * so the mark rendered as body text. One owner here, so a serializer and the
 * style table cannot disagree about the id.
 */
import type { Style, StyleDefinitions } from "../types/document.js";
/** The id `commentSerializer` and `paragraphSerializer` write. */
export declare const COMMENT_REFERENCE_STYLE_ID = "CommentReference";
/** The ids `noteSerializer` writes for the two note kinds. */
export declare const FOOTNOTE_REFERENCE_STYLE_ID = "FootnoteReference";
export declare const ENDNOTE_REFERENCE_STYLE_ID = "EndnoteReference";
/** Which reference marks a package actually contains. */
export type NoteReferenceNeeds = {
    comments: boolean;
    footnotes: boolean;
    endnotes: boolean;
};
/** What a package's content requires, read off the model rather than guessed. */
export declare const noteReferenceNeeds: (pkg: {
    comments?: unknown[] | undefined;
    footnotes?: unknown[] | undefined;
    endnotes?: unknown[] | undefined;
}) => NoteReferenceNeeds;
/**
 * The reference styles a package needs and does not already define, by id.
 *
 * Returns the definitions to append rather than a mutated style table: the
 * caller owns the document, and a document that already defines the style
 * (under any id folio recognises) keeps its own.
 */
export declare const missingNoteReferenceStyles: (styles: StyleDefinitions | undefined, needs: NoteReferenceNeeds) => Style[];
