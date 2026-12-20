// src/docx/diagramPreview.ts
import { decodePartText } from "@stll/docx-core/zip";
import { resolveRelationshipIdOfType, resolveRelativePath } from "./relsParser.js";
import {
  findChildByNamespaceUri,
  getAttribute,
  getAttributeByNamespaceUri,
  getLocalName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseNumericAttribute,
  parseXmlDocument
} from "./xmlParser.js";
var MAX_PREVIEW_SHAPES = 128;
var MAX_PREVIEW_POINTS = 512;
var DRAWINGML_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main"
]);
var DIAGRAM_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/diagram",
  "http://purl.oclc.org/ooxml/drawingml/diagram"
]);
var DIAGRAM_DRAWING_NAMESPACE_URIS = new Set([
  "http://schemas.microsoft.com/office/drawing/2008/diagram"
]);
var DIAGRAM_DATA_RELATIONSHIP_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData";
var DIAGRAM_DRAWING_RELATIONSHIP_TYPE = "http://schemas.microsoft.com/office/2007/relationships/diagramDrawing";
var DOCUMENT_PART_PATH = "word/document.xml";
var WORD_DRAWING_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
  "http://purl.oclc.org/ooxml/drawingml/wordprocessingDrawing"
]);
var extent = (drawing) => {
  const container = findChildByNamespaceUri(drawing, WORD_DRAWING_NAMESPACE_URIS, "inline") ?? findChildByNamespaceUri(drawing, WORD_DRAWING_NAMESPACE_URIS, "anchor");
  const value = findChildByNamespaceUri(container, WORD_DRAWING_NAMESPACE_URIS, "extent");
  return {
    width: parseNumericAttribute(value, null, "cx") ?? 0,
    height: parseNumericAttribute(value, null, "cy") ?? 0
  };
};
var partByRelationshipId = ({
  rels,
  media,
  rId,
  type,
  cache
}) => {
  const resolved = resolveRelationshipIdOfType(rels, rId ?? undefined, type);
  if (resolved.status !== "resolved" || !resolved.relationship.target) {
    return null;
  }
  const path = resolveRelativePath(DOCUMENT_PART_PATH, resolved.relationship.target);
  const cached = cache.get(path);
  if (cached !== undefined) {
    return cached;
  }
  const file = media.get(path);
  const parsed = file?.data ? parseXmlDocument(decodePartText(new Uint8Array(file.data), { byteOrderMark: "drop" })) : null;
  cache.set(path, parsed);
  return parsed;
};
var matchesNamespace = (element, namespaceUris, localName) => element.namespaceUri !== undefined && namespaceUris.has(element.namespaceUri) && getLocalName(element.name ?? "") === localName;
var descendantsByNamespace = (root, namespaceUris, localName, limit) => {
  const result = [];
  const visit = (element) => {
    if (matchesNamespace(element, namespaceUris, localName)) {
      result.push(element);
      return result.length < limit;
    }
    for (const child of element.elements ?? []) {
      if (child.type === "element" && !visit(child)) {
        return false;
      }
    }
    return true;
  };
  visit(root);
  return result;
};
var firstDescendantByNamespace = (root, namespaceUris, localName) => {
  if (matchesNamespace(root, namespaceUris, localName)) {
    return root;
  }
  for (const child of root.elements ?? []) {
    if (child.type !== "element") {
      continue;
    }
    const found = firstDescendantByNamespace(child, namespaceUris, localName);
    if (found) {
      return found;
    }
  }
  return null;
};
var cachedDiagramShapes = (graphicData, rels, media, cache) => {
  const relIds = findChildByNamespaceUri(graphicData, DIAGRAM_NAMESPACE_URIS, "relIds");
  const data = partByRelationshipId({
    rels,
    media,
    cache,
    rId: getAttributeByNamespaceUri(relIds, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "dm"),
    type: DIAGRAM_DATA_RELATIONSHIP_TYPE
  });
  if (!data) {
    return [];
  }
  const dataModelExt = firstDescendantByNamespace(data, DIAGRAM_DRAWING_NAMESPACE_URIS, "dataModelExt");
  const root = partByRelationshipId({
    rels,
    media,
    cache,
    rId: getAttribute(dataModelExt, null, "relId"),
    type: DIAGRAM_DRAWING_RELATIONSHIP_TYPE
  });
  if (!root) {
    return [];
  }
  const shapes = [];
  for (const shape of descendantsByNamespace(root, DIAGRAM_DRAWING_NAMESPACE_URIS, "sp", MAX_PREVIEW_SHAPES)) {
    const properties = findChildByNamespaceUri(shape, DIAGRAM_DRAWING_NAMESPACE_URIS, "spPr");
    const transform = findChildByNamespaceUri(properties, DRAWINGML_NAMESPACE_URIS, "xfrm");
    const offset = findChildByNamespaceUri(transform, DRAWINGML_NAMESPACE_URIS, "off");
    const size = findChildByNamespaceUri(transform, DRAWINGML_NAMESPACE_URIS, "ext");
    const width = parseNumericAttribute(size, null, "cx") ?? 0;
    const height = parseNumericAttribute(size, null, "cy") ?? 0;
    if (width <= 0 || height <= 0) {
      continue;
    }
    const fill = findChildByNamespaceUri(properties, DRAWINGML_NAMESPACE_URIS, "solidFill");
    const color = findChildByNamespaceUri(fill, DRAWINGML_NAMESPACE_URIS, "srgbClr");
    shapes.push({
      type: "rect",
      x: parseNumericAttribute(offset, null, "x") ?? 0,
      y: parseNumericAttribute(offset, null, "y") ?? 0,
      width,
      height,
      color: getAttribute(color, null, "val") ?? "E8EEF7"
    });
  }
  return shapes;
};
var PART_CACHES = new WeakMap;
var partCacheFor = (media) => {
  const existing = PART_CACHES.get(media);
  if (existing) {
    return existing;
  }
  const created = new Map;
  PART_CACHES.set(media, created);
  return created;
};
var parseDiagramPreview = (drawing, rels, media) => {
  if (!rels || !media) {
    return null;
  }
  const graphicData = firstDescendantByNamespace(drawing, DRAWINGML_NAMESPACE_URIS, "graphicData");
  if (!graphicData || !DIAGRAM_NAMESPACE_URIS.has(getAttribute(graphicData, null, "uri") ?? "")) {
    return null;
  }
  const { width, height } = extent(drawing);
  if (width <= 0 || height <= 0) {
    return null;
  }
  return {
    type: "image",
    preview: {
      kind: "diagram",
      extent: { width, height },
      shapes: cachedDiagramShapes(graphicData, rels, media, partCacheFor(media))
    },
    size: { width, height },
    wrap: { type: "inline" }
  };
};
export {
  MAX_PREVIEW_POINTS,
  MAX_PREVIEW_SHAPES,
  parseDiagramPreview
};
