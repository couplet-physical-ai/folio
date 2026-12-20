// src/prosemirror/annotationMarkers.ts
import { isPreservedAnnotationMarker } from "@stll/docx-core/ops";
import { expectPreservedXmlAttrs } from "./attrs/index.js";
import { PRESERVED_XML_NODE_NAME } from "./extensions/nodes/PreservedXmlExtension.js";
import { PRESERVED_XML_LEVELS } from "./schema/nodes.js";
var isAnnotationMarkerNode = (node) => {
  if (node.type.name !== PRESERVED_XML_NODE_NAME)
    return false;
  const { xml, text, level, foldedListNumber } = expectPreservedXmlAttrs(node);
  return level === PRESERVED_XML_LEVELS.inline && isPreservedAnnotationMarker({ xml, text, foldedListNumber });
};
export {
  isAnnotationMarkerNode
};
