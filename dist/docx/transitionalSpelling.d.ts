/**
 * Reading a Strict-spelled value as the Transitional number it stands for.
 *
 * Two places need it: the verbatim-capture conversion, which rewrites a
 * fragment on its way into a rebuilt part, and the typed projection, which has
 * to reach the same number so the model and the markup do not disagree about a
 * width. Both go through {@link transitionalSlotEncoding} rather than deciding
 * for themselves which attributes carry a unit.
 */
import { type PercentUnit, type SlotEncoding } from "./strictValueEncodings.gen.js";
/**
 * The Transitional URI a Strict one stands for, or the URI unchanged.
 *
 * Also used when a rebuilt part falls back to a binding its source declared:
 * declaring a Strict URI on a Transitional root puts every element under that
 * prefix back into the wrong vocabulary.
 */
export declare const toTransitionalNamespaceUri: (uri: string) => string;
/** True for a namespace ECMA-376 Part 4 republished under `purl.oclc.org`. */
export declare const isStrictNamespaceUri: (uri: string) => boolean;
/** Namespaces ECMA-376 Part 4 republished; nothing else starts with this. */
export declare const STRICT_URI_PREFIX = "http://purl.oclc.org/ooxml/";
/** How many of a unit's numbers make one whole percent. */
export declare const NUMBERS_PER_PERCENT: Readonly<Record<PercentUnit, number>>;
/**
 * The percent a value spells out, or undefined when it is not spelled as one.
 *
 * A value written `50%` says what it is; a value written `2500` needs its
 * slot's unit to be read. Callers that must tell the two apart — the
 * verbatim-capture conversion, and `CT_TblWidth`, whose `w:type` is optional —
 * ask here rather than testing for a `%` themselves.
 */
export declare const percentageSpelling: (value: string) => number | undefined;
/**
 * How one slot's Transitional type spells its value as a number.
 *
 * `namespaceUri` is the element's, in either conformance class; the lookup
 * translates it. Omit `attributeLocalName` for element text content.
 */
export declare const transitionalSlotEncoding: (namespaceUri: string | undefined, elementLocalName: string, attributeLocalName?: string) => SlotEncoding | undefined;
