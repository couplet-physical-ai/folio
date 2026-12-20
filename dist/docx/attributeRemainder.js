// src/docx/attributeRemainder.ts
import { TaggedError } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import { XML_NAMESPACE_URI } from "@stll/docx-core/xml/namespaces";
import {
  modelledAttributeNames
} from "./propertyElementAttributes.js";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import {
  getLocalName,
  resolveAttributeNamespaceUri
} from "./xmlParser.js";
var CANONICAL_PREFIX = new Map([
  ...Object.entries(OOXML_NAMESPACES).map(([prefix, { uri }]) => [uri, prefix]),
  [XML_NAMESPACE_URI, "xml"]
]);
var XML_LOCAL_NAME = /^[\p{L}_][\p{L}\p{M}\p{N}._\-\u{00B7}\u{203F}-\u{2040}]*$/u;
var InvalidPreservedAttributeErrorBase = TaggedError("InvalidPreservedAttributeError");

class InvalidPreservedAttributeError extends InvalidPreservedAttributeErrorBase {
}
var isSerializablePreservedAttribute = ({
  namespace,
  name
}) => name !== "xmlns" && XML_LOCAL_NAME.test(name) && (namespace === undefined || CANONICAL_PREFIX.has(namespace));
var NO_MODELLED_ATTRIBUTES = new Set;
var DERIVED_PART_ROOT_ATTRIBUTES = new Set([
  "Ignorable"
]);
var attributeRemainder = ({
  element,
  modelled
}) => {
  const attributes = element.attributes;
  if (!attributes) {
    return;
  }
  const remainder = [];
  for (const [spelling, value] of Object.entries(attributes)) {
    if (value === undefined || spelling === "xmlns" || spelling.startsWith("xmlns:")) {
      continue;
    }
    const name = getLocalName(spelling);
    if (modelled.has(name)) {
      continue;
    }
    const namespace = resolveAttributeNamespaceUri(element, spelling);
    if (namespace === OOXML_NAMESPACES.mc.uri && name === "Ignorable") {
      continue;
    }
    if (namespace !== undefined && !CANONICAL_PREFIX.has(namespace)) {
      continue;
    }
    remainder.push({
      ...namespace === undefined ? {} : { namespace },
      name,
      value: String(value)
    });
  }
  return remainder.length === 0 ? undefined : remainder;
};
var NAMES_BY_TABLE = new WeakMap;
var readAttributeBag = (element, modelled) => {
  let names = NAMES_BY_TABLE.get(modelled);
  if (names === undefined) {
    names = new Set(modelledAttributeNames(modelled));
    NAMES_BY_TABLE.set(modelled, names);
  }
  return attributeRemainder({ element, modelled: names });
};
var spelledName = (fragment) => fragment.slice(0, fragment.indexOf("="));
var serializePreservedAttributes = (modelled, preserved) => {
  if (preserved === undefined || preserved.length === 0) {
    return [...modelled];
  }
  const written = new Set(modelled.map(spelledName));
  const fragments = [...modelled];
  for (const attribute of preserved) {
    const { namespace, name, value } = attribute;
    if (!isSerializablePreservedAttribute(attribute)) {
      throw new InvalidPreservedAttributeError({
        message: "A preserved attribute must have an XML local name and a bound namespace",
        name
      });
    }
    const prefix = namespace === undefined ? undefined : CANONICAL_PREFIX.get(namespace);
    const spelling = prefix === undefined ? name : `${prefix}:${name}`;
    if (written.has(spelling)) {
      continue;
    }
    written.add(spelling);
    fragments.push(`${spelling}="${escapeXmlAttribute(value)}"`);
  }
  return fragments;
};
export {
  DERIVED_PART_ROOT_ATTRIBUTES,
  InvalidPreservedAttributeError,
  NO_MODELLED_ATTRIBUTES,
  attributeRemainder,
  isSerializablePreservedAttribute,
  readAttributeBag,
  serializePreservedAttributes
};
