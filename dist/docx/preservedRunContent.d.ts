import type { PreservedInline, PreservedXmlContent, Run } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * The visible text a preserved run child contributes, or `""` when it shows
 * nothing. Unknown markup contributes nothing on purpose: guessing at the text
 * of an element folio has never seen would put invented words in a document.
 */
export declare const preservedRunChildText: (element: XmlElement) => string;
/**
 * Capture one unmodelled run child.
 *
 * `captureVerbatimXml` materialises exactly the namespace bindings the
 * fragment's own prefixes need and leaves the canonical ones to the rebuilt
 * root, so ordinary `w:` markup comes back byte for byte while a foreign
 * prefix still arrives bound. Copying the whole root scope onto the fragment
 * instead would rewrite every capture with declarations it does not use.
 */
export declare const preserveRunChild: (element: XmlElement) => PreservedXmlContent;
/**
 * One capture from the shared dispatcher's sink, as a member of the
 * container's own inline union.
 *
 * The sink holds markup the schema does not declare for the container at all,
 * so nothing is known about it beyond its bytes: `text` is empty because a
 * name folio has never seen shows nothing folio can read.
 */
export declare const preservedInlineCapture: (xml: string) => PreservedInline;
/** Capture one unmodelled inline child of a paragraph or an inline wrapper. */
export declare const preserveInlineChild: (element: XmlElement) => PreservedInline;
export declare const withLooseFieldMarkupPreserved: (run: Run, runElement: XmlElement) => Run;
