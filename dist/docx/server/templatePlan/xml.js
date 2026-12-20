// src/docx/server/templatePlan/xml.ts
import { escapeXmlAttribute, escapeXmlText } from "@stll/docx-core";
import {
  getXmlSourceRange,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import { spliceXml } from "../../selectiveXmlPatch.js";
import { universalMeasureAs } from "../../universalMeasure.js";
import {
  getAttributeByNamespaceUri,
  getLocalName,
  NAMESPACES,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "../../xmlParser.js";
var MARKUP_COMPATIBILITY_NAMESPACE = NAMESPACES.mc;
var MATH_NAMESPACE = NAMESPACES.m;
var isW = (element, localName) => element.type === "element" && getLocalName(element.name) === localName && WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "");
var wName = (element) => element.type === "element" && WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "") ? getLocalName(element.name) : null;
var elementChildren = (element) => (element?.elements ?? []).filter((child) => child.type === "element");
var wChild = (element, localName) => elementChildren(element).find((child) => isW(child, localName)) ?? null;
var wChildren = (element, localName) => elementChildren(element).filter((child) => isW(child, localName));
var wAttr = (element, localName) => getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, localName);
var wChildVal = (element, localName) => wAttr(wChild(element, localName), "val");
var integerOrNull = (value) => {
  if (value === null || !/^-?\d+$/u.test(value.trim())) {
    return null;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
};
var twipsOrNull = (value) => integerOrNull(value) ?? (value === null ? null : universalMeasureAs(value.trim(), "twips") ?? null);
var halfPointsOrNull = (value) => integerOrNull(value) ?? (value === null ? null : universalMeasureAs(value.trim(), "halfPoints") ?? null);
var maxOf = (values, floor) => {
  let max = floor;
  for (const value of values) {
    if (value > max) {
      max = value;
    }
  }
  return max;
};
var relationshipAttr = (element, localName) => getAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, localName);
var sliceWithSplices = (xml, { start, end }, splices) => spliceXml(xml.slice(start, end), splices.filter((splice) => splice.start >= start && splice.end <= end).map((splice) => ({
  start: splice.start - start,
  end: splice.end - start,
  newXml: splice.newXml
})));
var readRawPart = (path, xml) => {
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed") {
    return null;
  }
  const root = elementChildren(parsed.value).at(0);
  return root === undefined ? null : { path, xml, root };
};
var rangeOf = (element) => getXmlSourceRange(element) ?? null;
var innerRangeOf = (xml, element) => {
  const range = rangeOf(element);
  if (range === null) {
    return null;
  }
  if (xml.slice(range.end - 2, range.end) === "/>") {
    return null;
  }
  const close = xml.lastIndexOf("</", range.end - 1);
  let open = -1;
  let quote = "";
  for (let index = range.start;index < range.end; index += 1) {
    const char = xml[index];
    if (quote !== "") {
      if (char === quote) {
        quote = "";
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ">") {
      open = index + 1;
      break;
    }
  }
  return open === -1 || close < open ? null : { start: open, end: close };
};
var prefixFor = (root, uris) => {
  for (const [name, value] of Object.entries(root.attributes ?? {})) {
    if (name.startsWith("xmlns:") && value !== undefined && uris.has(String(value))) {
      return { prefix: name.slice("xmlns:".length), uri: String(value) };
    }
  }
  return null;
};
var FALLBACK_RELATIONSHIP_PREFIX = "folioR";
var partPrefixes = (root) => {
  const w = prefixFor(root, WORDPROCESSINGML_NAMESPACE_URIS);
  if (w === null) {
    return null;
  }
  const r = prefixFor(root, OFFICE_RELATIONSHIP_NAMESPACE_URIS);
  return {
    w: w.prefix,
    wUri: w.uri,
    r: r?.prefix ?? FALLBACK_RELATIONSHIP_PREFIX,
    rDeclaration: r === null ? ` xmlns:${FALLBACK_RELATIONSHIP_PREFIX}="${NAMESPACES.r}"` : ""
  };
};
var walkElements = (root, visit) => {
  const stack = [root];
  while (stack.length > 0) {
    const element = stack.pop();
    if (element === undefined || element.type !== "element") {
      continue;
    }
    visit(element);
    const children = element.elements ?? [];
    for (let index = children.length - 1;index >= 0; index -= 1) {
      const child = children[index];
      if (child !== undefined) {
        stack.push(child);
      }
    }
  }
};
export {
  MARKUP_COMPATIBILITY_NAMESPACE,
  MATH_NAMESPACE,
  elementChildren,
  escapeXmlAttribute,
  escapeXmlText,
  halfPointsOrNull,
  innerRangeOf,
  integerOrNull,
  isW,
  maxOf,
  partPrefixes,
  prefixFor,
  rangeOf,
  readRawPart,
  relationshipAttr,
  sliceWithSplices,
  spliceXml,
  twipsOrNull,
  wAttr,
  wChild,
  wChildVal,
  wChildren,
  wName,
  walkElements
};
