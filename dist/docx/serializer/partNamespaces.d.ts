declare const UnboundNamespacePrefixErrorBase: TaggedErrorClass<"UnboundNamespacePrefixError">;
/**
 * Namespace declarations for parts folio rebuilds from the model.
 *
 * A rebuilt part carries content the parser preserved verbatim: raw property
 * XML, text-box bodies, drawing extensions, unmodeled attributes. That content
 * can use any prefix its producer bound on the source part's root, so a
 * hand-maintained declaration list on the serializer silently drops bindings
 * and emits an unbound prefix, which makes the part malformed and the package
 * unopenable. The declarations are therefore derived: every prefix the
 * assembled part actually uses is resolved through {@link OOXML_NAMESPACES},
 * falling back to what the source part bound, and a prefix that resolves to
 * nothing fails the save instead of being written unbound.
 */
import { type TaggedErrorClass } from "better-result";
import { type OoxmlPrefix } from "@stll/docx-core/xml/namespaces";
/**
 * A namespace a rebuilt WordprocessingML part may declare.
 *
 * `ignorable` marks an extension that decorates baseline elements in place
 * (`w14:paraId`, `w16du:dateUtc`, `wp14:sizeRelH`): a consumer that predates it
 * has to be told through `mc:Ignorable` to skip it, or it rejects the part.
 * Extensions reachable only inside an `mc:AlternateContent` choice or an
 * `a:graphicData` payload (`wps`, `wpg`, `wne`, `cx*`) are already gated by
 * that wrapper, so they stay out of the attribute, as mainstream producers
 * leave them.
 */
export type OoxmlNamespace = {
    readonly uri: string;
    readonly ignorable: boolean;
};
/** Packaging prefixes; they never appear inside a WordprocessingML part. */
type PackagingPrefix = "ct" | "pr";
/**
 * A prefix folio can bind on a rebuilt part without consulting the source.
 *
 * Every prefix the parser resolves is a member, so a prefix the parser
 * understands can always be written back, and {@link OOXML_NAMESPACES} is total
 * over the union: a member with no entry, or an entry with no member, does not
 * compile.
 */
export type OoxmlNamespacePrefix = Exclude<OoxmlPrefix, PackagingPrefix> | "cx" | "cx1" | "cx2" | "cx3" | "cx4" | "cx5" | "cx6" | "cx7" | "cx8" | "aink" | "am3d" | "oel" | "w10" | "w16" | "w16cex" | "w16cid" | "w16du" | "w16sdtdh" | "w16se" | "folio" | "wpi" | "wne";
/**
 * Every namespace a rebuilt part can declare, in the order producers write them.
 *
 * URIs shared with the parser are taken from its table rather than retyped, so
 * the two cannot drift.
 */
export declare const OOXML_NAMESPACES: Readonly<Record<OoxmlNamespacePrefix, OoxmlNamespace>>;
/** A rebuilt part uses a prefix that resolves to no namespace URI. */
export declare class UnboundNamespacePrefixError extends UnboundNamespacePrefixErrorBase<{
    message: string;
    partPath: string;
    prefixes: readonly string[];
}> {
}
/**
 * The `xmlns:*` bindings a source part declared on its root element.
 *
 * Reused when the part is rebuilt so a producer-specific prefix that
 * {@link OOXML_NAMESPACES} does not know keeps the URI the document gave it.
 */
export declare const readRootNamespaceBindings: (partXml: string) => ReadonlyMap<string, string>;
/** The prefixes the element and attribute names of `xml` carry. */
export declare const usedNamespacePrefixes: (xml: string) => ReadonlySet<string>;
/** The part a rebuild replaces: where it lives, and what its root element bound. */
export type SourcePart = {
    path: string;
    bindings: ReadonlyMap<string, string>;
};
export type PartElementOptions = {
    /** Package-relative path of the part, reported when a prefix is unbound. */
    partPath: string;
    /** Qualified name of the root element, for example `w:document`. */
    rootName: string;
    /** Root-element attributes other than the namespace declarations. */
    rootAttributes?: string;
    /**
     * Prefixes declared whether or not the body uses them, so the part keeps a
     * stable shape across saves and unmodeled extensions have somewhere to land.
     */
    baselinePrefixes: readonly OoxmlNamespacePrefix[];
    /** Root bindings of the part being replaced, when the save has the source. */
    sourceBindings: ReadonlyMap<string, string> | undefined;
    /** Assembled part content, everything between the root tags. */
    body: string;
};
/**
 * Wrap an assembled part body in a root element that declares every prefix the
 * part uses and lists the ignorable ones in `mc:Ignorable`.
 */
export declare const serializePartElement: ({ partPath, rootName, rootAttributes, baselinePrefixes, sourceBindings, body, }: PartElementOptions) => string;
export {};
