import type { BlockContent, Paragraph } from "../types/document.js";
export type PageBreakRunSourceDescendantIndex = {
    containsPageBreakRun: (content: readonly BlockContent[]) => boolean;
    paragraphFeatures: (paragraph: Paragraph) => PageBreakRunSourceParagraphFeatures;
    /**
     * Index more content: a later version of the story, whose unchanged
     * records the index already holds. Each record is inspected once.
     */
    include: (content: readonly BlockContent[]) => void;
};
export type PageBreakRunSourceParagraphFeatures = {
    hasPageBreakRun: boolean;
    hasTextBoxShape: boolean;
    pageBreakSharesTextBoxShape: boolean;
};
/** Index authored page-break descendants once for one source conversion. */
export declare const buildPageBreakRunSourceDescendantIndex: (rootContent: readonly BlockContent[]) => PageBreakRunSourceDescendantIndex;
