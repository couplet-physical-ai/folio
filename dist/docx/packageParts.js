// src/docx/packageParts.ts
import { Result } from "better-result";
import { ZipError } from "@stll/docx-core/zip";
var CONTENT_TYPE_ELEMENT = /<(?:Default|Override)\b[^>]*?\/?>/giu;
var PART_NAME_ATTRIBUTE = /\bPartName\s*=\s*(?<quote>["'])(?<value>[^"']*)\k<quote>/u;
var RELATIONSHIP_ELEMENT = /<Relationship\b[^>]*?(?:\/>|>\s*<\/Relationship>)/giu;
var RELATIONSHIP_ID_ATTRIBUTE = /\bId\s*=\s*(?<quote>["'])(?<value>[^"']*)\k<quote>/u;
var TARGET_ATTRIBUTE = /\bTarget\s*=\s*(?<quote>["'])(?<value>[^"']*)\k<quote>/u;
var TARGET_MODE_ATTRIBUTE = /\bTargetMode\s*=\s*(?<quote>["'])(?<value>[^"']*)\k<quote>/u;
var CONTENT_TYPES_PATTERN = /^\[Content_Types\]\.xml$/iu;
var escapeRegExp = (value) => value.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&");
var owningPartPath = (relsPath) => {
  const slash = relsPath.lastIndexOf("/_rels/");
  if (slash === -1) {
    return;
  }
  const directory = relsPath.slice(0, slash);
  const fileName = relsPath.slice(slash + "/_rels/".length).replace(/\.rels$/iu, "");
  return fileName ? `${directory ? `${directory}/` : ""}${fileName}` : undefined;
};
var normalizePartPath = (path) => (path.startsWith("/") ? path.slice(1) : path).toLowerCase();
var decodePartName = (name) => {
  const decoded = Result.try({
    try: () => decodeURIComponent(name),
    catch: () => {
      return;
    }
  });
  return decoded.isOk() ? decoded.value : undefined;
};
var resolvePackageRelationshipTarget = (target, relsPath) => {
  const fragment = target.indexOf("#");
  if (fragment === 0) {
    const owner = owningPartPath(relsPath);
    return owner === undefined ? undefined : normalizePartPath(owner);
  }
  const reference = fragment > 0 ? target.slice(0, fragment) : target;
  if (!reference || reference.startsWith("//") || /[\\?:]/u.test(reference))
    return;
  const owner = owningPartPath(relsPath);
  const segments = reference.startsWith("/") || owner === undefined ? [] : owner.split("/").slice(0, -1);
  for (const encoded of reference.split("/")) {
    const segment = decodePartName(encoded);
    if (segment === undefined || /[/\\]/u.test(segment) || segment.includes(String.fromCharCode(0)))
      return;
    if (segment === "" || segment === ".")
      continue;
    if (segment === "..") {
      if (segments.pop() === undefined)
        return;
      continue;
    }
    segments.push(segment);
  }
  const path = normalizePartPath(segments.join("/"));
  return isUnsafePackagePath(path) ? undefined : path;
};
var isUnsafePackagePath = (path) => {
  if (!path || path.startsWith("/") || path.includes("\\")) {
    return true;
  }
  return path.split("/").some((segment) => segment === "..");
};
var removeUnsafeEntries = (zip) => {
  for (const path of zip.paths()) {
    if (isUnsafePackagePath(path)) {
      zip.delete(path);
    }
  }
};
var presentPartPaths = (zip) => {
  const present = new Set;
  for (const path of zip.paths()) {
    present.add(normalizePartPath(path));
    const decoded = decodePartName(path);
    if (decoded !== undefined)
      present.add(normalizePartPath(decoded));
  }
  return present;
};
var isPresent = (present, partPath) => present.has(normalizePartPath(partPath)) || present.has(normalizePartPath(decodePartName(partPath) ?? ""));
var relationshipTarget = (element, relsPath) => {
  if (TARGET_MODE_ATTRIBUTE.exec(element)?.groups?.["value"] === "External") {
    return null;
  }
  const target = TARGET_ATTRIBUTE.exec(element)?.groups?.["value"];
  if (target === undefined) {
    return null;
  }
  return resolvePackageRelationshipTarget(target, relsPath) ?? "";
};
var isOptionalOpaqueRelsPart = (lowerPath) => lowerPath.startsWith("customxml/") || lowerPath.startsWith("docprops/");
var readRelationshipParts = async (zip) => {
  const parts = [];
  for (const file of zip.entries()) {
    const { path } = file;
    const normalizedPath = normalizePartPath(path);
    if (!normalizedPath.endsWith(".rels")) {
      continue;
    }
    const read = await Result.tryPromise({
      try: async () => await file.text(),
      catch: (cause) => cause
    });
    if (Result.isError(read)) {
      if (isOptionalOpaqueRelsPart(normalizedPath) && read.error instanceof ZipError && read.error.reason === "corrupt-entry") {
        continue;
      }
      throw read.error;
    }
    parts.push({ path, xml: read.value });
  }
  return parts;
};
var writePart = ({
  zip,
  path,
  xml,
  compressionLevel
}) => {
  zip.set(path, xml, { level: compressionLevel });
};
var reconcilePackageReferences = async (zip, compressionLevel, source) => {
  const present = presentPartPaths(zip);
  const sourceParts = source ? presentPartPaths(source) : null;
  const danglingInSource = (partPath) => sourceParts !== null && partPath !== "" && !isPresent(sourceParts, partPath);
  const repair = {
    danglingRelationships: [],
    danglingOverrides: [],
    orphanedIdReferences: []
  };
  const removedIdsByOwningPart = new Map;
  for (const { path, xml } of await readRelationshipParts(zip)) {
    let dropped = false;
    const pruned = xml.replaceAll(RELATIONSHIP_ELEMENT, (element) => {
      const target = relationshipTarget(element, path);
      if (target === null || isPresent(present, target) || danglingInSource(target)) {
        return element;
      }
      repair.danglingRelationships.push(target || TARGET_ATTRIBUTE.exec(element)?.groups?.["value"] || "");
      dropped = true;
      const id = RELATIONSHIP_ID_ATTRIBUTE.exec(element)?.groups?.["value"];
      const owningPart = owningPartPath(path);
      if (id !== undefined && owningPart !== undefined) {
        const ids = removedIdsByOwningPart.get(owningPart) ?? new Set;
        ids.add(id);
        removedIdsByOwningPart.set(owningPart, ids);
      }
      return "";
    });
    if (dropped) {
      writePart({ zip, path, xml: pruned, compressionLevel });
    }
  }
  for (const [partPath, ids] of removedIdsByOwningPart) {
    const file = zip.entry(partPath);
    if (!file) {
      continue;
    }
    const idPattern = [...ids].map((id) => escapeRegExp(id)).join("|");
    const referencePattern = new RegExp(`\\s+r:[A-Za-z]+\\s*=\\s*(?<quote>["'])(?<id>${idPattern})\\k<quote>`, "gu");
    const xml = await file.text();
    const removedIds = new Set;
    const scrubbed = xml.replaceAll(referencePattern, (...args) => {
      const groups = args.at(-1);
      if (groups?.id !== undefined) {
        removedIds.add(groups.id);
      }
      return "";
    });
    if (removedIds.size > 0) {
      writePart({ zip, path: partPath, xml: scrubbed, compressionLevel });
      for (const id of removedIds) {
        repair.orphanedIdReferences.push(`${partPath}|${id}`);
      }
    }
  }
  const contentTypes = zip.entries().find(({ path }) => CONTENT_TYPES_PATTERN.test(path));
  if (!contentTypes) {
    return repair;
  }
  let droppedOverride = false;
  const prunedContentTypes = (await contentTypes.text()).replaceAll(CONTENT_TYPE_ELEMENT, (element) => {
    const partName = PART_NAME_ATTRIBUTE.exec(element)?.groups?.["value"];
    if (partName === undefined || isPresent(present, partName) || danglingInSource(partName)) {
      return element;
    }
    repair.danglingOverrides.push(normalizePartPath(decodePartName(partName) ?? partName));
    droppedOverride = true;
    return "";
  });
  if (droppedOverride) {
    writePart({
      zip,
      path: contentTypes.path,
      xml: prunedContentTypes,
      compressionLevel
    });
  }
  return repair;
};
var REFERENCE_ATTRIBUTE = /\br:[A-Za-z]+\s*=\s*(?<quote>["'])(?<id>[^"']*)\k<quote>/gu;
var checkPackageIntegrity = async (zip) => {
  const present = presentPartPaths(zip);
  const report = {
    unresolvedReferences: [],
    danglingRelationshipTargets: []
  };
  const idsByOwningPart = new Map;
  for (const { path, xml } of await readRelationshipParts(zip)) {
    const owningPart = owningPartPath(path);
    const ids = new Set;
    for (const element of xml.match(RELATIONSHIP_ELEMENT) ?? []) {
      const id = RELATIONSHIP_ID_ATTRIBUTE.exec(element)?.groups?.["value"];
      if (id !== undefined) {
        ids.add(id);
      }
      const target = relationshipTarget(element, path);
      if (target !== null && !present.has(target)) {
        report.danglingRelationshipTargets.push(`${path}|${target || TARGET_ATTRIBUTE.exec(element)?.groups?.["value"] || ""}`);
      }
    }
    if (owningPart !== undefined) {
      idsByOwningPart.set(owningPart, ids);
    }
  }
  for (const file of zip.entries()) {
    const { path } = file;
    if (!normalizePartPath(path).endsWith(".xml")) {
      continue;
    }
    const xml = await file.text();
    const ids = idsByOwningPart.get(path);
    for (const match of xml.matchAll(REFERENCE_ATTRIBUTE)) {
      const id = match.groups?.["id"];
      if (id !== undefined && !ids?.has(id)) {
        report.unresolvedReferences.push(`${path}|${id}`);
      }
    }
  }
  return report;
};
export {
  checkPackageIntegrity,
  isUnsafePackagePath,
  reconcilePackageReferences,
  removeUnsafeEntries,
  resolvePackageRelationshipTarget
};
