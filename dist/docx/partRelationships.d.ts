import type { Relationship } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const EMPTY_RELS_XML: string;
type PartRelationship = {
    /** The relationships part, `word/_rels/document.xml.rels` say. */
    relsPath: string;
    type: string;
    /** The part the relationship reaches, as the archive names it. */
    partPath: string;
};
/** Preserve the root's namespace binding and all bytes outside the insertion. */
export declare const relationshipAppender: (xml: string, reservedIds?: Iterable<string>) => {
    root: XmlElement;
    nextId: () => import("@stll/docx-core/model").RelationshipId;
    /** A snapshot of the original part plus this complete batch. */
    withEntries: (entries: readonly Relationship[]) => string;
} | null;
/**
 * `xml` with the relationship; as it is when it holds it already, and `null`
 * when it is no relationships part.
 */
export declare const withPartRelationship: (xml: string, relationship: PartRelationship) => string | null;
/** `xml` without the relationships of the type that reach the part. */
export declare const withoutPartRelationship: (xml: string, relationship: PartRelationship) => string;
export {};
