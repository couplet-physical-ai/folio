import type { Node as PMNode } from "prosemirror-model";
import { type BuiltInStyleIndex } from "../docx/builtInStyles.js";
/**
 * Information about a heading found in the document.
 */
export type HeadingInfo = {
    /**
     * Outline identity within this editing session: the paragraph's `paraId`,
     * which the editor allocates for every body paragraph and which survives
     * edits elsewhere in the document. A paragraph without one, or whose
     * `paraId` an earlier heading already took, is identified by position.
     */
    id: string;
    /** The text content of the heading */
    text: string;
    /** Outline level (0 = Heading 1, 1 = Heading 2, etc.) */
    level: number;
    /** ProseMirror document position of the paragraph node */
    pmPos: number;
    /** 1-indexed page number, filled in by the editor once layout is known. */
    pageNumber?: number | null;
};
/**
 * Collect all headings from a ProseMirror document, in document order.
 *
 * Classification is {@link resolveHeadingLevel}'s: the paragraph's effective
 * outline level, else the style's built-in `w:name`. Pass the open document's
 * index (`styleResolver.builtInStyles`) so a localized style id such as
 * `Nadpis1` or `berschrift1` resolves through its name rather than falling out
 * of the outline.
 */
export declare function collectHeadings(doc: PMNode, styles: BuiltInStyleIndex): HeadingInfo[];
