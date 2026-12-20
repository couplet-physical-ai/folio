// src/docx/runPropertyPresence.ts
import { EMPTY_PROPERTY_SETS } from "@stll/docx-core/ops";
import { OOXML_NAMESPACES } from "./serializer/partNamespaces.js";
import { getAttributeByNamespaceUri } from "./xmlParser.js";
var EMPTY_RUN_PROPERTIES_ATTRIBUTE = "emptyRunProperties";
var PREVIOUS_PROPERTIES_ATTRIBUTE = "previousProperties";
var HISTORY_NAMESPACES = new Set([
  OOXML_NAMESPACES.folio.uri
]);
var retainsEmptyRunProperties = (element) => getAttributeByNamespaceUri(element, HISTORY_NAMESPACES, EMPTY_RUN_PROPERTIES_ATTRIBUTE) === EMPTY_PROPERTY_SETS.KEEP;
var omitsPreviousRunProperties = (element) => getAttributeByNamespaceUri(element, HISTORY_NAMESPACES, PREVIOUS_PROPERTIES_ATTRIBUTE) === EMPTY_PROPERTY_SETS.OMIT;
var serializePreviousRunProperties = (properties) => properties === undefined ? ` folio:${PREVIOUS_PROPERTIES_ATTRIBUTE}="${EMPTY_PROPERTY_SETS.OMIT}"` : "";
var serializeEmptyRunProperties = (run) => run.propertyChanges?.length && run.formatting !== undefined && Object.keys(run.formatting).length === 0 ? [`folio:${EMPTY_RUN_PROPERTIES_ATTRIBUTE}="${EMPTY_PROPERTY_SETS.KEEP}"`] : [];
var isEmptyRunPropertiesAttribute = ({
  namespace,
  name
}) => namespace === OOXML_NAMESPACES.folio.uri && name === EMPTY_RUN_PROPERTIES_ATTRIBUTE;
export {
  EMPTY_RUN_PROPERTIES_ATTRIBUTE,
  isEmptyRunPropertiesAttribute,
  omitsPreviousRunProperties,
  retainsEmptyRunProperties,
  serializeEmptyRunProperties,
  serializePreviousRunProperties
};
