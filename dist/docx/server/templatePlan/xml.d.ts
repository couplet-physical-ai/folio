/**
 * Raw OOXML helpers shared by the template plan modules: element tests by
 * namespace and local name, source-range splicing, and the prefixes a part
 * binds, so generated markup uses the spelling the part already declares.
 */
import { escapeXmlAttribute, escapeXmlText } from "@stll/docx-core";
import { spliceXml, type XmlSplice } from "../../selectiveXmlPatch.js";
import { type XmlElement } from "../../xmlParser.js";
export { escapeXmlAttribute, escapeXmlText, spliceXml };
export declare const MARKUP_COMPATIBILITY_NAMESPACE: string;
export declare const MATH_NAMESPACE: string;
/** Whether `element` is the WordprocessingML element `localName`. */
export declare const isW: (element: XmlElement, localName: string) => boolean;
/** The WordprocessingML local name of `element`, or null for anything else. */
export declare const wName: (element: XmlElement) => string | null;
export declare const elementChildren: (element: XmlElement | null | undefined) => XmlElement[];
export declare const wChild: (element: XmlElement | null | undefined, localName: string) => XmlElement | null;
export declare const wChildren: (element: XmlElement | null | undefined, localName: string) => XmlElement[];
/** A WordprocessingML attribute, whatever prefix the part spells it with. */
export declare const wAttr: (element: XmlElement | null | undefined, localName: string) => string | null;
/** `w:val` of the child `localName`, or null when the child is absent. */
export declare const wChildVal: (element: XmlElement | null | undefined, localName: string) => string | null;
export declare const integerOrNull: (value: string | null) => number | null;
/**
 * A length attribute in twentieths of a point: a plain number, or a
 * universal measure (`1in`, `2.54cm`), which the schema allows in its place.
 */
export declare const twipsOrNull: (value: string | null) => number | null;
/** A length in half-points: a plain number, or a universal measure such as
 *  `12pt`. */
export declare const halfPointsOrNull: (value: string | null) => number | null;
/** The largest of `values`, or `floor` when none is larger. */
export declare const maxOf: (values: Iterable<number>, floor: number) => number;
/** A relationship attribute (`r:id`, `r:embed`, ...) by local name. */
export declare const relationshipAttr: (element: XmlElement, localName: string) => string | null;
export type XmlRange = {
    start: number;
    end: number;
};
export type { XmlSplice };
/**
 * The slice `[start, end)` of `xml` with the splices that lie inside it
 * applied; null when the owner of part splices refuses the result.
 */
export declare const sliceWithSplices: (xml: string, { start, end }: XmlRange, splices: readonly XmlSplice[]) => string | null;
export type RawPart = {
    path: string;
    xml: string;
    /** The root element, parsed with source ranges. */
    root: XmlElement;
};
/** Parse a part keeping every element's source range, or null when it is not XML. */
export declare const readRawPart: (path: string, xml: string) => RawPart | null;
export declare const rangeOf: (element: XmlElement) => XmlRange | null;
/**
 * Where the content of `element` sits in its source: after the opening tag
 * and before the closing one. Null for an element written self-closed.
 */
export declare const innerRangeOf: (xml: string, element: XmlElement) => XmlRange | null;
/** The prefix `root` binds to one of `uris`, or null when it binds none. */
export declare const prefixFor: (root: XmlElement, uris: ReadonlySet<string>) => {
    prefix: string;
    uri: string;
} | null;
/** The prefixes generated markup uses inside one part. */
export type PartPrefixes = {
    /** WordprocessingML prefix, e.g. `w`. */
    w: string;
    /** WordprocessingML namespace URI of the part. */
    wUri: string;
    /** Relationship attribute prefix and the declaration it needs, when the root has none. */
    r: string;
    rDeclaration: string;
};
/** Null when the part's root binds no prefix to WordprocessingML. */
export declare const partPrefixes: (root: XmlElement) => PartPrefixes | null;
/** Visit every element under `root` in document order, `root` included. */
export declare const walkElements: (root: XmlElement, visit: (element: XmlElement) => void) => void;
