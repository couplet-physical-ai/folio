/**
 * Anonymization-term highlights: where a host's terms occur in the text the
 * editor shows, in every story it paints (body with its table cells,
 * headers, footers, footnotes, endnotes).
 *
 * Highlights are view state. They never touch the document, its history or
 * its saved state; they are derived from the shown text whenever it is read.
 * Each paragraph's matches are kept against the paragraph's own editor node,
 * so a read after an edit rescans only the paragraphs the edit replaced (an
 * editor document shares every node an edit did not reach), whoever made the
 * edit: the person, an undo, or a peer in a shared room. A change of terms
 * rescans everything.
 *
 * Matching is literal, case-insensitive and word-bounded over a paragraph's
 * joined text, so a term that crosses formatting runs, a comment anchor or a
 * tracked insertion's edge still matches. Text inside a tracked deletion is
 * shown text too and is matched like any other.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type OpStory, type TextPosition } from "@stll/docx-core/ops";
import type { FolioAnonymizationMatch, FolioAnonymizationTerm } from "../types/anonymization.js";
export type { FolioAnonymizationMatch, FolioAnonymizationTerm, } from "../types/anonymization.js";
/** One occurrence as an editor shows it: positions in its story's editor document. */
export type AnonymizationShownMatch = {
    story: OpStory;
    from: number;
    to: number;
    label: string;
    canonical: string;
};
/** A story's editor document and how its positions read as text positions. */
export type AnonymizationStorySource = {
    story: OpStory;
    doc: PMNode;
    addressAt: (position: number) => TextPosition | null;
};
export type AnonymizationHighlightsView = {
    /** Every occurrence, in story order, for painting. */
    shown: readonly AnonymizationShownMatch[];
    /**
     * Every occurrence as text positions. The same array until an occurrence
     * appears, disappears or moves within its paragraph.
     */
    matches: readonly FolioAnonymizationMatch[];
};
export type AnonymizationHighlights = {
    /** Read the stories `sources` gives only when there is a term to find. */
    read: (terms: readonly FolioAnonymizationTerm[], sources: () => readonly AnonymizationStorySource[]) => AnonymizationHighlightsView;
};
/** No terms: highlights nothing. One shared value, so reads keep their scans. */
export declare const NO_ANONYMIZATION_TERMS: readonly FolioAnonymizationTerm[];
export declare const slugAnonymizationLabel: (label: string) => string;
/** Nothing highlighted. */
export declare const NO_ANONYMIZATION_HIGHLIGHTS: AnonymizationHighlightsView;
/** The highlight owner of one editor. */
export declare const createAnonymizationHighlights: () => AnonymizationHighlights;
