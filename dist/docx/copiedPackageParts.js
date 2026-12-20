// src/docx/copiedPackageParts.ts
import { panic, Result } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import { OP_STORIES } from "@stll/docx-core/ops";
import { registerContentTypeParts } from "./contentTypeRegistry.js";
import { isUnsafePackagePath } from "./packageParts.js";
import { parseRelationships, resolveRelativePath } from "./relsParser.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findAttributeByNamespaceUri,
  getLocalName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  parseXmlDocument
} from "./xmlParser.js";
import { appendToXmlRoot } from "./xmlRootInsertion.js";
var MAIN_DOCUMENT_PART = "word/document.xml";
var MAIN_RELATIONSHIPS_PART = "word/_rels/document.xml.rels";
var RELATIONSHIPS_CONTENT_TYPE = "application/vnd.openxmlformats-package.relationships+xml";
var PACKAGE_RELATIONSHIPS_NAMESPACE_URI = "http://schemas.openxmlformats.org/package/2006/relationships";
var relationshipsPartOf = (path) => {
  const slash = path.lastIndexOf("/");
  return `${path.slice(0, slash + 1)}_rels/${path.slice(slash + 1)}.rels`;
};
var relativeTarget = (partPath, absolute) => {
  const from = partPath.split("/").slice(0, -1);
  const to = absolute.split("/");
  let shared = 0;
  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared])
    shared += 1;
  const parentLevels = from.length - shared;
  return `${"../".repeat(parentLevels)}${to.slice(shared).join("/")}`;
};
var decodedTarget = (target) => Result.try(() => decodeURIComponent(target)).unwrapOr(target);
var relationshipTargetPath = (partPath, target) => resolveRelativePath(relationshipsPartOf(partPath), decodedTarget(target));
var sameRelationship = (left, right) => {
  const { relationship: one, part: onePart } = left;
  const { relationship: other, part: otherPart } = right;
  if (one === undefined || other === undefined || one.type !== other.type || one.targetMode !== other.targetMode)
    return false;
  if (one.targetMode === "External")
    return one.target === other.target;
  return onePart !== undefined && otherPart !== undefined && relationshipTargetPath(onePart, one.target).toLowerCase() === relationshipTargetPath(otherPart, other.target).toLowerCase();
};
var visitRelationshipAttributes = (element, visit) => {
  for (const name of Object.keys(element.attributes ?? {})) {
    const attribute = findAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, getLocalName(name));
    if (attribute !== null && attribute.name === name)
      visit(element, name, attribute.value);
  }
  for (const child of element.elements ?? [])
    visitRelationshipAttributes(child, visit);
};
var parsedMarkup = (xml) => Result.try(() => {
  const wrapper = parseXml(`<root>${xml}</root>`, OOXML_NAMESPACE_SCOPE).elements?.[0];
  if (wrapper === undefined)
    throw new TypeError("Kept markup is empty.");
  return wrapper;
});
var relationshipIdsInMarkup = (xml) => {
  const parsed = parsedMarkup(xml);
  if (parsed.isErr())
    return;
  const ids = [];
  visitRelationshipAttributes(parsed.value, (_element, _name, value) => ids.push(value));
  return ids;
};
var withRelationshipIds = (xml, ids) => {
  const parsed = parsedMarkup(xml);
  if (parsed.isErr())
    return;
  let renamed = false;
  visitRelationshipAttributes(parsed.value, (element, name, value) => {
    const next = ids.get(value);
    if (next === undefined || element.attributes === undefined)
      return;
    element.attributes[name] = next;
    renamed = true;
  });
  return renamed ? (parsed.value.elements ?? []).map(captureVerbatimXml).join("") : xml;
};
var KEPT_MARKUP_KEYS = new Set([
  "rawXml",
  "xml",
  "verbatimXml",
  "hlinkHoverXml"
]);
var collectKeptMarkup = (value, found) => {
  if (typeof value !== "object" || value === null)
    return;
  if (Array.isArray(value)) {
    for (const item of value)
      collectKeptMarkup(item, found);
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (KEPT_MARKUP_KEYS.has(key) && typeof item === "string" && item.startsWith("<"))
      found.push(item);
    else
      collectKeptMarkup(item, found);
  }
};
var keptMarkupIn = (value) => {
  const found = [];
  collectKeptMarkup(value, found);
  return found;
};
var publishCopiedPackageParts = async ({
  document,
  zip,
  compressionLevel
}) => {
  const written = [];
  const paths = new Set(zip.paths().map((path) => path.toLowerCase()));
  for (const part of document.package.copiedParts?.values() ?? []) {
    if (isUnsafePackagePath(part.path) || !part.path.startsWith("word/"))
      panic("A copied package part has an invalid package path.");
    if (paths.has(part.path.toLowerCase()))
      continue;
    zip.set(part.path, new Uint8Array(part.data), { level: compressionLevel });
    paths.add(part.path.toLowerCase());
    written.push({ partName: `/${part.path}`, contentType: part.contentType });
  }
  if (written.length > 0) {
    const registry = zip.entry("[Content_Types].xml") ?? panic("A package receiving copied parts has no content types.");
    const xml = await registry.text();
    zip.set(registry.path, registerContentTypeParts(xml, written), {
      level: compressionLevel
    });
  }
  await appendNamedRelationships({
    zip,
    relsPath: MAIN_RELATIONSHIPS_PART,
    relationships: document.package.relationships,
    content: document.package.document.content,
    compressionLevel
  });
  for (const { key, partPath, content } of storyParts(document)) {
    const relationships = document.package.annotationRelationships?.get(key);
    if (relationships === undefined || content.length === 0)
      continue;
    const relsPath = relationshipsPartOf(zip.paths().find((path) => path.toLowerCase() === partPath.toLowerCase()) ?? partPath);
    await appendNamedRelationships({
      zip,
      relsPath: zip.paths().find((path) => path.toLowerCase() === relsPath.toLowerCase()) ?? relsPath,
      relationships,
      content,
      compressionLevel
    });
  }
};
var storyParts = (document) => {
  const parts = [
    {
      key: "footnotes",
      partPath: "word/footnotes.xml",
      content: document.package.footnotes ?? []
    },
    {
      key: "endnotes",
      partPath: "word/endnotes.xml",
      content: document.package.endnotes ?? []
    },
    {
      key: "comments",
      partPath: "word/comments.xml",
      content: document.package.document.comments ?? []
    }
  ];
  for (const [kind, stories] of [
    ["header", document.package.headers],
    ["footer", document.package.footers]
  ])
    for (const [rId, story] of stories ?? []) {
      const partPath = storyPartPath(document, { kind, rId });
      if (partPath !== undefined)
        parts.push({
          key: headerFooterRelationshipsKey(kind, rId),
          partPath,
          content: story.content
        });
    }
  return parts;
};
var headerFooterRelationshipsKey = (kind, rId) => `${kind}:${rId}`;
var partRelationshipsOf = (document, key) => document.package.annotationRelationships?.get(key) ?? (isHeaderFooterRelationshipsKey(key) ? undefined : document.package.relationships);
var isHeaderFooterRelationshipsKey = (key) => key.startsWith("header:") || key.startsWith("footer:");
var storyRelationshipsKey = (story) => {
  if (story === OP_STORIES.MAIN)
    return;
  switch (story.kind) {
    case "footnote":
      return "footnotes";
    case "endnote":
      return "endnotes";
    case "header":
    case "footer":
      return headerFooterRelationshipsKey(story.kind, story.rId);
  }
};
var storyPartPath = (document, story) => {
  if (story === OP_STORIES.MAIN)
    return MAIN_DOCUMENT_PART;
  if (!("rId" in story))
    return `word/${story.kind}s.xml`;
  const relationship = document.package.relationships?.get(story.rId);
  return relationship === undefined || relationship.targetMode === "External" ? undefined : mainRelationshipTarget(relationship.target);
};
var appendNamedRelationships = async ({
  zip,
  relsPath,
  relationships,
  content,
  compressionLevel
}) => {
  if (relationships === undefined || relationships.size === 0)
    return;
  const entry = zip.entry(relsPath);
  if (entry === undefined && relsPath === MAIN_RELATIONSHIPS_PART)
    return;
  const xml = entry === undefined ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${PACKAGE_RELATIONSHIPS_NAMESPACE_URI}"></Relationships>` : await entry.text();
  const held = parseRelationships(xml);
  const missing = [...relationships.values()].filter(({ id }) => !held.has(id));
  if (missing.length === 0)
    return;
  const markup = keptMarkupIn(content);
  const named = new Set(markup.filter((kept) => missing.some(({ id }) => kept.includes(id))).flatMap((kept) => relationshipIdsInMarkup(kept) ?? []));
  const additions = missing.filter(({ id }) => named.has(id)).map(({ id, type, target, targetMode }) => `<Relationship xmlns="${PACKAGE_RELATIONSHIPS_NAMESPACE_URI}" Id="${escapeXmlAttribute(id)}" Type="${escapeXmlAttribute(type)}" Target="${escapeXmlAttribute(target)}"${targetMode === "External" ? ' TargetMode="External"' : ""}/>`);
  if (additions.length === 0)
    return;
  const rootName = parseXmlDocument(xml)?.name ?? panic("A relationships part has no root.");
  zip.set(relsPath, appendToXmlRoot(xml, { rootName, markup: additions.join("") }), { level: compressionLevel });
};
var mainRelationshipTarget = (target) => resolveRelativePath(MAIN_RELATIONSHIPS_PART, target);
export {
  KEPT_MARKUP_KEYS,
  MAIN_DOCUMENT_PART,
  MAIN_RELATIONSHIPS_PART,
  RELATIONSHIPS_CONTENT_TYPE,
  decodedTarget,
  headerFooterRelationshipsKey,
  isHeaderFooterRelationshipsKey,
  keptMarkupIn,
  mainRelationshipTarget,
  partRelationshipsOf,
  publishCopiedPackageParts,
  relationshipIdsInMarkup,
  relationshipTargetPath,
  relationshipsPartOf,
  relativeTarget,
  sameRelationship,
  storyPartPath,
  storyRelationshipsKey,
  withRelationshipIds
};
