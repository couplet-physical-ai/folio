/**
 * The page number of a source's header or footer content, left out where
 * the template's own header or footer already numbers the same pages.
 *
 * A page number is a PAGE field. Its phrase is the part of the paragraph
 * between tabs or line breaks that holds it: "Page 2 of 7", "Stránka 2 z
 * 28", "2 / 5", "- 2 -". A phrase made of nothing but the number, a short
 * word before or after it, and a total of pages (NUMPAGES, SECTIONPAGES or
 * typed digits) goes as a whole; elsewhere only the PAGE field goes and the
 * text beside it stays. A paragraph left with no text, field or object goes
 * too (in a table cell it stays, empty).
 */
import { type XmlElement } from "../../xmlParser.js";
/**
 * The blocks of a header or footer without their page numbers, and how
 * many paragraphs lost one.
 */
export declare const withoutPageNumbers: (blocks: readonly XmlElement[]) => {
    blocks: XmlElement[];
    removed: number;
};
