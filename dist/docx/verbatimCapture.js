// src/docx/verbatimCapture.ts
import { panic, TaggedError } from "better-result";
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { readXml } from "@stll/docx-core/xml";
import {
  assertXmlResourceLimits,
  FOLIO_XML_RESOURCE_LIMITS
} from "@stll/docx-core/xml/limits";
import { encodeUtf8 } from "../utils/textEncoding.js";
import {
  TRANSITIONAL_NAMESPACE_BY_STRICT_URI
} from "./strictValueEncodings.gen.js";
import {
  isStrictNamespaceUri,
  NUMBERS_PER_PERCENT,
  percentageSpelling,
  STRICT_URI_PREFIX,
  toTransitionalNamespaceUri,
  transitionalSlotEncoding
} from "./transitionalSpelling.js";
import { roundHalfAwayFromZero, universalMeasureAs } from "./universalMeasure.js";
import {
  cloneElement,
  elementToXml,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  NAMESPACES,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
import { getDocxXmlLexicalIssue, getDocxXmlSafetyIssue } from "./xmlSafety.js";
var UntranslatableStrictNamespaceErrorBase = TaggedError("UntranslatableStrictNamespaceError");

class UntranslatableStrictNamespaceError extends UntranslatableStrictNamespaceErrorBase {
}
var TRANSITIONAL_URIS = new Set(TRANSITIONAL_NAMESPACE_BY_STRICT_URI.values());
var XML_NAMESPACE_URI = "http://www.w3.org/XML/1998/namespace";
var XMLNS_NAMESPACE_URI = "http://www.w3.org/2000/xmlns/";
var XSI_NAMESPACE_URI = "http://www.w3.org/2001/XMLSchema-instance";
var NCNAME = /^[\p{L}_][\p{L}\p{N}._\-\u00b7\p{M}]*$/u;
var MC_QNAME_LIST_ATTRIBUTES = new Set([
  "PreserveAttributes",
  "PreserveElements",
  "ProcessContent"
]);
var DRAWING_EXTENSION_MARKERS = [
  "/wordprocessingCanvas",
  "/wordprocessingDrawing",
  "/wordprocessingGroup",
  "/wordprocessingInk",
  "/wordprocessingShape"
];
var isUnschemadDrawingNamespace = (uri) => !TRANSITIONAL_URIS.has(uri) && DRAWING_EXTENSION_MARKERS.some((marker) => uri.includes(marker));
var transitionalValue = (value, namespaceUri, encoding) => {
  const measureUnit = encoding?.measure;
  if (measureUnit !== undefined) {
    const measure = universalMeasureAs(value, measureUnit);
    if (measure !== undefined) {
      return String(measure);
    }
  }
  const percentage = percentageSpelling(value);
  if (percentage === undefined) {
    return value;
  }
  const percentUnit = encoding?.percent ?? (isUnschemadDrawingNamespace(namespaceUri) ? "thousandthPercent" : undefined);
  if (percentUnit === undefined) {
    return value;
  }
  return String(roundHalfAwayFromZero(percentage * NUMBERS_PER_PERCENT[percentUnit]));
};
var originOf = (element, inherited) => {
  const uri = element.namespaceUri;
  if (uri === undefined) {
    return inherited;
  }
  if (isStrictNamespaceUri(uri)) {
    return "strict";
  }
  if (uri.startsWith(STRICT_URI_PREFIX)) {
    throw new UntranslatableStrictNamespaceError({
      message: `Strict namespace ${uri} has no Transitional counterpart; folio will not replay it under a Transitional root.`,
      uri
    });
  }
  return TRANSITIONAL_URIS.has(uri) ? "transitional" : inherited;
};
var attributeSlotEncoding = (element, name) => {
  if (getNamespacePrefix(name) !== null) {
    const attributeUri = resolveAttributeNamespaceUri(element, name);
    if (attributeUri === undefined || element.namespaceUri === undefined || toTransitionalNamespaceUri(attributeUri) !== toTransitionalNamespaceUri(element.namespaceUri))
      return;
  }
  return transitionalSlotEncoding(element.namespaceUri, getLocalName(element.name), getLocalName(name));
};
var convertAttributes = (element, namespaceUri, convertValues) => {
  const attributes = element.attributes ?? {};
  let converted;
  for (const [name, raw] of Object.entries(attributes)) {
    if (typeof raw !== "string") {
      continue;
    }
    let next = raw;
    if (name === "xmlns" || name.startsWith("xmlns:")) {
      next = toTransitionalNamespaceUri(raw);
    } else if (convertValues) {
      next = transitionalValue(raw, namespaceUri, attributeSlotEncoding(element, name));
    }
    if (next === raw) {
      continue;
    }
    converted ??= { ...attributes };
    converted[name] = next;
  }
  return converted;
};
var childWithValue = (child, text) => text === child.text ? child : { ...child, text };
var toTransitional = (element, inherited) => {
  if (element.type === "text") {
    return element;
  }
  const origin = originOf(element, inherited);
  const namespaceUri = element.namespaceUri === undefined ? "" : toTransitionalNamespaceUri(element.namespaceUri);
  const localName = getLocalName(element.name);
  const textEncoding = transitionalSlotEncoding(element.namespaceUri, localName);
  const attributes = element.attributes ? convertAttributes(element, namespaceUri, origin === "strict") : undefined;
  let elements;
  for (const [index, child] of (element.elements ?? []).entries()) {
    const next = origin === "strict" && child.type === "text" && typeof child.text === "string" ? childWithValue(child, transitionalValue(child.text, namespaceUri, textEncoding)) : toTransitional(child, origin);
    if (next === child) {
      continue;
    }
    elements ??= [...element.elements ?? []];
    elements[index] = next;
  }
  if (attributes === undefined && elements === undefined) {
    return element;
  }
  return {
    ...element,
    ...attributes === undefined ? {} : { attributes },
    ...elements === undefined ? {} : { elements }
  };
};
var scopeDeclaresStrict = (scope) => {
  for (let current = scope;current; current = current.parent) {
    for (const uri of current.bindings.values()) {
      if (uri.startsWith(STRICT_URI_PREFIX)) {
        return true;
      }
    }
  }
  return false;
};
var resolveNamespaceBinding = (scope, prefix) => {
  if (prefix === "xml") {
    return XML_NAMESPACE_URI;
  }
  for (let current = scope;current; current = current.parent) {
    const value = current.bindings.get(prefix);
    if (value !== undefined) {
      return value;
    }
  }
  return;
};
var namespaceValueKind = (element, attributeName) => {
  const prefix = getNamespacePrefix(attributeName);
  const namespaceUri = prefix === null ? "" : toTransitionalNamespaceUri(resolveNamespaceBinding(element.namespaceScope, prefix) ?? "");
  const localName = getLocalName(attributeName);
  if (namespaceUri === XSI_NAMESPACE_URI && localName === "type") {
    return "qname";
  }
  if (namespaceUri === NAMESPACES.mc) {
    if (localName === "Ignorable" || localName === "MustUnderstand") {
      return "prefix-list";
    }
    if (MC_QNAME_LIST_ATTRIBUTES.has(localName)) {
      return "qname-list";
    }
  }
  if (prefix === null && localName === "Requires" && getLocalName(element.name ?? "") === "Choice" && toTransitionalNamespaceUri(element.namespaceUri ?? "") === NAMESPACES.mc) {
    return "prefix-list";
  }
  return null;
};
var referencedNamespacePrefixes = (element, attributeName, value) => {
  const kind = namespaceValueKind(element, attributeName);
  if (kind === null) {
    return [];
  }
  const tokens = value.trim() === "" ? [] : value.trim().split(/\s+/u);
  if (kind === "qname" && tokens.length !== 1) {
    return null;
  }
  const prefixes = [];
  for (const token of tokens) {
    if (kind === "prefix-list") {
      if (!NCNAME.test(token) || resolveNamespaceBinding(element.namespaceScope, token) === undefined) {
        return null;
      }
      prefixes.push(token);
      continue;
    }
    const parts = token.split(":");
    if (parts.length > 2 || parts.some((part) => !NCNAME.test(part))) {
      return null;
    }
    const prefix = parts.length === 2 ? parts[0] : "";
    if (prefix !== "" && resolveNamespaceBinding(element.namespaceScope, prefix) === undefined) {
      return null;
    }
    prefixes.push(prefix);
  }
  return prefixes;
};
var materializeInheritedNamespaceBindings = (element) => {
  const additions = {};
  const rootAttributes = element.attributes ?? {};
  const addInheritedBinding = (node, prefix) => {
    if (prefix === "xml" || prefix === "xmlns") {
      return;
    }
    const attributeName = prefix === "" ? "xmlns" : `xmlns:${prefix}`;
    if (rootAttributes[attributeName] !== undefined || additions[attributeName] !== undefined) {
      return;
    }
    const namespaceUri = resolveNamespaceBinding(node.namespaceScope, prefix);
    if (namespaceUri === undefined) {
      return;
    }
    const canonicalNamespace = OOXML_NAMESPACE_SCOPE.bindings.get(prefix);
    if (canonicalNamespace !== undefined && toTransitionalNamespaceUri(namespaceUri) === canonicalNamespace) {
      return;
    }
    additions[attributeName] = namespaceUri;
  };
  const visit = (node, inheritedDeclarations) => {
    const declarations = new Set(inheritedDeclarations);
    for (const name of Object.keys(node.attributes ?? {})) {
      if (name === "xmlns") {
        declarations.add("");
      } else if (name.startsWith("xmlns:")) {
        declarations.add(name.slice("xmlns:".length));
      }
    }
    const elementPrefix = node.name ? getNamespacePrefix(node.name) : null;
    if (elementPrefix !== null && !declarations.has(elementPrefix)) {
      addInheritedBinding(node, elementPrefix);
    } else if (elementPrefix === null && !declarations.has("")) {
      addInheritedBinding(node, "");
    }
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      if (name === "xmlns" || name.startsWith("xmlns:")) {
        continue;
      }
      const attributePrefix = getNamespacePrefix(name);
      if (attributePrefix !== null && !declarations.has(attributePrefix)) {
        addInheritedBinding(node, attributePrefix);
      }
      const prefixes = referencedNamespacePrefixes(node, name, String(value));
      if (prefixes === null) {
        continue;
      }
      for (const prefix of prefixes) {
        if (!declarations.has(prefix)) {
          addInheritedBinding(node, prefix);
        }
      }
    }
    for (const child of node.elements ?? []) {
      if (child.type === "element") {
        visit(child, declarations);
      }
    }
  };
  visit(element, new Set);
  return Object.keys(additions).length === 0 ? element : cloneElement(element, {
    attributes: { ...rootAttributes, ...additions }
  });
};
var captureVerbatimXml = (element) => {
  const replayableElement = materializeInheritedNamespaceBindings(element);
  const xml = elementToXml(replayableElement);
  if (!xml.includes(STRICT_URI_PREFIX) && !scopeDeclaresStrict(replayableElement.namespaceScope)) {
    return xml;
  }
  return elementToXml(toTransitional(replayableElement, "transitional"));
};
var hasRequiredNamespaceBindings = (element, required) => {
  if (!required) {
    return true;
  }
  for (const [prefix, namespaceUri] of required) {
    const resolved = resolveNamespaceBinding(element.namespaceScope, prefix);
    if (resolved === undefined || toTransitionalNamespaceUri(resolved) !== namespaceUri) {
      return false;
    }
  }
  return true;
};
var validNamespaceDeclaration = (name, value) => {
  if (name === "xmlns") {
    return value !== XML_NAMESPACE_URI && value !== XMLNS_NAMESPACE_URI;
  }
  const prefix = name.slice("xmlns:".length);
  const normalizedPrefix = prefix.toLowerCase();
  if (normalizedPrefix.startsWith("xml") && prefix !== "xml") {
    return false;
  }
  if (prefix === "xml") {
    return value === XML_NAMESPACE_URI;
  }
  return value !== "" && value !== XML_NAMESPACE_URI && value !== XMLNS_NAMESPACE_URI;
};
var hasBoundNamespaces = (root) => {
  const pending = [root];
  while (pending.length > 0) {
    const element = pending.pop();
    if (!element || element.type !== "element" || !element.name) {
      return false;
    }
    const elementPrefix = getNamespacePrefix(element.name);
    if (elementPrefix === "xmlns" || elementPrefix !== null && elementPrefix !== "xml" && resolveNamespaceBinding(element.namespaceScope, elementPrefix) === undefined) {
      return false;
    }
    const expandedAttributeNames = new Set;
    for (const [name, rawValue] of Object.entries(element.attributes ?? {})) {
      const value = String(rawValue ?? "");
      if (name === "xmlns" || name.startsWith("xmlns:")) {
        if (!validNamespaceDeclaration(name, value)) {
          return false;
        }
        continue;
      }
      const prefix = getNamespacePrefix(name);
      if (prefix === "xmlns" || prefix !== null && prefix !== "xml" && resolveNamespaceBinding(element.namespaceScope, prefix) === undefined) {
        return false;
      }
      const attributeNamespace = prefix === null ? "" : resolveNamespaceBinding(element.namespaceScope, prefix);
      const replayNamespace = toTransitionalNamespaceUri(attributeNamespace ?? "");
      const expandedName = `${replayNamespace}\x00${getLocalName(name)}`;
      if (expandedAttributeNames.has(expandedName)) {
        return false;
      }
      expandedAttributeNames.add(expandedName);
      if (referencedNamespacePrefixes(element, name, value) === null) {
        return false;
      }
    }
    for (const child of getChildElements(element)) {
      pending.push(child);
    }
  }
  return true;
};
var readCompactReplayRoot = ({
  xml,
  limits,
  inheritedNamespaceScope
}) => {
  try {
    const resources = assertXmlResourceLimits({
      xml,
      ...limits === undefined ? {} : { limits }
    });
    if (getDocxXmlLexicalIssue(xml) !== null)
      return;
    const parsed = readXml(xml, {
      conformance: "well-formed",
      ...inheritedNamespaceScope === undefined ? {} : { inheritedNamespaceScope }
    });
    if (parsed.status !== "parsed")
      return;
    const root = getChildElements(parsed.value).at(0);
    return root === undefined ? undefined : { root, resources };
  } catch {
    return;
  }
};
var isNamespaceAttribute = (name) => name === "xmlns" || name.startsWith("xmlns:");
var hasReplayOpeningDeclarations = ({
  attributes
}) => attributes !== undefined && Object.keys(attributes).some((name) => isNamespaceAttribute(name) || getLocalName(name) === "Ignorable");
var compactSuffixToken = /* @__PURE__ */ Symbol("compact-replay-suffix");
var prepareCompactReplaySuffix = (suffix) => {
  if (!suffix.startsWith(" ") || suffix.includes("<") || suffix.includes(">") || suffix.includes("&"))
    return;
  const envelope = `<folio-replay-suffix${suffix}/>`;
  const checked = readCompactReplayRoot({ xml: envelope });
  if (checked === undefined || checked.resources.elements !== 1)
    return;
  const { root, resources } = checked;
  if (root.namespaceScope === undefined || !hasBoundNamespaces(root))
    return;
  const compatibility = Object.keys(root.attributes ?? {}).filter((name) => !isNamespaceAttribute(name));
  const ignorable = compatibility.at(0);
  if (compatibility.length > 1 || ignorable !== undefined && (getLocalName(ignorable) !== "Ignorable" || resolveAttributeNamespaceUri(root, ignorable) !== NAMESPACES.mc))
    return;
  return Object.freeze({
    [compactSuffixToken]: true,
    serialized: suffix,
    inherited: root.namespaceScope,
    limits: Object.freeze({
      ...FOLIO_XML_RESOURCE_LIMITS,
      maxBytes: FOLIO_XML_RESOURCE_LIMITS.maxBytes - encodeUtf8(suffix).byteLength,
      maxAttributesPerPart: FOLIO_XML_RESOURCE_LIMITS.maxAttributesPerPart - resources.attributes
    })
  });
};
var isSafeCompactReplayFragment = ({
  xml,
  suffix
}) => {
  if (!xml.startsWith("<") || xml.includes("&") || xml.includes("<?"))
    return false;
  const checked = readCompactReplayRoot({
    xml,
    limits: suffix.limits,
    inheritedNamespaceScope: suffix.inherited
  });
  if (checked === undefined)
    return false;
  return checked.resources.maxDepth < FOLIO_XML_RESOURCE_LIMITS.maxDepth && !hasReplayOpeningDeclarations(checked.root) && hasBoundNamespaces(checked.root);
};
var parsedReplayEnvelope = (xml, inheritedNamespaceScope) => {
  let wrapper;
  try {
    wrapper = parseXml(`<folio-replay-envelope>${xml}</folio-replay-envelope>`, inheritedNamespaceScope).elements?.at(0);
  } catch {
    return null;
  }
  if (!wrapper || wrapper.type !== "element") {
    return null;
  }
  let root = null;
  for (const child of wrapper.elements ?? []) {
    if (child.type === "text") {
      if (String(child.text ?? "").trim() !== "") {
        return null;
      }
      continue;
    }
    if (child.type !== "element" || root !== null) {
      return null;
    }
    root = child;
  }
  return root;
};
var xmlResourceCounts = (xml) => {
  try {
    return assertXmlResourceLimits({ xml });
  } catch {
    return;
  }
};
var EMPTY_NAMESPACE_SCOPE = { bindings: new Map };
var isSafeCapturedXmlDocument = (xml) => {
  const trimmed = xml.trim();
  if (trimmed === "")
    return false;
  const resources = xmlResourceCounts(xml);
  if (resources === undefined)
    return false;
  if (xml.startsWith("<") && !xml.includes("&") && !xml.includes("<?")) {
    if (resources.maxDepth >= FOLIO_XML_RESOURCE_LIMITS.maxDepth || getDocxXmlLexicalIssue(xml) !== null)
      return false;
    const parsed = readXml(xml, { conformance: "well-formed" });
    const root = parsed.status === "parsed" ? getChildElements(parsed.value).at(0) : undefined;
    return root !== undefined && hasBoundNamespaces(root);
  }
  if (getDocxXmlSafetyIssue(xml) !== null)
    return false;
  const root = parsedReplayEnvelope(trimmed, EMPTY_NAMESPACE_SCOPE);
  return root !== null && hasBoundNamespaces(root);
};
var captureAllowedElement = (element, {
  allowedLocalNames,
  allowedNamespaceUris,
  inheritedNamespaceScope,
  requiredNamespaceBindings,
  transform,
  validate
}) => {
  let passesDomainValidation = true;
  try {
    passesDomainValidation = validate?.(element) ?? true;
  } catch {
    return null;
  }
  if (element.type !== "element" || !element.name || !allowedLocalNames.has(getLocalName(element.name)) || !allowedNamespaceUris.has(toTransitionalNamespaceUri(element.namespaceUri ?? "")) || !hasBoundNamespaces(element) || !hasRequiredNamespaceBindings(element, requiredNamespaceBindings) || !passesDomainValidation) {
    return null;
  }
  try {
    const replayElement = transform?.(element) ?? element;
    const transformedPassesDomainValidation = transform === undefined ? true : validate?.(replayElement) ?? true;
    if (!transformedPassesDomainValidation || !hasBoundNamespaces(replayElement) || !hasRequiredNamespaceBindings(replayElement, requiredNamespaceBindings)) {
      return null;
    }
    const captured = captureVerbatimXml(replayElement);
    const capturedRoot = parsedReplayEnvelope(captured, inheritedNamespaceScope ?? OOXML_NAMESPACE_SCOPE);
    if (capturedRoot === null || !hasBoundNamespaces(capturedRoot) || !hasRequiredNamespaceBindings(capturedRoot, requiredNamespaceBindings) || !(validate?.(capturedRoot) ?? true)) {
      return null;
    }
    return captured;
  } catch {
    return null;
  }
};
var sanitizeCapturedXmlElement = (xml, options) => {
  const trimmed = xml.trim();
  if (!trimmed) {
    return null;
  }
  if (xmlResourceCounts(xml) === undefined || getDocxXmlSafetyIssue(xml) !== null) {
    return null;
  }
  const root = parsedReplayEnvelope(trimmed, options.inheritedNamespaceScope ?? OOXML_NAMESPACE_SCOPE);
  return root ? captureAllowedElement(root, options) : null;
};
var CAPTURED_XML_SANITIZER_CACHE_CHARACTERS = 2 * 1024 * 1024;
var CAPTURED_XML_SANITIZER_ENTRY_OVERHEAD_CHARACTERS = 64;
var capturedXmlCacheCharacters = (xml, sanitized) => CAPTURED_XML_SANITIZER_ENTRY_OVERHEAD_CHARACTERS + xml.length + (sanitized?.length ?? 0);
var createCapturedXmlSanitizer = (options) => {
  const cache = new Map;
  let cachedCharacters = 0;
  return (xml) => {
    if (xml === undefined) {
      return null;
    }
    const cached = cache.get(xml);
    if (cached !== undefined) {
      return cached;
    }
    const sanitized = sanitizeCapturedXmlElement(xml, options);
    const characters = capturedXmlCacheCharacters(xml, sanitized);
    if (characters > CAPTURED_XML_SANITIZER_CACHE_CHARACTERS) {
      return sanitized;
    }
    for (const [oldestXml, oldestSanitized] of cache) {
      if (cachedCharacters + characters <= CAPTURED_XML_SANITIZER_CACHE_CHARACTERS) {
        break;
      }
      cache.delete(oldestXml);
      cachedCharacters -= capturedXmlCacheCharacters(oldestXml, oldestSanitized);
    }
    cache.set(xml, sanitized);
    cachedCharacters += characters;
    return sanitized;
  };
};
var STRICT_BY_TRANSITIONAL = new Map([...TRANSITIONAL_NAMESPACE_BY_STRICT_URI].map(([strict, transitional]) => [
  transitional,
  strict
]));
var strictPercentage = (value, unit) => /^-?\d+(?:\.\d+)?$/u.test(value) ? `${Number(value) / NUMBERS_PER_PERCENT[unit]}%` : value;
var strictElement = (element) => {
  const localName = getLocalName(element.name);
  for (const [name, value] of Object.entries(element.attributes ?? {})) {
    if (typeof value !== "string")
      continue;
    if (name === "xmlns" || name.startsWith("xmlns:")) {
      element.attributes[name] = STRICT_BY_TRANSITIONAL.get(value) ?? value;
      continue;
    }
    if (localName === "graphicData" && toTransitionalNamespaceUri(element.namespaceUri ?? "") === NAMESPACES.a && name === "uri") {
      element.attributes[name] = STRICT_BY_TRANSITIONAL.get(value) ?? value;
      continue;
    }
    const encoding = attributeSlotEncoding(element, name);
    if (encoding?.percent && (!encoding.measure || getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, "type") === "pct")) {
      element.attributes[name] = strictPercentage(value, encoding.percent);
    }
  }
  const encoding = transitionalSlotEncoding(element.namespaceUri, localName);
  for (const child of element.elements ?? []) {
    if (child.type === "element")
      strictElement(child);
    else if (child.type === "text" && typeof child.text === "string" && encoding?.percent) {
      child.text = strictPercentage(child.text, encoding.percent);
    }
  }
};
var cloneSourceProfileTree = (element) => cloneElement(element, {
  ...element.attributes === undefined ? {} : { attributes: { ...element.attributes } },
  ...element.elements === undefined ? {} : { elements: element.elements.map(cloneSourceProfileTree) }
});
var captureSourceProfileXml = (element, conformance) => {
  const owned = cloneSourceProfileTree(element);
  if (conformance === DOCX_CONFORMANCE_CLASSES.STRICT)
    strictElement(owned);
  const xml = elementToXml(owned);
  if (!isSafeCapturedXmlDocument(xml))
    panic("Generated source-profile markup is unsafe.");
  return xml;
};
export {
  UntranslatableStrictNamespaceError,
  captureSourceProfileXml,
  captureVerbatimXml,
  createCapturedXmlSanitizer,
  hasReplayOpeningDeclarations,
  isSafeCapturedXmlDocument,
  isSafeCompactReplayFragment,
  prepareCompactReplaySuffix
};
