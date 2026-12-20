// src/docx/server/templatePlan/package.ts
import { Result } from "better-result";
import { createHash } from "node:crypto";
import { resolvePackageRelationshipTarget } from "../../packageParts.js";
import {
  parseRelationships,
  RELATIONSHIP_TYPES,
  resolveRelativePath
} from "../../relsParser.js";
import { loadDocxArchive } from "../boundedArchive.js";
import { TemplatePlanError } from "./types.js";
var sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");
var relationshipsPathFor = (partPath) => {
  const slash = partPath.lastIndexOf("/");
  const directory = slash === -1 ? "" : `${partPath.slice(0, slash)}/`;
  return `${directory}_rels/${partPath.slice(slash + 1)}.rels`;
};
var PACKAGE_RELATIONSHIPS_PATH = "_rels/.rels";
var DEFAULT_DOCUMENT_PATH = "word/document.xml";
var loadPackage = async (bytes) => {
  const opened = await Result.tryPromise({
    try: async () => {
      const archive = await loadDocxArchive(bytes);
      const paths = new Set(archive.entries);
      const packageRelationships = parseRelationships(await archive.readEntryString(PACKAGE_RELATIONSHIPS_PATH) ?? "");
      const officeDocument = [...packageRelationships.values()].find(({ type }) => type === RELATIONSHIP_TYPES.officeDocument);
      const documentPath = officeDocument === undefined ? DEFAULT_DOCUMENT_PATH : resolveRelativePath(PACKAGE_RELATIONSHIPS_PATH, officeDocument.target);
      const documentXml = await archive.readEntryString(documentPath);
      const documentRelationshipsPath = relationshipsPathFor(documentPath);
      const documentRelationships = parseRelationships(await archive.readEntryString(documentRelationshipsPath) ?? "");
      return {
        archive,
        paths,
        packageRelationships,
        documentPath,
        documentXml,
        documentRelationshipsPath,
        documentRelationships
      };
    },
    catch: (cause) => new TemplatePlanError({
      message: "The DOCX package could not be read.",
      code: "archive-unreadable",
      cause
    })
  });
  if (Result.isError(opened)) {
    return opened;
  }
  const {
    archive,
    paths,
    packageRelationships,
    documentPath,
    documentXml,
    documentRelationshipsPath,
    documentRelationships
  } = opened.value;
  if (documentXml === null) {
    return Result.err(new TemplatePlanError({
      message: "The DOCX package has no main document part.",
      code: "part-missing",
      part: documentPath
    }));
  }
  const resolveDocumentTarget = (target) => resolveRelativePath(documentRelationshipsPath, target);
  const declaredPath = (kind) => {
    const relationship = [...documentRelationships.values()].find(({ type, targetMode }) => type === RELATIONSHIP_TYPES[kind] && targetMode !== "External");
    return relationship === undefined ? null : resolveDocumentTarget(relationship.target);
  };
  return Result.ok({
    bytes,
    sha256: sha256Hex(bytes),
    paths,
    readText: async (path) => await archive.readEntryString(path),
    readBytes: async (path) => await archive.readEntryUint8(path),
    documentPath,
    documentXml,
    documentRelationshipsPath,
    documentRelationships,
    partPath: (kind) => {
      const path = declaredPath(kind);
      return path !== null && paths.has(path) ? path : null;
    },
    missingPartPath: (kind) => {
      const path = declaredPath(kind);
      return path === null || paths.has(path) ? null : path;
    },
    propertiesPath: (kind) => {
      const relationship = [...packageRelationships.values()].find(({ type, targetMode }) => type === RELATIONSHIP_TYPES[kind] && targetMode !== "External");
      if (relationship === undefined) {
        return null;
      }
      const path = resolvePackageRelationshipTarget(relationship.target, PACKAGE_RELATIONSHIPS_PATH);
      return [...paths].find((entry) => entry.toLowerCase() === path) ?? null;
    },
    resolveDocumentTarget
  });
};
var readPartText = async (pkg, path) => {
  if (path === null) {
    return Result.ok(null);
  }
  return await Result.tryPromise({
    try: async () => await pkg.readText(path),
    catch: (cause) => new TemplatePlanError({
      message: `The part ${path} could not be read.`,
      code: "xml-unreadable",
      part: path,
      cause
    })
  });
};
var guarded = async (run) => Result.flatten(await Result.tryPromise({
  try: run,
  catch: (cause) => cause instanceof TemplatePlanError ? cause : new TemplatePlanError({
    message: "The package could not be processed.",
    code: "xml-unreadable",
    cause
  })
}));
export {
  guarded,
  loadPackage,
  readPartText,
  relationshipsPathFor,
  sha256Hex
};
