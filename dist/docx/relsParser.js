// src/docx/relsParser.ts
import { COMMENT_PART_RELATIONSHIPS } from "@stll/docx-core/model";
import {
  getAttribute,
  getChildElements,
  parseXmlDocument
} from "./xmlParser.js";
var RELATIONSHIP_TYPES = {
  image: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
  hyperlink: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
  header: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header",
  footer: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer",
  footnotes: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes",
  endnotes: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes",
  styles: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles",
  numbering: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering",
  fontTable: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable",
  theme: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme",
  settings: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings",
  webSettings: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/webSettings",
  oleObject: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject",
  chart: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart",
  diagramData: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/diagramData",
  officeDocument: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
  coreProperties: "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties",
  extendedProperties: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties",
  customProperties: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties",
  customXml: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml",
  comments: COMMENT_PART_RELATIONSHIPS.comments.type,
  commentsExtended: COMMENT_PART_RELATIONSHIPS.commentsExtended.type
};
var STRICT_OFFICE_RELATIONSHIP_PREFIX = "http://purl.oclc.org/ooxml/officeDocument/relationships/";
var TRANSITIONAL_OFFICE_RELATIONSHIP_PREFIX = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
var KNOWN_RELATIONSHIP_TYPES = new Set(Object.values(RELATIONSHIP_TYPES));
var normalizeRelationshipType = (type) => {
  if (!type.startsWith(STRICT_OFFICE_RELATIONSHIP_PREFIX)) {
    return type;
  }
  const normalized = TRANSITIONAL_OFFICE_RELATIONSHIP_PREFIX + type.slice(STRICT_OFFICE_RELATIONSHIP_PREFIX.length);
  return KNOWN_RELATIONSHIP_TYPES.has(normalized) ? normalized : type;
};
function parseRelationships(relsXml) {
  const root = relsXml && relsXml.trim() ? parseXmlDocument(relsXml) : null;
  return root ? relationshipsFromRoot(root) : new Map;
}
function relationshipsFromRoot(root) {
  const map = new Map;
  const children = getChildElements(root);
  for (const child of children) {
    const name = child.name || "";
    if (!name.endsWith("Relationship") && !name.includes(":Relationship")) {
      continue;
    }
    const id = getAttribute(child, null, "Id");
    const type = getAttribute(child, null, "Type");
    const target = getAttribute(child, null, "Target");
    const targetMode = getAttribute(child, null, "TargetMode");
    if (!id || !type || !target) {
      continue;
    }
    const relationship = {
      id,
      type: normalizeRelationshipType(type),
      target
    };
    if (targetMode === "External") {
      relationship.targetMode = "External";
    } else if (targetMode === "Internal") {
      relationship.targetMode = "Internal";
    }
    if (!map.has(id))
      map.set(id, relationship);
  }
  return map;
}
function getRelationshipTypeName(typeUri) {
  for (const [name, uri] of Object.entries(RELATIONSHIP_TYPES)) {
    if (uri === typeUri) {
      return name;
    }
  }
  const lastSlash = typeUri.lastIndexOf("/");
  if (lastSlash !== -1) {
    return typeUri.slice(lastSlash + 1);
  }
  return "unknown";
}
function isExternalHyperlink(rel) {
  return rel.type === RELATIONSHIP_TYPES.hyperlink && rel.targetMode === "External";
}
function isImageRelationship(rel) {
  return rel.type === RELATIONSHIP_TYPES.image;
}
function isHeaderRelationship(rel) {
  return rel.type === RELATIONSHIP_TYPES.header;
}
function isFooterRelationship(rel) {
  return rel.type === RELATIONSHIP_TYPES.footer;
}
function filterByType(map, type) {
  const results = [];
  for (const rel of map.values()) {
    if (rel.type === type) {
      results.push(rel);
    }
  }
  return results;
}
function getImages(map) {
  return filterByType(map, RELATIONSHIP_TYPES.image);
}
function getHyperlinks(map) {
  return filterByType(map, RELATIONSHIP_TYPES.hyperlink);
}
function getHeaders(map) {
  return filterByType(map, RELATIONSHIP_TYPES.header);
}
function getFooters(map) {
  return filterByType(map, RELATIONSHIP_TYPES.footer);
}
function resolveRelationshipId(map, rId) {
  if (rId === undefined || rId.length === 0) {
    return { status: "absent" };
  }
  const relationship = map?.get(rId);
  return relationship === undefined ? { status: "dangling", id: rId } : { status: "resolved", relationship };
}
function resolveRelationshipIdOfType(map, rId, type) {
  const resolved = resolveRelationshipId(map, rId);
  if (resolved.status !== "resolved" || resolved.relationship.type === type) {
    return resolved;
  }
  return { status: "dangling", id: resolved.relationship.id };
}
function resolveRelativePath(basePath, target) {
  if (target.startsWith("/")) {
    return target.slice(1);
  }
  const lastSlash = basePath.lastIndexOf("/");
  let directory = lastSlash !== -1 ? basePath.slice(0, lastSlash) : "";
  if (directory.endsWith("/_rels")) {
    directory = directory.slice(0, -6);
  } else if (directory === "_rels") {
    directory = "";
  }
  const parts = target.split("/");
  const dirParts = directory ? directory.split("/") : [];
  for (const part of parts) {
    if (part === "..") {
      dirParts.pop();
    } else if (part !== ".") {
      dirParts.push(part);
    }
  }
  return dirParts.join("/");
}
function parseDocumentRelationships(relsXml) {
  return parseRelationships(relsXml);
}
function parsePackageRelationships(relsXml) {
  return parseRelationships(relsXml);
}
function formatRelationships(map) {
  const lines = ["Relationships:"];
  for (const [id, rel] of map.entries()) {
    const typeName = getRelationshipTypeName(rel.type);
    lines.push(`  ${id}: ${typeName} -> ${rel.target}${rel.targetMode === "External" ? " (External)" : ""}`);
  }
  return lines.join(`
`);
}
export {
  RELATIONSHIP_TYPES,
  filterByType,
  formatRelationships,
  getFooters,
  getHeaders,
  getHyperlinks,
  getImages,
  getRelationshipTypeName,
  isExternalHyperlink,
  isFooterRelationship,
  isHeaderRelationship,
  isImageRelationship,
  parseDocumentRelationships,
  parsePackageRelationships,
  parseRelationships,
  relationshipsFromRoot,
  resolveRelationshipId,
  resolveRelationshipIdOfType,
  resolveRelativePath
};
