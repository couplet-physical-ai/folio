// src/docx/opaqueCarrier.ts
import {
  getChildElements,
  getLocalName,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC = "[Unsupported block-level tracked-change content]";
var REVISION_WRAPPERS = new Set([
  "ins",
  "del",
  "moveFrom",
  "moveTo"
]);
var opaqueRevisionCarrierName = (xml) => {
  const visit = (element) => {
    const localName = getLocalName(element.name);
    if (WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "") && REVISION_WRAPPERS.has(localName)) {
      return `w:${localName}`;
    }
    for (const child of getChildElements(element)) {
      const match = visit(child);
      if (match !== undefined) {
        return match;
      }
    }
    return;
  };
  for (const root of getChildElements(parseXml(xml, OOXML_NAMESPACE_SCOPE))) {
    const match = visit(root);
    if (match !== undefined) {
      return match;
    }
  }
  return;
};
var countOpaqueRevisionWrappers = (xml) => {
  const count = (element) => {
    const localName = getLocalName(element.name);
    let total = WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "") && REVISION_WRAPPERS.has(localName) ? 1 : 0;
    for (const child of getChildElements(element)) {
      total += count(child);
    }
    return total;
  };
  return getChildElements(parseXml(xml, OOXML_NAMESPACE_SCOPE)).reduce((total, element) => total + count(element), 0);
};
var isOpaqueNestedRowMarkup = (xml) => {
  const element = getChildElements(parseXml(xml, OOXML_NAMESPACE_SCOPE)).at(0);
  return element !== undefined && getLocalName(element.name) === "tr" && WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "");
};
export {
  OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC,
  countOpaqueRevisionWrappers,
  isOpaqueNestedRowMarkup,
  opaqueRevisionCarrierName
};
