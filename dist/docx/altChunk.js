// src/docx/altChunk.ts
import {
  getAttribute,
  getChildElements,
  getLocalName,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var ALT_CHUNK_READER_DIAGNOSTIC = "[Unsupported w:altChunk content]";
var ALT_CHUNK_PLAIN_TEXT_LIMIT_BYTES = 1e6;
var OFFICE_RELATIONSHIPS_NAMESPACE_URI = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
var isAltChunkMarkup = (xml) => {
  const element = getChildElements(parseXml(xml, OOXML_NAMESPACE_SCOPE)).at(0);
  return element?.type === "element" && getLocalName(element.name) === "altChunk" && WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "");
};
var getAltChunkRelationshipId = (xml) => {
  const element = getChildElements(parseXml(xml, OOXML_NAMESPACE_SCOPE)).at(0);
  if (element?.type !== "element" || getLocalName(element.name) !== "altChunk" || !WORDPROCESSINGML_NAMESPACE_URIS.has(element.namespaceUri ?? "")) {
    return;
  }
  return getAttribute(element, OFFICE_RELATIONSHIPS_NAMESPACE_URI, "id") ?? undefined;
};
export {
  ALT_CHUNK_PLAIN_TEXT_LIMIT_BYTES,
  ALT_CHUNK_READER_DIAGNOSTIC,
  getAltChunkRelationshipId,
  isAltChunkMarkup
};
