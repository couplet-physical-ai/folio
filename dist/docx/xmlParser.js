// src/docx/xmlParser.ts
import { escapeXmlAttribute, escapeXmlText } from "@stll/docx-core";
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import {
  readXml,
  XmlReadError
} from "@stll/docx-core/xml";
import {
  attachXmlNamespaceContext,
  EMPTY_NAMESPACE_SCOPE,
  OOXML_NS,
  resolveNamespaceUri
} from "@stll/docx-core/xml/namespaces";
import {
  NUMBERS_PER_PERCENT,
  percentageSpelling,
  transitionalSlotEncoding
} from "./transitionalSpelling.js";
import { universalMeasureAs } from "./universalMeasure.js";
import { OOXML_NAMESPACE_SCOPE } from "@stll/docx-core/xml/namespaces";
var NAMESPACES = OOXML_NS;
function parseXml(xml, inheritedNamespaceScope = EMPTY_NAMESPACE_SCOPE) {
  const read = readXml(xml, {
    conformance: "tolerant",
    inheritedNamespaceScope
  });
  if (read.status === "rejected") {
    throw new XmlReadError({
      message: `XML part could not be read: ${read.reason}`,
      reason: read.reason
    });
  }
  return read.value;
}
function elementToXml(element) {
  const out = [];
  writeElement(element, out);
  return out.join("");
}
var writeElement = (element, out) => {
  if (element.type === "text") {
    const text = String(element.text ?? "");
    if (text !== "") {
      out.push(escapeXmlText(text));
    }
    return;
  }
  const name = element.name ?? "";
  out.push(`<${name}`);
  if (element.attributes) {
    for (const [attribute, value] of Object.entries(element.attributes)) {
      if (value === undefined) {
        continue;
      }
      out.push(` ${attribute}="${escapeXmlAttribute(String(value))}"`);
    }
  }
  const openingSlot = out.push("") - 1;
  const contentStart = out.length;
  for (const child of element.elements ?? []) {
    writeElement(child, out);
  }
  if (out.length === contentStart) {
    out[openingSlot] = "/>";
    return;
  }
  out[openingSlot] = ">";
  out.push(`</${name}>`);
};
function parseXmlDocument(xml) {
  try {
    const parsed = parseXml(xml);
    if (parsed.elements && parsed.elements.length > 0) {
      for (const element of parsed.elements) {
        if (element.type === "element") {
          return element;
        }
      }
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function getLocalName(name) {
  if (!name) {
    return "";
  }
  if (name[1] === ":") {
    return name.slice(2);
  }
  const colonIndex = name.indexOf(":");
  return colonIndex !== -1 ? name.slice(colonIndex + 1) : name;
}
function getNamespacePrefix(name) {
  if (name[1] === ":") {
    return name[0] ?? null;
  }
  const colonIndex = name.indexOf(":");
  return colonIndex !== -1 ? name.slice(0, colonIndex) : null;
}
var getNamespaceUri = (element) => element.namespaceUri;
var resolveAttributeNamespaceUri = (element, attributeName) => {
  const colonIndex = attributeName.indexOf(":");
  if (colonIndex === -1) {
    return;
  }
  return resolveNamespaceUri(element.namespaceScope, attributeName.slice(0, colonIndex));
};
var WORDPROCESSINGML_NAMESPACE_URIS = new Set([
  NAMESPACES.w,
  "http://purl.oclc.org/ooxml/wordprocessingml/main"
]);
var OFFICE_RELATIONSHIP_NAMESPACE_URIS = new Set([
  NAMESPACES.r,
  "http://purl.oclc.org/ooxml/officeDocument/relationships"
]);
function findChildByNamespaceUri(parent, namespaceUris, localName) {
  if (!parent?.elements) {
    return null;
  }
  for (const child of parent.elements) {
    if (child.type === "element" && hasLocalName(child.name, localName) && namespaceUris.has(child.namespaceUri ?? "")) {
      return child;
    }
  }
  return null;
}
var findWordprocessingChild = (parent, localName) => findChildByNamespaceUri(parent, WORDPROCESSINGML_NAMESPACE_URIS, localName);
function findChildrenByNamespaceUri(parent, namespaceUris, localName) {
  if (!parent?.elements) {
    return [];
  }
  return parent.elements.filter((child) => child.type === "element" && hasLocalName(child.name, localName) && namespaceUris.has(child.namespaceUri ?? ""));
}
function findAttributeByNamespaceUri(element, namespaceUris, localName) {
  if (!element?.attributes) {
    return null;
  }
  for (const [name, value] of Object.entries(element.attributes)) {
    if (value === undefined || getLocalName(name) !== localName) {
      continue;
    }
    const prefix = getNamespacePrefix(name);
    if (prefix !== null && namespaceUris.has(resolveNamespaceUri(element.namespaceScope, prefix) ?? "")) {
      return { name, value: String(value) };
    }
  }
  return null;
}
function getAttributeByNamespaceUri(element, namespaceUris, localName) {
  return findAttributeByNamespaceUri(element, namespaceUris, localName)?.value ?? null;
}
function hasLocalName(name, localName) {
  if (!name) {
    return false;
  }
  if (name === localName) {
    return true;
  }
  const localNameOffset = name.length - localName.length;
  return localNameOffset > 0 && name[localNameOffset - 1] === ":" && name.endsWith(localName);
}
function matchesName(element, _namespace, localName) {
  if (!element.name) {
    return false;
  }
  return hasLocalName(element.name, localName);
}
function findChild(parent, _namespace, localName) {
  if (!parent || !parent.elements) {
    return null;
  }
  for (const child of parent.elements) {
    if (child.type !== "element") {
      continue;
    }
    if (hasLocalName(child.name, localName)) {
      return child;
    }
  }
  return null;
}
function findChildren(parent, _namespace, localName) {
  if (!parent || !parent.elements) {
    return [];
  }
  const results = [];
  for (const child of parent.elements) {
    if (child.type !== "element") {
      continue;
    }
    if (hasLocalName(child.name, localName)) {
      results.push(child);
    }
  }
  return results;
}
function findChildByLocalName(parent, localName) {
  if (!parent || !parent.elements) {
    return null;
  }
  for (const child of parent.elements) {
    if (child.type !== "element") {
      continue;
    }
    if (hasLocalName(child.name, localName)) {
      return child;
    }
  }
  return null;
}
function findChildrenByLocalName(parent, localName) {
  if (!parent || !parent.elements) {
    return [];
  }
  const results = [];
  for (const child of parent.elements) {
    if (child.type === "element" && hasLocalName(child.name, localName)) {
      results.push(child);
    }
  }
  return results;
}
function findByFullName(parent, fullName) {
  if (!parent || !parent.elements) {
    return null;
  }
  for (const child of parent.elements) {
    if (child.type !== "element") {
      continue;
    }
    if (child.name === fullName) {
      return child;
    }
  }
  return null;
}
function getChildElements(parent) {
  if (!parent || !parent.elements) {
    return [];
  }
  const results = [];
  for (const child of parent.elements) {
    if (child.type === "element") {
      results.push(child);
    }
  }
  return results;
}
function selectAlternateContentBranch(alternateContent) {
  let fallback;
  for (const child of getChildElements(alternateContent)) {
    if (getNamespaceUri(child) !== NAMESPACES.mc)
      continue;
    switch (getLocalName(child.name)) {
      case "Choice":
        return child;
      case "Fallback":
        fallback ??= child;
        break;
      default:
        break;
    }
  }
  return fallback;
}
function getAttribute(element, namespace, name) {
  if (!element || !element.attributes) {
    return null;
  }
  const attrs = element.attributes;
  if (namespace) {
    const prefixedValue = attrs[`${namespace}:${name}`];
    if (prefixedValue !== undefined) {
      return prefixedValue;
    }
  }
  const unprefixedValue = attrs[name];
  if (unprefixedValue !== undefined) {
    return unprefixedValue;
  }
  if (namespace) {
    for (const key in attrs) {
      if (hasLocalName(key, name)) {
        return attrs[key] ?? null;
      }
    }
  }
  return null;
}
function getAttributeAnyPrefix(element, localName) {
  if (!element) {
    return null;
  }
  const elementName = element.name ?? "";
  const colonIdx = elementName.indexOf(":");
  const elementPrefix = colonIdx > 0 ? elementName.slice(0, colonIdx) : null;
  if (elementPrefix && elementPrefix !== "w") {
    const fromPrefix = getAttribute(element, elementPrefix, localName);
    if (fromPrefix !== null) {
      return fromPrefix;
    }
  }
  const canonical = getAttribute(element, "w", localName);
  if (canonical !== null) {
    return canonical;
  }
  const attrs = element.attributes;
  if (attrs) {
    for (const key in attrs) {
      if (hasLocalName(key, localName)) {
        const value = attrs[key];
        if (value === undefined) {
          return null;
        }
        return typeof value === "string" ? value : String(value);
      }
    }
  }
  return null;
}
function getAttributeAny(element, names) {
  if (!element || !element.attributes) {
    return null;
  }
  const attrs = element.attributes;
  for (const name of names) {
    if (name in attrs) {
      return attrs[name] ?? null;
    }
  }
  return null;
}
function getAttributes(element) {
  if (!element || !element.attributes) {
    return {};
  }
  return element.attributes;
}
function getTextContent(element) {
  if (!element) {
    return "";
  }
  if ("text" in element && typeof element.text === "string") {
    return element.text;
  }
  if (!element.elements) {
    return "";
  }
  let text = "";
  for (const child of element.elements) {
    if (child.type === "text" && "text" in child) {
      text += child.text ?? "";
    } else if (child.type === "element") {
      text += getTextContent(child);
    }
  }
  return text;
}
function parseOnOffAttribute(element, namespace, name, context) {
  return parseOnOffValue(getAttribute(element, namespace, name), context, element?.name ?? name);
}
function hasChild(parent, namespace, localName) {
  return findChild(parent, namespace, localName) !== null;
}
function parseColorElement(element) {
  if (!element) {
    return null;
  }
  const val = getAttribute(element, "w", "val");
  const themeColor = getAttribute(element, "w", "themeColor");
  const themeTint = getAttribute(element, "w", "themeTint");
  const themeShade = getAttribute(element, "w", "themeShade");
  return {
    ...val != null ? { val } : {},
    ...themeColor != null ? { themeColor } : {},
    ...themeTint != null ? { themeTint } : {},
    ...themeShade != null ? { themeShade } : {}
  };
}
function parseNumericAttribute(element, namespace, name, scale = 1) {
  const value = getAttribute(element, namespace, name);
  if (value === null) {
    return;
  }
  const unit = transitionalSlotEncoding(element?.namespaceUri, getLocalName(element?.name), name)?.measure;
  const measure = unit === undefined ? undefined : universalMeasureAs(value, unit);
  if (measure !== undefined) {
    return measure * scale;
  }
  const num = Number.parseInt(value, 10);
  if (Number.isNaN(num)) {
    return;
  }
  return num * scale;
}
function parseNumberingLevelAttribute(element) {
  const level = parseNumericAttribute(element, "w", "val");
  return level !== undefined && level >= 0 ? level : undefined;
}
function parseTableMeasurementValue(element, widthType) {
  const raw = getAttribute(element, "w", "w");
  if (raw === null) {
    return;
  }
  const trimmed = raw.trim();
  if (widthType === "pct") {
    const percent = percentageSpelling(trimmed);
    const unit = element === null || element === undefined ? undefined : transitionalSlotEncoding(element.namespaceUri, getLocalName(element.name), "w")?.percent;
    if (percent !== undefined && unit !== undefined) {
      return Math.round(percent * NUMBERS_PER_PERCENT[unit]);
    }
  }
  const measure = universalMeasureAs(trimmed, "twips");
  if (measure !== undefined) {
    return measure;
  }
  const num = Number.parseInt(trimmed, 10);
  return Number.isNaN(num) ? undefined : num;
}
function parseOnOffValue(value, context, element) {
  if (value === null || value === undefined) {
    return;
  }
  switch (value) {
    case "1":
    case "true":
    case "on":
      return true;
    case "0":
    case "false":
    case "off":
      return false;
    default:
      context?.warn({
        code: PARSE_WARNING_CODES.unrecognisedOnOffValue,
        value,
        ...element === undefined ? {} : { element }
      });
      return;
  }
}
function parseBooleanElement(element, namespace = "w", context) {
  if (!element) {
    return false;
  }
  let val = null;
  const elementName = element.name ?? "";
  const colonIdx = elementName.indexOf(":");
  const elementPrefix = colonIdx > 0 ? elementName.slice(0, colonIdx) : null;
  if (elementPrefix && elementPrefix !== namespace) {
    val = getAttribute(element, elementPrefix, "val");
  }
  if (val === null) {
    val = getAttribute(element, namespace, "val");
  }
  if (val === null && element.attributes) {
    for (const [key, value] of Object.entries(element.attributes)) {
      if (key === "val" || key.endsWith(":val")) {
        val = value;
        break;
      }
    }
  }
  if (val === null) {
    return true;
  }
  return parseOnOffValue(val, context, elementName) ?? false;
}
function parseOnOffChild(parent, namespace, localName, context) {
  const element = findChildren(parent, namespace, localName).at(-1);
  return element === undefined ? undefined : parseBooleanElement(element, namespace, context);
}
function findDeep(root, namespace, localName) {
  if (!root) {
    return null;
  }
  if (matchesName(root, namespace, localName)) {
    return root;
  }
  if (root.elements) {
    for (const child of root.elements) {
      if (child.type !== "element") {
        continue;
      }
      const found = findDeep(child, namespace, localName);
      if (found) {
        return found;
      }
    }
  }
  return null;
}
function findAllDeep(root, namespace, localName) {
  const results = [];
  function search(element) {
    if (!element) {
      return;
    }
    if (matchesName(element, namespace, localName)) {
      results.push(element);
    }
    if (element.elements) {
      for (const child of element.elements) {
        if (child.type === "element") {
          search(child);
        }
      }
    }
  }
  search(root);
  return results;
}
var MAX_XMLNS_DECLARATIONS_PER_ELEMENT = 64;
var MAX_XMLNS_VALUE_LENGTH = 512;
var MAX_XMLNS_DECLARATION_CHARS = 8192;
var xmlnsDeclarationChars = (declarations) => {
  let chars = 0;
  for (const [name, value] of Object.entries(declarations)) {
    chars += name.length + value.length;
  }
  return chars;
};
function collectXmlnsDeclarations(element) {
  const out = {};
  const attrs = element.attributes;
  if (!attrs) {
    return out;
  }
  let declarationCount = 0;
  let declarationChars = 0;
  for (const key in attrs) {
    if (declarationCount >= MAX_XMLNS_DECLARATIONS_PER_ELEMENT) {
      break;
    }
    const value = attrs[key];
    if (key !== "xmlns" && !key.startsWith("xmlns:")) {
      continue;
    }
    if (value === undefined) {
      continue;
    }
    const declaration = String(value);
    if (declaration.length > MAX_XMLNS_VALUE_LENGTH) {
      continue;
    }
    if (declarationChars + key.length + declaration.length > MAX_XMLNS_DECLARATION_CHARS) {
      break;
    }
    out[key] = declaration;
    declarationCount += 1;
    declarationChars += key.length + declaration.length;
  }
  return out;
}
function mergeXmlnsDeclarations(inherited, element) {
  const own = collectXmlnsDeclarations(element);
  for (const _key in own) {
    const merged = { ...inherited, ...own };
    return xmlnsDeclarationChars(merged) > MAX_XMLNS_DECLARATION_CHARS ? inherited : merged;
  }
  return inherited;
}
var QNAME_VALUE_ATTRIBUTES = new Set([
  "Ignorable",
  "PreserveAttributes",
  "PreserveElements",
  "ProcessContent",
  "Requires"
]);
var addPrefix = (name, prefixes) => {
  const separatorIndex = name.indexOf(":");
  if (separatorIndex > 0) {
    prefixes.add(name.slice(0, separatorIndex));
  }
};
var collectUsedNamespacePrefixes = (element, prefixes = new Set) => {
  if (element.name) {
    if (element.name.includes(":")) {
      addPrefix(element.name, prefixes);
    } else {
      prefixes.add("");
    }
  }
  if (element.attributes) {
    for (const [name, value] of Object.entries(element.attributes)) {
      if (name === "xmlns" || name.startsWith("xmlns:")) {
        continue;
      }
      addPrefix(name, prefixes);
      const localName = name.slice(name.indexOf(":") + 1);
      if (name !== "xsi:type" && !QNAME_VALUE_ATTRIBUTES.has(localName)) {
        continue;
      }
      for (const token of String(value).split(/\s+/u)) {
        const separatorIndex = token.indexOf(":");
        prefixes.add(separatorIndex > 0 ? token.slice(0, separatorIndex) : token);
      }
    }
  }
  if (element.elements) {
    for (const child of element.elements) {
      if (child.type === "element") {
        collectUsedNamespacePrefixes(child, prefixes);
      }
    }
  }
  return prefixes;
};
var isCanonicalNamespacePrefix = (prefix) => Object.hasOwn(NAMESPACES, prefix);
function cloneWithXmlnsDeclarations(element, xmlnsDecls) {
  const prefixes = collectUsedNamespacePrefixes(element);
  const additions = {};
  const attributes = element.attributes ?? {};
  for (const prefix of prefixes) {
    const name = `xmlns:${prefix}`;
    const declaration = prefix === "" ? "xmlns" : name;
    if (attributes[declaration] !== undefined || prefix === "xml") {
      continue;
    }
    const sourceBinding = resolveNamespaceUri(element.namespaceScope, prefix);
    const inheritedBinding = xmlnsDecls[declaration];
    const binding = sourceBinding ?? inheritedBinding;
    if (binding !== undefined) {
      additions[declaration] = binding;
    } else if (isCanonicalNamespacePrefix(prefix)) {
      additions[declaration] = NAMESPACES[prefix];
    }
  }
  for (const _key in additions) {
    return cloneElement(element, {
      attributes: { ...attributes, ...additions }
    });
  }
  return element;
}
function cloneElement(element, overrides) {
  const clone = { ...element, ...overrides };
  attachXmlNamespaceContext(clone, element.namespaceScope);
  return clone;
}
export {
  NAMESPACES,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  OOXML_NAMESPACE_SCOPE,
  WORDPROCESSINGML_NAMESPACE_URIS,
  cloneElement,
  cloneWithXmlnsDeclarations,
  collectXmlnsDeclarations,
  elementToXml,
  findAllDeep,
  findAttributeByNamespaceUri,
  findByFullName,
  findChild,
  findChildByLocalName,
  findChildByNamespaceUri,
  findChildren,
  findChildrenByLocalName,
  findChildrenByNamespaceUri,
  findDeep,
  findWordprocessingChild,
  getAttribute,
  getAttributeAny,
  getAttributeAnyPrefix,
  getAttributeByNamespaceUri,
  getAttributes,
  getChildElements,
  getLocalName,
  getNamespacePrefix,
  getNamespaceUri,
  getTextContent,
  hasChild,
  matchesName,
  mergeXmlnsDeclarations,
  parseBooleanElement,
  parseColorElement,
  parseNumberingLevelAttribute,
  parseNumericAttribute,
  parseOnOffAttribute,
  parseOnOffChild,
  parseOnOffValue,
  parseTableMeasurementValue,
  parseXml,
  parseXmlDocument,
  resolveAttributeNamespaceUri,
  selectAlternateContentBranch
};
