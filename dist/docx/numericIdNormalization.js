// src/docx/numericIdNormalization.ts
import { panic } from "better-result";
import {
  assertValidOoxmlNumericId,
  isOoxmlNumericIdAttributeName,
  isValidOoxmlNumericId,
  mayContainInvalidOoxmlNumericIds,
  mayContainOoxmlNumericIds,
  ooxmlNumericIdDomain
} from "@stll/docx-core";
import {
  parseStreamingXmlWithIdentityVisitor,
  scanStreamingXmlNumericIdAttributes
} from "@stll/docx-core/xml";
import { XmlResourceLimitError } from "@stll/docx-core/xml/limits";
import { REVISION_ELEMENT_NAMES } from "./revisionIdNormalization.js";
import { replaceRawDocxXmlParts } from "./unzip.js";
import {
  getLocalName,
  getNamespaceUri,
  resolveAttributeNamespaceUri
} from "./xmlParser.js";
var identityKey = (value) => {
  const spelling = String(value).trim();
  if (!/^[+-]?\d+$/u.test(spelling))
    return spelling;
  const digits = spelling.replace(/^[+-]?0*/u, "");
  return digits === "" ? "0" : `${spelling.startsWith("-") ? "-" : ""}${digits}`;
};
var identitySpace = ({
  elementName,
  attributeName,
  domain
}) => {
  if (domain === "unsigned32")
    return "drawing";
  const element = getLocalName(elementName);
  const attribute = getLocalName(attributeName);
  switch (attribute === "val" ? element : attribute) {
    case "numId":
      return "numbering-instance";
    case "abstractNumId":
      return "numbering-abstract";
    case "numPicBulletId":
    case "lvlPicBulletId":
      return "numbering-picture";
    default:
      break;
  }
  switch (element) {
    case "footnote":
    case "footnoteReference":
      return "footnote";
    case "endnote":
    case "endnoteReference":
      return "endnote";
    case "id":
      return "content-control";
    default:
      return `annotation:${REVISION_ELEMENT_NAMES.has(element) ? "revision" : element.replace(/(?:Range)?(?:Start|End)$/u, "").replace(/^comment.*$/u, "comment")}`;
  }
};
var identifiedAttributes = (element) => {
  const attributes = [];
  for (const [name, value] of Object.entries(element.attributes ?? {})) {
    if (!isOoxmlNumericIdAttributeName({
      elementName: element.name ?? "",
      attributeName: name
    }))
      continue;
    if (value === undefined || !/^[+-]?\d+$/u.test(String(value).trim()))
      continue;
    const domain = ooxmlNumericIdDomain({
      elementName: element.name ?? "",
      elementNamespace: getNamespaceUri(element),
      attributeName: name,
      attributeNamespace: resolveAttributeNamespaceUri(element, name)
    });
    if (domain === undefined)
      continue;
    attributes.push({
      name,
      value,
      domain,
      space: identitySpace({
        elementName: element.name ?? "",
        attributeName: name,
        domain
      })
    });
  }
  return attributes;
};
var normalizeImportedNumericIds = (parts, options = {}) => {
  if (![...parts.values()].some((xml) => mayContainInvalidOoxmlNumericIds(xml, "range")))
    return parts;
  const normalized = new Map(parts);
  const candidates = [...parts].filter(([, xml]) => mayContainOoxmlNumericIds(xml)).toSorted(([left], [right]) => left.localeCompare(right));
  const spaces = new Map;
  const reservedPools = new Map;
  const changedSpans = new Map;
  let parsedDocument;
  const scan = ({ path, xml, visitor }) => {
    const scanned = path.toLowerCase() === "word/document.xml" && options.onParsedDocument !== undefined ? parseStreamingXmlWithIdentityVisitor(xml, visitor) : scanStreamingXmlNumericIdAttributes(xml, visitor);
    if (scanned.status === "unsupported") {
      throw new XmlResourceLimitError({
        message: `Numeric-id normalization could not safely scan ${path}`,
        limit: "syntax",
        observed: 0,
        allowed: 0
      });
    }
    if (scanned.status === "parsed")
      parsedDocument = scanned.value;
  };
  for (const [path, xml] of candidates) {
    scan({
      path,
      xml,
      visitor: (element, attributeValueSpans) => {
        for (const attribute of identifiedAttributes(element)) {
          let space = spaces.get(attribute.space);
          if (space === undefined) {
            const poolName = attribute.space.startsWith("annotation:") ? "annotation" : attribute.space;
            let reserved = reservedPools.get(poolName);
            if (reserved === undefined) {
              reserved = new Set;
              reservedPools.set(poolName, reserved);
            }
            space = { reserved, replacements: new Map, next: 1 };
            spaces.set(attribute.space, space);
          }
          if (isValidOoxmlNumericId(attribute.value, attribute.domain)) {
            space.reserved.add(Number(attribute.value));
            continue;
          }
          const key = identityKey(attribute.value);
          space.replacements.set(key, "");
          const span = attributeValueSpans.get(attribute.name);
          if (span === undefined)
            panic("Missing imported numeric identity source span");
          let spans = changedSpans.get(path);
          if (spans === undefined) {
            spans = [];
            changedSpans.set(path, spans);
          }
          spans.push({
            start: span.start,
            end: span.end,
            space: attribute.space,
            key,
            element,
            attributeName: attribute.name
          });
        }
        return null;
      }
    });
  }
  for (const space of spaces.values()) {
    for (const key of space.replacements.keys()) {
      while (space.reserved.has(space.next))
        space.next += 1;
      assertValidOoxmlNumericId({
        value: space.next,
        partPath: "import",
        elementName: "allocated identity",
        attributeName: "id"
      });
      const replacement = String(space.next);
      space.replacements.set(key, replacement);
      space.reserved.add(space.next);
      space.next += 1;
    }
  }
  for (const [path, spans] of changedSpans) {
    const xml = parts.get(path);
    if (xml === undefined)
      panic(`Missing imported numeric identity part: ${path}`);
    const chunks = [];
    let cursor = 0;
    for (const span of spans.toSorted((left, right) => left.start - right.start)) {
      const replacement = spaces.get(span.space)?.replacements.get(span.key);
      if (replacement === undefined || replacement === "")
        panic("Missing imported numeric identity replacement");
      if (span.element.attributes === undefined)
        panic("Missing imported numeric identity attributes");
      span.element.attributes[span.attributeName] = replacement;
      chunks.push(xml.slice(cursor, span.start), replacement);
      cursor = span.end;
    }
    chunks.push(xml.slice(cursor));
    normalized.set(path, chunks.join(""));
  }
  if (parsedDocument !== undefined)
    options.onParsedDocument?.(parsedDocument);
  return normalized;
};
var normalizeRawDocxNumericIds = async (raw) => {
  let documentTree;
  const normalized = normalizeImportedNumericIds(raw.allXml, {
    onParsedDocument: (tree) => {
      documentTree = tree;
    }
  });
  if (normalized === raw.allXml)
    return documentTree;
  await replaceRawDocxXmlParts(raw, normalized);
  return documentTree;
};
export {
  normalizeImportedNumericIds,
  normalizeRawDocxNumericIds
};
