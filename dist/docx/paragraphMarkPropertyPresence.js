// src/docx/paragraphMarkPropertyPresence.ts
import { EMPTY_PROPERTY_SETS } from "@stll/docx-core/ops";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import { getAttributeByNamespaceUri } from "./xmlParser.js";
var EMPTY_MARK_PROPERTIES_ATTRIBUTE = "emptyMarkProperties";
var REVIEW_HISTORY_NAMESPACES = new Set([
  OOXML_NAMESPACES.folio.uri
]);
var serializeEmptyMarkProperties = (paragraph) => {
  const properties = paragraph.formatting?.runProperties;
  const hasCarrier = paragraph.pPrMark !== undefined || paragraph.markPropertyChange !== undefined || paragraph.formatting?.runInWithNext !== undefined;
  if (!hasCarrier || properties === undefined || Object.keys(properties).length !== 0)
    return;
  return `folio:${EMPTY_MARK_PROPERTIES_ATTRIBUTE}="${EMPTY_PROPERTY_SETS.KEEP}"`;
};
var restoreEmptyMarkProperties = (paragraph, element) => {
  if (paragraph.pPrMark === undefined && paragraph.markPropertyChange === undefined && paragraph.formatting?.runInWithNext === undefined || getAttributeByNamespaceUri(element, REVIEW_HISTORY_NAMESPACES, EMPTY_MARK_PROPERTIES_ATTRIBUTE) !== EMPTY_PROPERTY_SETS.KEEP || paragraph.formatting?.runProperties !== undefined)
    return;
  paragraph.formatting = { ...paragraph.formatting, runProperties: {} };
};
export {
  EMPTY_MARK_PROPERTIES_ATTRIBUTE,
  restoreEmptyMarkProperties,
  serializeEmptyMarkProperties
};
