// src/docx/tableRowPropertyPresence.ts
import { EMPTY_PROPERTY_SETS } from "@stll/docx-core/ops";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import { getAttributeByNamespaceUri } from "./xmlParser.js";
var EMPTY_ROW_PROPERTIES_ATTRIBUTE = "emptyRowProperties";
var HISTORY_NAMESPACES = new Set([
  OOXML_NAMESPACES.folio.uri
]);
var retainsEmptyRowProperties = (element) => getAttributeByNamespaceUri(element, HISTORY_NAMESPACES, EMPTY_ROW_PROPERTIES_ATTRIBUTE) === EMPTY_PROPERTY_SETS.KEEP;
var serializeEmptyRowProperties = (row) => {
  if (row.formatting === undefined || row.structuralChange === undefined && !row.propertyChanges?.length)
    return [];
  const { sourceXml: _source, ...properties } = row.formatting;
  return Object.keys(properties).length === 0 ? [`folio:${EMPTY_ROW_PROPERTIES_ATTRIBUTE}="${EMPTY_PROPERTY_SETS.KEEP}"`] : [];
};
var isEmptyRowPropertiesAttribute = ({
  namespace,
  name
}) => namespace === OOXML_NAMESPACES.folio.uri && name === EMPTY_ROW_PROPERTIES_ATTRIBUTE;
export {
  EMPTY_ROW_PROPERTIES_ATTRIBUTE,
  isEmptyRowPropertiesAttribute,
  retainsEmptyRowProperties,
  serializeEmptyRowProperties
};
