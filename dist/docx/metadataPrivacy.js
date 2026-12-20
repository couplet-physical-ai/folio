// src/docx/metadataPrivacy.ts
import { Result, TaggedError } from "better-result";
import {
  DOCX_MAX_INPUT_BYTES,
  readDocxZip,
  ZipError
} from "@stll/docx-core/zip";
import { resolvePackageRelationshipTarget } from "./packageParts.js";
import { parseRelationships, RELATIONSHIP_TYPES } from "./relsParser.js";
import { elementToXml, getLocalName, parseXmlDocument } from "./xmlParser.js";
var FOLIO_DOCUMENT_METADATA_PROPERTIES = Object.freeze([
  "title",
  "subject",
  "creator",
  "keywords",
  "description",
  "lastModifiedBy",
  "revision",
  "created",
  "modified"
]);
var isFolioDocumentMetadataProperty = (value) => FOLIO_DOCUMENT_METADATA_PROPERTIES.some((property) => property === value);
var FOLIO_DOCUMENT_PRIVACY_TRANSFORMS = Object.freeze([
  "remove-attribution",
  "remove-timestamps",
  "remove-descriptive-metadata"
]);
var isFolioDocumentPrivacyTransform = (value) => FOLIO_DOCUMENT_PRIVACY_TRANSFORMS.some((transform) => transform === value);
var InvalidFolioDocumentPrivacyOptionsErrorBase = TaggedError("InvalidFolioDocumentPrivacyOptionsError");

class InvalidFolioDocumentPrivacyOptionsError extends InvalidFolioDocumentPrivacyOptionsErrorBase {
}
var FolioDocumentPrivacyArchiveErrorBase = TaggedError("FolioDocumentPrivacyArchiveError");

class FolioDocumentPrivacyArchiveError extends FolioDocumentPrivacyArchiveErrorBase {
}
var PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM = {
  "remove-attribution": ["creator", "lastModifiedBy"],
  "remove-timestamps": ["created", "modified"],
  "remove-descriptive-metadata": [
    "title",
    "subject",
    "keywords",
    "description"
  ]
};
var resolveFolioDocumentPrivacyTransforms = (transforms) => {
  if (!Array.isArray(transforms) || transforms.some((transform) => !isFolioDocumentPrivacyTransform(transform))) {
    throw new InvalidFolioDocumentPrivacyOptionsError({
      message: "Document privacy received an unrecognized transform",
      receivedValue: transforms
    });
  }
  const requested = new Set(transforms);
  return FOLIO_DOCUMENT_PRIVACY_TRANSFORMS.filter((transform) => requested.has(transform));
};
var XML_DECLARATION_PATTERN = /^\s*<\?xml[^?]*\?>/u;
var MAX_CORE_PROPERTIES_BYTES = 1024 * 1024;
var CORE_PROPERTIES_PATH_LOWER = "docprops/core.xml";
var findZipEntryCaseInsensitive = (zip, lowerPath) => zip.entry(lowerPath) ?? zip.entries().find(({ path }) => path.toLowerCase() === lowerPath) ?? null;
var loadPrivacyArchive = async (buffer) => {
  if (buffer.byteLength > DOCX_MAX_INPUT_BYTES) {
    throw new FolioDocumentPrivacyArchiveError({
      message: "Document privacy input exceeded the compressed-size limit",
      reason: "input-too-large"
    });
  }
  const read = await Result.tryPromise({
    try: async () => await readDocxZip(buffer),
    catch: (cause) => cause
  });
  if (Result.isError(read)) {
    const cause = read.error;
    if (cause instanceof ZipError && cause.reason === "too-many-entries") {
      throw new FolioDocumentPrivacyArchiveError({
        message: "Document privacy input exceeded the package-entry limit",
        reason: "too-many-entries"
      });
    }
    throw new FolioDocumentPrivacyArchiveError({
      message: "Document privacy input is not a readable package",
      reason: "load-failed",
      cause
    });
  }
  return read.value;
};
var PACKAGE_RELATIONSHIPS_PATH = "_rels/.rels";
var findCorePropertiesEntries = async (zip) => {
  const paths = new Set([CORE_PROPERTIES_PATH_LOWER]);
  const packageRelationships = findZipEntryCaseInsensitive(zip, PACKAGE_RELATIONSHIPS_PATH);
  if (packageRelationships) {
    const relationships = parseRelationships(await readBoundedPart(packageRelationships));
    for (const { type, target, targetMode } of relationships.values()) {
      if (type !== RELATIONSHIP_TYPES.coreProperties || targetMode === "External")
        continue;
      const path = resolvePackageRelationshipTarget(target, PACKAGE_RELATIONSHIPS_PATH);
      if (path !== undefined)
        paths.add(path);
    }
  }
  const entries = new Map;
  for (const path of paths) {
    const entry = findZipEntryCaseInsensitive(zip, path);
    if (entry)
      entries.set(entry.path, entry);
  }
  return [...entries.values()];
};
var rewriteCorePropertiesPrivacy = (xml, transforms) => {
  const root = parseXmlDocument(xml);
  if (!root?.elements) {
    return { xml, removedMetadataProperties: [] };
  }
  const propertiesToRemove = new Set;
  for (const transform of transforms) {
    for (const property of PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM[transform]) {
      propertiesToRemove.add(property);
    }
  }
  const removedPropertySet = new Set;
  root.elements = root.elements.filter((element) => {
    if (element.type !== "element") {
      return true;
    }
    const property = getLocalName(element.name ?? "");
    if (!isFolioDocumentMetadataProperty(property)) {
      return true;
    }
    if (!propertiesToRemove.has(property)) {
      return true;
    }
    removedPropertySet.add(property);
    return false;
  });
  const declaration = xml.match(XML_DECLARATION_PATTERN)?.at(0) ?? "";
  return {
    xml: `${declaration}${elementToXml(root)}`,
    removedMetadataProperties: FOLIO_DOCUMENT_METADATA_PROPERTIES.filter((property) => removedPropertySet.has(property))
  };
};
var readBoundedPart = async (entry) => {
  if (entry.size > MAX_CORE_PROPERTIES_BYTES) {
    throw new FolioDocumentPrivacyArchiveError({
      message: "Document privacy core properties exceeded the part-size limit",
      reason: "core-properties-too-large"
    });
  }
  const read = await Result.tryPromise({
    try: async () => await entry.text(),
    catch: (cause) => cause
  });
  if (Result.isError(read)) {
    const cause = read.error;
    throw new FolioDocumentPrivacyArchiveError(cause instanceof ZipError && cause.reason === "declared-size-exceeded" ? {
      message: "Document privacy core properties exceeded the part-size limit",
      reason: "core-properties-too-large"
    } : {
      message: "Document privacy input is not a readable package",
      reason: "load-failed",
      cause
    });
  }
  return read.value;
};
var rewriteDocxMetadataPrivacy = async (buffer, { transforms }) => {
  const appliedTransforms = resolveFolioDocumentPrivacyTransforms(transforms);
  const zip = await loadPrivacyArchive(buffer);
  const removedPropertySet = new Set;
  for (const coreProperties of await findCorePropertiesEntries(zip)) {
    const rewritten = rewriteCorePropertiesPrivacy(await readBoundedPart(coreProperties), appliedTransforms);
    if (rewritten.removedMetadataProperties.length === 0)
      continue;
    for (const property of rewritten.removedMetadataProperties)
      removedPropertySet.add(property);
    zip.set(coreProperties.path, rewritten.xml);
  }
  if (removedPropertySet.size === 0) {
    return {
      buffer,
      privacyReport: { appliedTransforms, removedMetadataProperties: [] }
    };
  }
  return {
    buffer: (await zip.generate()).buffer,
    privacyReport: {
      appliedTransforms,
      removedMetadataProperties: FOLIO_DOCUMENT_METADATA_PROPERTIES.filter((property) => removedPropertySet.has(property))
    }
  };
};
export {
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  FolioDocumentPrivacyArchiveError,
  InvalidFolioDocumentPrivacyOptionsError,
  PRIVATE_METADATA_PROPERTIES_BY_TRANSFORM,
  isFolioDocumentPrivacyTransform,
  resolveFolioDocumentPrivacyTransforms,
  rewriteDocxMetadataPrivacy
};
