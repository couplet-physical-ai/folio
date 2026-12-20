import type { DocumentBody, Endnote, Footnote, HeaderFooter, Table, TextBox } from "../types/document.js";
/** Read the document body with pending revisions accepted. */
export declare const getDocumentText: (body: DocumentBody) => string;
/** Approximate word count of the accepted body text. */
export declare const getWordCount: (body: DocumentBody) => number;
/** Character count of the accepted body text. */
export declare const getCharacterCount: (body: DocumentBody) => number;
/** Read an accepted table, including nested blocks and tracked structure. */
export declare const getTableText: (table: Table) => string;
/** Read accepted text-box content for search and indexing. */
export declare const getTextBoxText: (textBox: TextBox) => string;
/** Read an accepted header or footer through the same walk as body and notes. */
export declare const getHeaderFooterText: (headerFooter: HeaderFooter) => string;
/** Read accepted footnote content, including nested blocks. */
export declare const getFootnoteText: (footnote: Footnote) => string;
/** Read accepted endnote content, including nested blocks. */
export declare const getEndnoteText: (endnote: Endnote) => string;
