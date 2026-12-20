// src/docx/removeHeaderFooterParts.ts
import { panic } from "better-result";
import { OOXML_NS } from "@stll/docx-core/xml/namespaces";
import { isUnsafePackagePath } from "./packageParts.js";
import { parseRelationships, resolveRelativePath } from "./relsParser.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  cloneElement,
  getAttribute,
  getLocalName,
  getNamespaceUri,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseXmlDocument
} from "./xmlParser.js";
var DOCUMENT_RELS_PATH = "word/_rels/document.xml.rels";
var officeRelationshipHasType = (type, kind) => [...OFFICE_RELATIONSHIP_NAMESPACE_URIS].some((namespace) => type === `${namespace}/${kind}`);
var withoutChildren = (xml, remove) => {
  const root = parseXmlDocument(xml);
  if (!root)
    return panic("Cannot update malformed package metadata");
  return captureVerbatimXml(cloneElement(root, {
    elements: (root.elements ?? []).filter((child) => !remove(child))
  }));
};
var removeResolvedHeaderFooterParts = async ({
  document,
  zip,
  removedReferences,
  compressionLevel
}) => {
  if (removedReferences.length === 0)
    return;
  const relsFile = zip.entry(DOCUMENT_RELS_PATH);
  if (!relsFile)
    return panic("A resolved header/footer part has no document relationships");
  const relsXml = await relsFile.text();
  const relationships = parseRelationships(relsXml);
  const removedIds = new Set;
  const candidates = new Set;
  for (const { part, relationshipId } of removedReferences) {
    const parts = part === "header" ? document.package.headers : document.package.footers;
    if (parts?.has(relationshipId))
      continue;
    const relationship = relationships.get(relationshipId);
    if (!relationship)
      continue;
    if (!officeRelationshipHasType(relationship.type, part) || relationship.targetMode === "External") {
      return panic("Resolved header/footer relationship has an unexpected part type");
    }
    const path = resolveRelativePath(DOCUMENT_RELS_PATH, relationship.target);
    if (isUnsafePackagePath(path))
      return panic("Resolved header/footer has an unsafe package path");
    removedIds.add(relationshipId);
    candidates.add(path);
  }
  if (removedIds.size === 0)
    return;
  for (const relationship of relationships.values()) {
    if (removedIds.has(relationship.id) || relationship.targetMode === "External")
      continue;
    candidates.delete(resolveRelativePath(DOCUMENT_RELS_PATH, relationship.target));
  }
  for (const file of zip.entries()) {
    if (!file.path.endsWith(".rels") || file.path === DOCUMENT_RELS_PATH)
      continue;
    const otherRelationships = parseRelationships(await file.text());
    for (const relationship of otherRelationships.values()) {
      if (relationship.targetMode !== "External") {
        candidates.delete(resolveRelativePath(file.path, relationship.target));
      }
    }
  }
  const retiredMedia = new Set;
  for (const path of candidates) {
    const slash = path.lastIndexOf("/");
    const relsPath = `${path.slice(0, slash + 1)}_rels/${path.slice(slash + 1)}.rels`;
    const partRels = zip.entry(relsPath);
    if (!partRels)
      continue;
    for (const relationship of parseRelationships(await partRels.text()).values()) {
      if (!officeRelationshipHasType(relationship.type, "image") || relationship.targetMode === "External")
        continue;
      const mediaPath = resolveRelativePath(relsPath, relationship.target);
      if (!isUnsafePackagePath(mediaPath) && mediaPath.startsWith("word/media/"))
        retiredMedia.add(mediaPath);
    }
  }
  const compressionOptions = { level: compressionLevel };
  zip.set(DOCUMENT_RELS_PATH, withoutChildren(relsXml, (child) => getNamespaceUri(child) === OOXML_NS.pr && getLocalName(child.name) === "Relationship" && removedIds.has(getAttribute(child, null, "Id") ?? "")), compressionOptions);
  if (document.package.relationships) {
    document.package.relationships = new Map(document.package.relationships);
    for (const id of removedIds)
      document.package.relationships.delete(id);
  }
  for (const path of candidates) {
    zip.delete(path);
    const slash = path.lastIndexOf("/");
    zip.delete(`${path.slice(0, slash + 1)}_rels/${path.slice(slash + 1)}.rels`);
  }
  for (const file of zip.entries()) {
    if (!file.path.endsWith(".rels"))
      continue;
    for (const relationship of parseRelationships(await file.text()).values()) {
      if (relationship.targetMode !== "External")
        retiredMedia.delete(resolveRelativePath(file.path, relationship.target));
    }
  }
  for (const path of retiredMedia) {
    zip.delete(path);
    candidates.add(path);
  }
  const contentTypes = zip.entry("[Content_Types].xml");
  if (!contentTypes)
    return panic("The package has no content types");
  const contentTypesXml = await contentTypes.text();
  zip.set("[Content_Types].xml", withoutChildren(contentTypesXml, (child) => getNamespaceUri(child) === OOXML_NS.ct && getLocalName(child.name) === "Override" && candidates.has((getAttribute(child, null, "PartName") ?? "").replace(/^\//u, ""))), compressionOptions);
};
export {
  removeResolvedHeaderFooterParts
};
