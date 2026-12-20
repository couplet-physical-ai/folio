/**
 * Header/Footer Reference Parser
 *
 * Parses header/footer references (w:headerReference, w:footerReference) that
 * appear in section properties. Extracted from headerFooterParser to break the
 * circular dependency: headerFooterParser -> paragraphParser -> sectionParser -> headerFooterParser.
 */
import type { FooterReference, HeaderFooterType, HeaderReference } from "../types/document.js";
import type { ParseContext } from "./parseContext.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Read a `w:type` attribute as one of ECMA-376's three `ST_HdrFtr` values.
 *
 * The enumeration is `even`, `default` and `first` (17.18.36); `default` is
 * the odd-page header, which is why a producer writing `odd` means the same
 * thing. Word opens such a package, so anything outside the enumeration reads
 * as the default the schema itself defaults to. Everything that compares
 * header/footer reference types has to read them through here, or a
 * normalisation at this boundary looks like a lost reference downstream.
 */
export declare function parseHeaderFooterType(typeAttr: string | null, context?: ParseContext): HeaderFooterType;
/**
 * Parse a header reference from sectPr (w:headerReference)
 */
export declare function parseHeaderReference(element: XmlElement, context?: ParseContext): HeaderReference | null;
/**
 * Parse a footer reference from sectPr (w:footerReference)
 */
export declare function parseFooterReference(element: XmlElement, context?: ParseContext): FooterReference | null;
/**
 * Parse all header references from a sectPr element
 */
export declare function parseHeaderReferences(sectPr: XmlElement): HeaderReference[];
/**
 * Parse all footer references from a sectPr element
 */
export declare function parseFooterReferences(sectPr: XmlElement): FooterReference[];
