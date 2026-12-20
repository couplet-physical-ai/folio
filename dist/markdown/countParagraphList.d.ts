/**
 * Advance the Markdown walk's list counter past one paragraph, as the page
 * counts it. Every paragraph the page counts, Markdown counts, whatever it
 * renders as and whether or not it writes it: the items after a numbered
 * heading continue from its number, and the paragraphs of a text box count
 * right after the paragraph the box is drawn in (where the page and the
 * content reader count them), although Markdown writes no text box.
 */
import type { DocxPackage, ListRendering, Paragraph, Shape } from "../types/document.js";
import type { RenderContext } from "./types.js";
export type CountedParagraphList = {
    /**
     * The list the paragraph shows: its own numbering's, or, while a pending
     * property change removed it, the one that numbering showed.
     */
    visibleList: ListRendering | undefined;
    /** The label the counter gave the paragraph; absent when it shows none. */
    label: string | undefined;
};
export declare function countParagraphList(ctx: RenderContext, pkg: DocxPackage | undefined, para: Paragraph): CountedParagraphList;
/**
 * Count the paragraphs of a text box Markdown does not write, cells
 * included, in document order. A text box holds no text box, so the walk
 * stops at each paragraph.
 */
export declare function countTextBoxLists(ctx: RenderContext, pkg: DocxPackage | undefined, shape: Shape): void;
