import type { HeaderFooterType } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export type HeaderFooterReference = {
    element: "headerReference" | "footerReference";
    /** The parsed `ST_HdrFtr` value, never the raw attribute. */
    type: HeaderFooterType;
    rId: string;
};
/** What a save must not lose from `word/document.xml`. */
export type DocumentSectionFacts = {
    /** `w:sectPr` elements, excluding the prior records inside `w:sectPrChange`. */
    sectionCount: number;
    /** Every header/footer reference, including those inside `w:sectPrChange`. */
    headerFooterReferences: readonly HeaderFooterReference[];
};
/** Both facts from one walk of a parsed document tree. */
export declare const collectDocumentSectionFacts: (root: XmlElement) => DocumentSectionFacts;
/** Read the section facts of a `word/document.xml` string under the shared resource limits. */
export declare const readDocumentSectionFacts: (xml: string) => DocumentSectionFacts;
