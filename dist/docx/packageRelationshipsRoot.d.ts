/**
 * OPC writes every relationships part in one namespace, in Strict and
 * Transitional packages alike. A package `_rels/.rels` whose root is not a
 * `Relationships` element in that namespace (one in the office relationships
 * namespace, the one `r:` attributes use, say) is not package relationships:
 * both engines refuse it whole, before any reader takes a guess at it.
 */
import { Result, type TaggedErrorClass } from "better-result";
import { type XmlElement } from "./xmlParser.js";
export declare const PACKAGE_RELATIONSHIPS_NAMESPACE_URI = "http://schemas.openxmlformats.org/package/2006/relationships";
/** The package relationships part's name, lowercased: OPC names are case-insensitive. */
export declare const PACKAGE_RELATIONSHIPS_PART = "_rels/.rels";
declare const MalformedPackageRelationshipsErrorBase: TaggedErrorClass<"MalformedPackageRelationshipsError">;
/** A package relationships part whose root is not package relationships. */
export declare class MalformedPackageRelationshipsError extends MalformedPackageRelationshipsErrorBase<{
    message: string;
    /** The part, as the archive spells it. */
    part: string;
    /** The root element's namespace URI; `undefined` when it has none. */
    namespaceUri: string | undefined;
}> {
}
/** The root of the package relationships part `xml`, or its refusal. */
export declare const packageRelationshipsRoot: (part: string, xml: string) => Result<XmlElement, MalformedPackageRelationshipsError>;
export {};
