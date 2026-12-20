// src/docx/server/inspectDocxPackage.ts
import { Result, TaggedError } from "better-result";
import { createHash } from "node:crypto";
import { decodeText } from "../../utils/textEncoding.js";
import {
  getAttributeAnyPrefix,
  getLocalName,
  parseXmlDocument
} from "../xmlParser.js";
import { DocxArchiveError, loadDocxArchive } from "./boundedArchive.js";
var FOLIO_DOCX_PACKAGE_INSPECTION_VERSION = 1;
var FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS = Object.freeze({
  maxXmlParts: 16,
  maxXmlPartBytes: 8 * 1024 * 1024,
  maxXmlTotalBytes: 16 * 1024 * 1024
});
var FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES = Object.freeze([
  "invalid-limits",
  "too-many-xml-parts",
  "duplicate-xml-part",
  "part-not-found",
  "part-not-xml",
  "xml-part-too-large",
  "xml-total-too-large",
  "xml-decode-failed"
]);
var FolioDocxPackageInspectionErrorBase = TaggedError("FolioDocxPackageInspectionError");

class FolioDocxPackageInspectionError extends FolioDocxPackageInspectionErrorBase {
}
var CONTENT_TYPES_PATH = "[Content_Types].xml";
var CONTENT_TYPES_READ_LIMIT = 4 * 1024 * 1024;
var XML_PATH_PATTERN = /(?:\.xml|\.rels)$/iu;
var XML_CONTENT_TYPES = new Set(["application/xml", "text/xml"]);
var comparePackagePaths = (left, right) => {
  if (left < right) {
    return -1;
  }
  return left === right ? 0 : 1;
};
var decodeXml = (bytes, part) => {
  let encoding = "utf-8";
  if (bytes.length >= 2 && (bytes[0] === 255 && bytes[1] === 254 || bytes[0] === 60 && bytes[1] === 0)) {
    encoding = "utf-16le";
  } else if (bytes.length >= 2 && (bytes[0] === 254 && bytes[1] === 255 || bytes[0] === 0 && bytes[1] === 60)) {
    encoding = "utf-16be";
  }
  const decoded = Result.try({
    try: () => decodeText(bytes, { encoding, fatal: true }),
    catch: (cause) => new FolioDocxPackageInspectionError({
      message: `Failed to decode XML package part "${part}"`,
      code: "xml-decode-failed",
      part,
      cause
    })
  });
  if (decoded.isOk()) {
    return decoded.value;
  }
  throw decoded.error;
};
var parseContentTypes = (xml) => {
  const declarations = {
    defaults: new Map,
    overrides: new Map
  };
  if (xml === null) {
    return declarations;
  }
  const root = parseXmlDocument(xml);
  if (root === null || getLocalName(root.name ?? "") !== "Types") {
    return declarations;
  }
  for (const element of root.elements ?? []) {
    if (element.type !== "element") {
      continue;
    }
    const localName = getLocalName(element.name ?? "");
    if (localName === "Default") {
      const extension = getAttributeAnyPrefix(element, "Extension")?.toLowerCase();
      const contentType = getAttributeAnyPrefix(element, "ContentType");
      if (extension !== undefined && contentType !== null) {
        declarations.defaults.set(extension, contentType);
      }
      continue;
    }
    if (localName !== "Override") {
      continue;
    }
    const partName = getAttributeAnyPrefix(element, "PartName")?.replace(/^\//u, "");
    const contentType = getAttributeAnyPrefix(element, "ContentType");
    if (partName !== undefined && contentType !== null) {
      declarations.overrides.set(partName, contentType);
    }
  }
  return declarations;
};
var extensionFor = (path) => {
  const filename = path.slice(path.lastIndexOf("/") + 1);
  const separator = filename.lastIndexOf(".");
  return separator === -1 ? null : filename.slice(separator + 1).toLowerCase();
};
var contentTypeFor = (path, declarations) => {
  const override = declarations.overrides.get(path);
  if (override !== undefined) {
    return override;
  }
  const extension = extensionFor(path);
  return extension === null ? null : declarations.defaults.get(extension) ?? null;
};
var isXmlPart = (path, contentType) => {
  if (contentType !== null) {
    return XML_CONTENT_TYPES.has(contentType) || contentType.endsWith("+xml");
  }
  return XML_PATH_PATTERN.test(path);
};
var toPackagePart = (entry, declarations) => {
  const contentType = contentTypeFor(entry.path, declarations);
  return {
    path: entry.path,
    kind: isXmlPart(entry.path, contentType) ? "xml" : "binary",
    contentType,
    declaredUncompressedBytes: entry.declaredUncompressedBytes
  };
};
var requireNonNegativeInteger = (value, name) => {
  if (Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  throw new FolioDocxPackageInspectionError({
    message: `${name} must be a non-negative safe integer`,
    code: "invalid-limits"
  });
};
var resolveLimits = (limits) => ({
  maxXmlParts: requireNonNegativeInteger(limits?.maxXmlParts ?? FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS.maxXmlParts, "maxXmlParts"),
  maxXmlPartBytes: requireNonNegativeInteger(limits?.maxXmlPartBytes ?? FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS.maxXmlPartBytes, "maxXmlPartBytes"),
  maxXmlTotalBytes: requireNonNegativeInteger(limits?.maxXmlTotalBytes ?? FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS.maxXmlTotalBytes, "maxXmlTotalBytes")
});
var validateRequestedParts = ({
  requestedPaths,
  partsByPath,
  limits
}) => {
  if (requestedPaths.length > limits.maxXmlParts) {
    throw new FolioDocxPackageInspectionError({
      message: `Requested ${requestedPaths.length} XML parts (max ${limits.maxXmlParts})`,
      code: "too-many-xml-parts"
    });
  }
  const seen = new Set;
  let declaredTotalBytes = 0;
  for (const path of requestedPaths) {
    if (seen.has(path)) {
      throw new FolioDocxPackageInspectionError({
        message: `XML package part "${path}" was requested more than once`,
        code: "duplicate-xml-part",
        part: path
      });
    }
    seen.add(path);
    const part = partsByPath.get(path);
    if (part === undefined) {
      throw new FolioDocxPackageInspectionError({
        message: `Package part "${path}" does not exist`,
        code: "part-not-found",
        part: path
      });
    }
    if (part.kind !== "xml") {
      throw new FolioDocxPackageInspectionError({
        message: `Package part "${path}" is not declared as XML`,
        code: "part-not-xml",
        part: path
      });
    }
    const declaredBytes = part.declaredUncompressedBytes;
    if (declaredBytes === null) {
      continue;
    }
    if (declaredBytes > limits.maxXmlPartBytes) {
      throw new FolioDocxPackageInspectionError({
        message: `XML package part "${path}" exceeds the per-part inspection limit`,
        code: "xml-part-too-large",
        part: path
      });
    }
    declaredTotalBytes += declaredBytes;
    if (declaredTotalBytes > limits.maxXmlTotalBytes) {
      throw new FolioDocxPackageInspectionError({
        message: "Requested XML package parts exceed the cumulative inspection limit",
        code: "xml-total-too-large"
      });
    }
  }
};
var readRequestedXmlParts = async ({
  paths,
  partsByPath,
  limits,
  readEntryUint8
}) => {
  const selected = [];
  let totalBytes = 0;
  for (const path of paths) {
    const remainingTotalBytes = limits.maxXmlTotalBytes - totalBytes;
    const readLimit = Math.min(limits.maxXmlPartBytes, remainingTotalBytes);
    let bytes;
    try {
      bytes = await readEntryUint8(path, { maxBytes: readLimit });
    } catch (cause) {
      if (cause instanceof DocxArchiveError && cause.reason === "entry-too-large") {
        const cumulativeLimitReached = readLimit < limits.maxXmlPartBytes;
        throw new FolioDocxPackageInspectionError({
          message: cumulativeLimitReached ? "Requested XML package parts exceed the cumulative inspection limit" : `XML package part "${path}" exceeds the per-part inspection limit`,
          code: cumulativeLimitReached ? "xml-total-too-large" : "xml-part-too-large",
          part: path,
          cause
        });
      }
      throw cause;
    }
    if (bytes === null) {
      throw new FolioDocxPackageInspectionError({
        message: `Package part "${path}" does not exist`,
        code: "part-not-found",
        part: path
      });
    }
    totalBytes += bytes.byteLength;
    if (totalBytes > limits.maxXmlTotalBytes) {
      throw new FolioDocxPackageInspectionError({
        message: "Requested XML package parts exceed the cumulative inspection limit",
        code: "xml-total-too-large"
      });
    }
    selected.push({
      path,
      contentType: partsByPath.get(path)?.contentType ?? null,
      byteLength: bytes.byteLength,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      text: decodeXml(bytes, path)
    });
  }
  return selected;
};
var inspectDocxPackage = async (bytes, options = {}) => {
  const limits = resolveLimits(options.limits);
  const requestedPaths = options.xmlParts ?? [];
  const archive = await loadDocxArchive(bytes, options.archive);
  const contentTypesBytes = await archive.readEntryUint8(CONTENT_TYPES_PATH, {
    maxBytes: CONTENT_TYPES_READ_LIMIT
  });
  const declarations = parseContentTypes(contentTypesBytes === null ? null : decodeXml(contentTypesBytes, CONTENT_TYPES_PATH));
  const parts = archive.entryMetadata.map((entry) => toPackagePart(entry, declarations)).toSorted(({ path: left }, { path: right }) => comparePackagePaths(left, right));
  const partsByPath = new Map(parts.map((part) => [part.path, part]));
  validateRequestedParts({ requestedPaths, partsByPath, limits });
  return {
    version: FOLIO_DOCX_PACKAGE_INSPECTION_VERSION,
    parts,
    xmlParts: await readRequestedXmlParts({
      paths: requestedPaths,
      partsByPath,
      limits,
      readEntryUint8: archive.readEntryUint8
    }),
    limits
  };
};
export {
  FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS,
  FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES,
  FOLIO_DOCX_PACKAGE_INSPECTION_VERSION,
  FolioDocxPackageInspectionError,
  inspectDocxPackage,
  readRequestedXmlParts
};
