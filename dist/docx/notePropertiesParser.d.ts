/**
 * Note Properties Parser
 *
 * Parses footnote/endnote properties (w:footnotePr, w:endnotePr) that appear
 * in section properties. Extracted from footnoteParser to break the circular
 * dependency: footnoteParser -> paragraphParser -> sectionParser -> footnoteParser.
 */
import type { EndnoteProperties, FootnoteProperties } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Parse footnote properties from w:footnotePr element
 * (Can appear in w:sectPr or w:settings)
 */
export declare function parseFootnoteProperties(element: XmlElement | null): FootnoteProperties;
/**
 * Parse endnote properties from w:endnotePr element
 * (Can appear in w:sectPr or w:settings)
 */
export declare function parseEndnoteProperties(element: XmlElement | null): EndnoteProperties;
