/**
 * XML Parser Utilities for OOXML
 *
 * Provides helper functions for parsing Office Open XML (OOXML) content
 * with proper namespace handling.
 *
 * OOXML uses many namespaces:
 * - w:  WordprocessingML (main document content)
 * - a:  DrawingML (graphics)
 * - r:  Relationships
 * - wp: Word Drawing positioning
 * - wps: Word Drawing shapes
 * - wpc: Word Drawing canvas
 * - wpg: Word Drawing group
 * - m:  Math
 * - mc: Markup Compatibility
 * - v:  VML (legacy vector graphics)
 * - o:  Office (extensions)
 * - pic: Pictures
 */
import { type XmlElement, type XmlNamespaceScope } from "@stll/docx-core/xml";
import type { ParseContext } from "./parseContext.js";
/**
 * XML element tree node, owned by `@stll/docx-core/xml` with the reader that
 * builds it. Consumers in this package import it from here.
 */
export type { XmlElement, XmlNamespaceScope };
/**
 * Common OOXML namespace URIs, from `@stll/docx-core/xml/namespaces`.
 */
export declare const NAMESPACES: {
    readonly w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    readonly a: "http://schemas.openxmlformats.org/drawingml/2006/main";
    readonly r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    readonly wp: "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
    readonly wp14: "http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing";
    readonly wps: "http://schemas.microsoft.com/office/word/2010/wordprocessingShape";
    readonly wpc: "http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas";
    readonly wpg: "http://schemas.microsoft.com/office/word/2010/wordprocessingGroup";
    readonly pic: "http://schemas.openxmlformats.org/drawingml/2006/picture";
    readonly m: "http://schemas.openxmlformats.org/officeDocument/2006/math";
    readonly mc: "http://schemas.openxmlformats.org/markup-compatibility/2006";
    readonly v: "urn:schemas-microsoft-com:vml";
    readonly o: "urn:schemas-microsoft-com:office:office";
    readonly w14: "http://schemas.microsoft.com/office/word/2010/wordml";
    readonly w15: "http://schemas.microsoft.com/office/word/2012/wordml";
    readonly ct: "http://schemas.openxmlformats.org/package/2006/content-types";
    readonly pr: "http://schemas.openxmlformats.org/package/2006/relationships";
};
/**
 * Parse XML string into element tree
 *
 * @param xml - XML string to parse
 * @returns Parsed element tree
 */
export { OOXML_NAMESPACE_SCOPE } from "@stll/docx-core/xml/namespaces";
export declare function parseXml(xml: string, inheritedNamespaceScope?: XmlNamespaceScope): XmlElement;
/**
 * Serialize an XmlElement back to an XML string.
 *
 * Written here rather than handed to a general-purpose XML builder (the one
 * folio used before) for two reasons. The builder writes a tab or a newline inside an attribute value
 * literally, and XML 1.0 §3.3.3 has every conformant reader normalise those to
 * a space: a `descr="two lines&#xA;"` a source file wrote came back as
 * `descr="two lines "`. `escapeXmlAttribute` writes the character references
 * that survive that step. And the builder returned a string per node, so a
 * subtree's bytes were copied into its parent's answer, its grandparent's and
 * so on, which `writeElement` below replaces with one buffer.
 *
 * Those two are the whole difference from the builder: the attribute
 * character references, an attribute the model dropped written as absent
 * rather than as the word "undefined", and the characters XML 1.0 §2.2 admits
 * no spelling for dropped. Every other rule reproduces its output byte for
 * byte, so replaying a capture is unchanged wherever it was already correct.
 */
export declare function elementToXml(element: XmlElement): string;
/**
 * Parse XML string to a more convenient format
 */
export declare function parseXmlDocument(xml: string): XmlElement | null;
/**
 * Get local name from a prefixed element name
 * e.g., "w:p" -> "p", "a:graphic" -> "graphic"
 */
export declare function getLocalName(name: string | undefined): string;
/**
 * Get namespace prefix from an element name
 * e.g., "w:p" -> "w", "a:graphic" -> "a"
 */
export declare function getNamespacePrefix(name: string): string | null;
/** Namespace URI resolved from the element's in-scope XML declarations. */
export declare const getNamespaceUri: (element: XmlElement) => string | undefined;
/**
 * Namespace URI of one of the element's attributes, by its source spelling.
 *
 * An unprefixed attribute has no namespace — it is not in the element's,
 * which is why this is not {@link getNamespaceUri} with a different argument —
 * and `undefined` is that answer as well as "the prefix resolves to nothing".
 * A caller that must tell the two apart checks the spelling for a colon.
 */
export declare const resolveAttributeNamespaceUri: (element: XmlElement, attributeName: string) => string | undefined;
/** WordprocessingML main namespace, Transitional and Strict (ECMA-376 Parts 1 and 4). */
export declare const WORDPROCESSINGML_NAMESPACE_URIS: ReadonlySet<string>;
/** Office document relationship attributes, Transitional and Strict. */
export declare const OFFICE_RELATIONSHIP_NAMESPACE_URIS: ReadonlySet<string>;
/**
 * First child whose local name matches AND whose resolved namespace URI is
 * one of `namespaceUris`. Unlike {@link findChild}, a same-named element
 * from a foreign namespace is not accepted.
 */
export declare function findChildByNamespaceUri(parent: XmlElement | null | undefined, namespaceUris: ReadonlySet<string>, localName: string): XmlElement | null;
/** First direct child in either supported WordprocessingML namespace. */
export declare const findWordprocessingChild: (parent: XmlElement | null | undefined, localName: string) => XmlElement | null;
/** All direct children whose local name and resolved namespace both match. */
export declare function findChildrenByNamespaceUri(parent: XmlElement | null | undefined, namespaceUris: ReadonlySet<string>, localName: string): XmlElement[];
export type XmlAttributeMatch = {
    name: string;
    value: string;
};
/** Find an attribute whose prefix resolves to one of the accepted namespace URIs. */
export declare function findAttributeByNamespaceUri(element: XmlElement | null | undefined, namespaceUris: ReadonlySet<string>, localName: string): XmlAttributeMatch | null;
/** Get an attribute whose prefix resolves to one of the accepted namespace URIs. */
export declare function getAttributeByNamespaceUri(element: XmlElement | null | undefined, namespaceUris: ReadonlySet<string>, localName: string): string | null;
/**
 * Check if an element matches a given namespaced name
 *
 * @param element - Element to check
 * @param namespace - Namespace prefix (e.g., "w", "a")
 * @param localName - Local element name (e.g., "p", "r")
 */
export declare function matchesName(element: XmlElement, _namespace: string, localName: string): boolean;
/**
 * Find first child element matching the given namespaced name
 *
 * @param parent - Parent element
 * @param namespace - Namespace prefix (e.g., "w")
 * @param localName - Local element name (e.g., "p")
 * @returns First matching child or null
 */
export declare function findChild(parent: XmlElement | null | undefined, _namespace: string, localName: string): XmlElement | null;
/**
 * Find all child elements matching the given namespaced name
 *
 * @param parent - Parent element
 * @param namespace - Namespace prefix
 * @param localName - Local element name
 * @returns Array of matching children
 */
export declare function findChildren(parent: XmlElement | null | undefined, _namespace: string, localName: string): XmlElement[];
/**
 * Find first child element by local name only (ignoring namespace)
 *
 * @param parent - Parent element
 * @param localName - Local element name
 * @returns First matching child or null
 */
export declare function findChildByLocalName(parent: XmlElement | null | undefined, localName: string): XmlElement | null;
/**
 * Find all child elements by local name only
 *
 * @param parent - Parent element
 * @param localName - Local element name
 * @returns Array of matching children
 */
export declare function findChildrenByLocalName(parent: XmlElement | null | undefined, localName: string): XmlElement[];
/**
 * Find first child element by full name (including namespace prefix)
 *
 * @param parent - Parent element
 * @param fullName - Full element name with namespace prefix (e.g., 'wp:extent')
 * @returns First matching child or null
 */
export declare function findByFullName(parent: XmlElement | null | undefined, fullName: string): XmlElement | null;
/**
 * Get all child elements (excludes text nodes, etc.)
 *
 * @param parent - Parent element
 * @returns Array of child elements
 */
export declare function getChildElements(parent: XmlElement | null | undefined): XmlElement[];
/**
 * Folio's normalized Markup Compatibility policy: use the first Choice, which
 * is the established parser behavior when `mc:Requires` cannot be evaluated;
 * use Fallback only when there is no Choice. Callers serialize that selected
 * branch as ordinary WordprocessingML rather than concatenating alternatives.
 */
export declare function selectAlternateContentBranch(alternateContent: XmlElement): XmlElement | undefined;
/**
 * Get an attribute value from an element
 *
 * @param element - Element to get attribute from
 * @param namespace - Namespace prefix for the attribute (or null for no namespace)
 * @param name - Attribute name
 * @returns Attribute value or null if not found
 *
 * Lookup order when a namespace is provided:
 *   1. exact `${namespace}:${name}` match (`w:val`),
 *   2. bare `${name}` match (`val`),
 *   3. any-prefix local-name match (`x:val`, `w14:val`, …).
 *
 * The local-name fallback mirrors `findChild` and lets the parser tolerate
 * producers that rebind the WordprocessingML namespace to an alternative
 * prefix. Without it, attributes such as `x:val` on an `x:alias` element
 * would silently drop on round-trip even though the element itself is
 * recognised.
 */
export declare function getAttribute(element: XmlElement | null | undefined, namespace: string | null, name: string): string | null;
/**
 * Read an attribute by local name, trying the element's own prefix first,
 * then the canonical Word prefix, then unprefixed.
 *
 * OOXML lets a producer bind the WordprocessingML namespace under any
 * prefix the file's xmlns declarations choose, so a strict `w:val` /
 * `w:tag` lookup misses valid docs that use `ns0:` (or any other prefix
 * resolving to the same URI). This helper mirrors `parseBooleanElement`'s
 * tolerance for the attribute path — call it whenever you want to read
 * an OOXML attribute that conventionally lives in the `w:` namespace
 * but could appear under an alternate prefix bound to the same URI.
 */
export declare function getAttributeAnyPrefix(element: XmlElement | null | undefined, localName: string): string | null;
/**
 * Get an attribute value, trying multiple possible names
 *
 * @param element - Element to get attribute from
 * @param names - Array of possible attribute names (with or without namespace)
 * @returns First found attribute value or null
 */
export declare function getAttributeAny(element: XmlElement | null | undefined, names: string[]): string | null;
/**
 * Get all attributes from an element
 *
 * @param element - Element to get attributes from
 * @returns Record of attribute name -> value
 */
export declare function getAttributes(element: XmlElement | null | undefined): Record<string, string>;
/**
 * Get the text content of an element (concatenates all text nodes)
 *
 * @param element - Element to get text from
 * @returns Text content or empty string
 */
export declare function getTextContent(element: XmlElement | null | undefined): string;
/**
 * Read an `ST_OnOff` attribute.
 *
 * The type has three spellings per polarity — `1`/`true`/`on` and
 * `0`/`false`/`off` — and producers use all of them. `undefined` means the
 * author said nothing (absent, or a value outside the type), so the caller
 * still owns what absence means for its own slot.
 *
 * Every on/off attribute goes through here: a hand-rolled `=== "1"` reads
 * `w:beforeAutospacing="on"` as false, and the save path then writes `"0"`,
 * inverting what the document said.
 */
export declare function parseOnOffAttribute(element: XmlElement | null | undefined, namespace: string | null, name: string, context?: ParseContext): boolean | undefined;
/**
 * Check if a child element exists (used for boolean flags in OOXML)
 *
 * @param parent - Parent element
 * @param namespace - Namespace prefix
 * @param localName - Local element name
 * @returns true if child element exists
 */
export declare function hasChild(parent: XmlElement | null | undefined, namespace: string, localName: string): boolean;
/**
 * Parse an OOXML color value
 *
 * @param element - Color element (e.g., w:color)
 * @returns Object with val, themeColor, themeTint, themeShade
 */
export declare function parseColorElement(element: XmlElement | null | undefined): {
    val?: string;
    themeColor?: string;
    themeTint?: string;
    themeShade?: string;
} | null;
/**
 * Parse a numeric value from an attribute, with optional scale
 *
 * @param element - Element containing the attribute
 * @param namespace - Attribute namespace
 * @param name - Attribute name
 * @param scale - Optional scale factor (e.g., 20 for twips to points)
 * @returns Parsed number or undefined
 */
export declare function parseNumericAttribute(element: XmlElement | null | undefined, namespace: string | null, name: string, scale?: number): number | undefined;
/**
 * Parse a zero-based numbering level reference.
 *
 * OOXML numbering levels cannot be negative. Some producers emit negative
 * sentinel values alongside `w:numId="0"` to disable numbering; treat those
 * as an omitted level instead of leaking an invalid value into the model.
 */
export declare function parseNumberingLevelAttribute(element: XmlElement | null | undefined): number | undefined;
/**
 * Parse `w:w` on a table width/height element. A percentage may be spelled the
 * way it reads (`100%`) or as the number its slot counts in
 * (50ths-of-percent, `5000`); the generated slot table says which unit that
 * is, so the two spellings are not decided here.
 */
export declare function parseTableMeasurementValue(element: XmlElement | null | undefined, widthType: string): number | undefined;
/**
 * Parse an OOXML `ST_OnOff` lexical value.
 *
 * `context` is optional and trailing on purpose: every call site that has one
 * reports the value folio declined to read, and the hundred that do not yet
 * thread one keep compiling and keep their behaviour.
 */
export declare function parseOnOffValue(value: string | null | undefined, context?: ParseContext, element?: string): boolean | undefined;
/**
 * Parse a boolean value from an attribute or element presence
 *
 * OOXML boolean conventions:
 * - Element presence with no val attribute = true
 * - w:val="true", w:val="1", or w:val="on" = true
 * - w:val="false", w:val="0", or w:val="off" = false
 *
 * @param element - Element to check
 * @param namespace - Namespace for val attribute
 * @returns boolean value
 */
export declare function parseBooleanElement(element: XmlElement | null | undefined, namespace?: string, context?: ParseContext): boolean;
/**
 * Read a `CT_OnOff` child as the three states it has.
 *
 * `parseBooleanElement` answers a two-state question, so it folds an absent
 * element into the same `false` as an explicit `w:val="0"`. They are not the
 * same thing: absent inherits the style hierarchy, and an explicit off is the
 * only thing that cancels an inherited on. A property set that has to survive
 * a save reads its toggles through here, and writes what it gets back —
 * `undefined` included — so the element it did not carry stays uncarried.
 */
export declare function parseOnOffChild(parent: XmlElement | null | undefined, namespace: string, localName: string, context?: ParseContext): boolean | undefined;
/**
 * Deep find - search recursively for an element
 *
 * @param root - Root element to search from
 * @param namespace - Namespace prefix
 * @param localName - Local element name
 * @returns First matching element found or null
 */
export declare function findDeep(root: XmlElement | null | undefined, namespace: string, localName: string): XmlElement | null;
/**
 * Find all elements matching name, searching recursively
 *
 * @param root - Root element to search from
 * @param namespace - Namespace prefix
 * @param localName - Local element name
 * @returns Array of all matching elements
 */
export declare function findAllDeep(root: XmlElement | null | undefined, namespace: string, localName: string): XmlElement[];
/**
 * Collect every `xmlns` / `xmlns:*` declaration from an element's attributes.
 *
 * The serializer's hard-coded root namespaces only cover canonical prefixes
 * (`a`, `w`, `wp`, `v`, `o`, …); a DOCX that binds a namespace to a
 * non-canonical prefix would replay an unbound prefix when a captured subtree
 * is emitted on its own. Carrying the source declarations forward keeps the
 * raw replay self-contained regardless of the producer's prefix choice.
 */
export declare function collectXmlnsDeclarations(element: XmlElement): Record<string, string>;
/**
 * Merge an element's own `xmlns` / `xmlns:*` declarations onto an inherited
 * in-scope set, returning the accumulated set. Threaded down the ancestor
 * chain (root -> paragraph -> run -> pict), the element's own declarations
 * override an inherited binding for the same prefix, matching XML scoping. The
 * inherited object is not mutated; the same reference is returned unchanged when
 * the element declares nothing.
 */
export declare function mergeXmlnsDeclarations(inherited: Record<string, string>, element: XmlElement): Record<string, string>;
/**
 * Return a shallow clone of `element` carrying the inherited namespace
 * declarations needed by its raw subtree.
 *
 * Existing declarations retain their authored order. Only missing, referenced
 * bindings are appended, which makes repeated detach/replay cycles idempotent
 * even when the surrounding document declares a different namespace superset.
 * If a producer omitted a binding for a standard OOXML prefix, use its
 * canonical binding so the detached subtree is valid on its first replay.
 */
export declare function cloneWithXmlnsDeclarations(element: XmlElement, xmlnsDecls: Record<string, string>): XmlElement;
/**
 * Shallow clone of an element that keeps its resolved namespace metadata.
 *
 * `namespaceUri` and `namespaceScope` are non-enumerable so structural
 * comparisons stay stable, which also means a plain spread drops them and
 * every namespace-URI lookup on the copy misses. Re-attaching over the
 * original's scope leaves resolution unchanged whether or not the clone
 * carries `xmlns` attributes of its own.
 */
export declare function cloneElement(element: XmlElement, overrides: Partial<XmlElement>): XmlElement;
