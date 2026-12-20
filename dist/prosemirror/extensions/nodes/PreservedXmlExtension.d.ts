/**
 * An opaque inline atom for a run child folio does not model.
 *
 * The editor cannot edit markup it has no model for, and it does not have to:
 * it only has to not lose it. The node carries the captured bytes untouched
 * and shows the visible text the markup puts on the line (`w:ruby` renders its
 * `w:rubyBase` there), so the round trip keeps both the document's text and
 * the document's markup.
 */
import type { NodeExtension } from "../types.js";
/** The node name, for callers asking what a paragraph holds. */
export declare const PRESERVED_XML_NODE_NAME = "preservedXml";
export declare const PreservedXmlExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
