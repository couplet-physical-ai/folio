// src/docx/server/templatePlan/resources.ts
import { Result } from "better-result";
import { resolveNamespaceUri } from "@stll/docx-core/xml/namespaces";
import { parseRelationships, resolveRelativePath } from "../../relsParser.js";
import {
  getLocalName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS
} from "../../xmlParser.js";
import { invisibleEffectsOf } from "./effects.js";
import { EMBEDDED_RELATIONSHIP_TYPES, isPicturePart } from "./embeddedParts.js";
import { readPartText, relationshipsPathFor, sha256Hex } from "./package.js";
import { TemplatePlanError } from "./types.js";
var STORY_ORIGINS = [
  "document",
  "footnotes",
  "endnotes"
];
var percentDecoded = (path) => {
  const decoded = Result.try({
    try: () => decodeURIComponent(path),
    catch: () => null
  });
  return Result.isError(decoded) ? path : decoded.value;
};
var readStoryResources = async (analyzed) => {
  const { pkg } = analyzed;
  const partPath = {
    document: pkg.documentPath,
    footnotes: analyzed.footnotes.path,
    endnotes: analyzed.endnotes.path
  };
  const relationships = {
    document: pkg.documentRelationships,
    footnotes: new Map,
    endnotes: new Map
  };
  for (const origin of ["footnotes", "endnotes"]) {
    const path = partPath[origin];
    const relationshipsPath = path === null ? null : relationshipsPathFor(path);
    if (relationshipsPath === null || !pkg.paths.has(relationshipsPath)) {
      continue;
    }
    const xml = await readPartText(pkg, relationshipsPath);
    if (Result.isError(xml)) {
      return xml;
    }
    relationships[origin] = parseRelationships(xml.value ?? "");
  }
  const byLowerCase = new Map([...pkg.paths].map((path) => [path.toLowerCase(), path]));
  const resolveTarget = (origin, target) => {
    const exact = resolveRelativePath(relationshipsPathFor(partPath[origin] ?? pkg.documentPath), target);
    if (pkg.paths.has(exact)) {
      return exact;
    }
    const decoded = percentDecoded(exact);
    return byLowerCase.get(decoded.toLowerCase()) ?? byLowerCase.get(exact.toLowerCase()) ?? exact;
  };
  const media = new Map;
  const mediaDigests = new Map;
  const mediaTypes = new Map;
  for (const origin of STORY_ORIGINS) {
    for (const relationship of relationships[origin].values()) {
      if (!EMBEDDED_RELATIONSHIP_TYPES.has(relationship.type) || relationship.targetMode === "External") {
        continue;
      }
      const path = resolveTarget(origin, relationship.target);
      if (media.has(path) || !pkg.paths.has(path)) {
        continue;
      }
      const bytes = await Result.tryPromise({
        try: async () => await pkg.readBytes(path),
        catch: (cause) => new TemplatePlanError({
          code: "archive-unreadable",
          message: `The part ${path} could not be read.`,
          part: path,
          cause
        })
      });
      if (Result.isError(bytes)) {
        return bytes;
      }
      if (bytes.value !== null) {
        media.set(path, bytes.value);
        mediaDigests.set(path, sha256Hex(bytes.value));
        mediaTypes.set(path, relationship.type);
      }
    }
  }
  return Result.ok({
    relationships,
    resolveTarget,
    mediaDigests,
    media,
    mediaTypes
  });
};
var isRelationshipAttribute = (element, name) => {
  const colon = name.indexOf(":");
  return colon !== -1 && !name.startsWith("xmlns:") && OFFICE_RELATIONSHIP_NAMESPACE_URIS.has(resolveNamespaceUri(element.namespaceScope, name.slice(0, colon)) ?? "");
};
var relationshipIdsOf = (element) => {
  const ids = [];
  const visit = (node) => {
    if (node.type !== "element") {
      return;
    }
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      if (value !== undefined && isRelationshipAttribute(node, name)) {
        ids.push(String(value));
      }
    }
    for (const child of node.elements ?? []) {
      visit(child);
    }
  };
  visit(element);
  return ids;
};
var DRAWING_PROPERTIES = "docPr";
var OBJECT_MARKUP_SKIPPED = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "pStyle",
  "rStyle",
  "tblStyle"
]);
var objectFingerprint = (element) => {
  const parts = [];
  const skipped = new Set;
  const visit = (node) => {
    if (skipped.has(node)) {
      return;
    }
    if (node.type === "text") {
      parts.push(JSON.stringify(["text", String(node.text ?? "")]));
      return;
    }
    if (node.type !== "element") {
      return;
    }
    const local = getLocalName(node.name);
    if (OBJECT_MARKUP_SKIPPED.has(local)) {
      return;
    }
    if (local === "rPr") {
      for (const effect of invisibleEffectsOf(node)) {
        skipped.add(effect);
      }
    }
    const attributes = Object.entries(node.attributes ?? {}).filter(([name, value]) => value !== undefined && name !== "xmlns" && !name.startsWith("xmlns:") && !isRelationshipAttribute(node, name) && !(local === DRAWING_PROPERTIES && name === "id")).map(([name, value]) => [
      getLocalName(name),
      String(value)
    ]).toSorted(([leftName, leftValue], [rightName, rightValue]) => leftName.localeCompare(rightName) || leftValue.localeCompare(rightValue));
    parts.push(JSON.stringify(["open", node.namespaceUri ?? "", local, attributes]));
    for (const child of node.elements ?? []) {
      visit(child);
    }
    parts.push(JSON.stringify(["close"]));
  };
  visit(element);
  return sha256Hex(parts.join("\x00"));
};
var objectTargets = (element, origin, resources) => relationshipIdsOf(element).map((id) => {
  const relationship = resources.relationships[origin].get(id);
  if (relationship === undefined) {
    return "missing";
  }
  if (relationship.targetMode === "External") {
    return `external:${relationship.type}:${relationship.target}`;
  }
  const digest = resources.mediaDigests.get(resources.resolveTarget(origin, relationship.target));
  if (digest === undefined) {
    return `part:${relationship.type}`;
  }
  return isPicturePart(relationship.type) ? `picture:${digest}` : `embedded:${digest}`;
});
export {
  STORY_ORIGINS,
  objectFingerprint,
  objectTargets,
  readStoryResources,
  relationshipIdsOf
};
