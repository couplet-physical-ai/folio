/**
 * Source spellings the canonical session reads in its own form, and gives back
 * as read while their story is unedited.
 *
 * Two spellings carry a meaning the session models another way:
 *
 * - A literal tab character in `w:t`, which a reader shows as a tab: the
 *   session's model spells a tab as `w:tab`, so the text is split around it.
 * - A story with no blocks (a header or a footer holding nothing), or one
 *   that ends in a table: a story ends with a paragraph, the one a caret goes
 *   in and the one a reader shows after a final table, so the session gives
 *   it an empty one: the body, headers, footers and notes alike (a table
 *   cell already reads the paragraph it implies).
 *
 * Both are the session's model only. Each normalized story keeps the blocks it
 * was read with, and a save of that story while it still holds what the
 * session opened with writes those blocks, so the part keeps its source bytes.
 * A story the user edits saves as edited, in the session's spelling.
 */
import type { BlockContent, Document } from "@stll/docx-core";
import { type OpStory } from "@stll/docx-core/ops";
/** A story the session reads in its own form, with the blocks it was read with. */
type NormalizedStory = {
    story: OpStory;
    source: readonly BlockContent[];
    /** The ids of the paragraphs the session added, which no package names. */
    minted: readonly string[];
};
/** A normalized story, with what it held when the session opened. */
export type CanonicalSourceRestore = NormalizedStory & {
    opened: string;
};
/** The document in the session's own spelling, with every story it changed. */
export declare const normalizeCanonicalSource: (document: Document) => {
    document: Document;
    normalized: NormalizedStory[];
};
/** What each normalized story holds in the document the session opens. */
export declare const canonicalSourceRestores: (document: Document, normalized: readonly NormalizedStory[]) => CanonicalSourceRestore[];
/** The document with every story that still holds what it opened with given back as read. */
export declare const withUneditedSourceRestored: (document: Document, restores: readonly CanonicalSourceRestore[]) => Document;
export {};
