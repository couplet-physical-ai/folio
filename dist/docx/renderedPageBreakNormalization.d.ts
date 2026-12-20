import type { DocumentBody, Endnote, Footnote, HeaderFooter } from "../types/document.js";
type NormalizeRenderedPageBreakHintsInput = {
    documentBody: DocumentBody;
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
    footnotes?: readonly Footnote[];
    endnotes?: readonly Endnote[];
};
export declare const normalizeRenderedPageBreakHints: ({ documentBody, headers, footers, footnotes, endnotes, }: NormalizeRenderedPageBreakHintsInput) => void;
export {};
