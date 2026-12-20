// src/docx/unzip.ts
import { Result } from "better-result";
import { parseStreamingXml } from "@stll/docx-core/xml";
import {
  assertXmlResourceLimits,
  createXmlPackageBudget,
  FOLIO_XML_RESOURCE_LIMITS,
  XmlResourceLimitError
} from "@stll/docx-core/xml/limits";
import {
  decodePartText,
  DOCX_MAX_COMPRESSION_RATIO,
  DOCX_MAX_ENTRIES,
  DOCX_MAX_INPUT_BYTES,
  DOCX_MAX_TOTAL_BYTES,
  readDocxPackage,
  ZipError
} from "@stll/docx-core/zip";
import { bytesToDataUrl } from "../utils/base64.js";
import {
  detectDocxContainerType,
  DOCX_CONTAINER_TYPES
} from "./encryption/containerFormat.js";
import {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError
} from "./encryption/errors.js";
import { moveToStandardPartPaths } from "./mainDocumentPart.js";
import { detectRasterMimeType, RASTER_MIME_TYPES } from "./rasterMime.js";

class DocxSecurityError extends Error {
  reason;
  constructor(message, reason) {
    super(message);
    this.name = "DocxSecurityError";
    this.reason = reason;
  }
}
var DEFAULT_ALLOWED_MEDIA_MIME_TYPES = new Set([
  ...RASTER_MIME_TYPES,
  "image/x-emf",
  "image/x-wmf"
]);
var PRESERVABLE_MEDIA_MIME_TYPES = new Set([
  ...DEFAULT_ALLOWED_MEDIA_MIME_TYPES,
  "image/svg+xml",
  "image/x-wmf",
  "image/x-emf"
]);
var MEBIBYTE = 1024 * 1024;
var DEFAULT_UNZIP_LIMITS = {
  maxInputBytes: DOCX_MAX_INPUT_BYTES,
  maxFiles: DOCX_MAX_ENTRIES,
  maxXmlBytes: FOLIO_XML_RESOURCE_LIMITS.maxBytes,
  maxMediaBytes: 25 * MEBIBYTE,
  maxFontBytes: 10 * MEBIBYTE,
  maxTotalUncompressedBytes: DOCX_MAX_TOTAL_BYTES,
  maxCompressionRatio: DOCX_MAX_COMPRESSION_RATIO,
  maxXmlElementsPerPart: FOLIO_XML_RESOURCE_LIMITS.maxElementsPerPart,
  maxXmlAttributesPerPart: FOLIO_XML_RESOURCE_LIMITS.maxAttributesPerPart,
  maxXmlElementsPerPackage: FOLIO_XML_RESOURCE_LIMITS.maxElementsPerPackage,
  maxXmlAttributesPerPackage: FOLIO_XML_RESOURCE_LIMITS.maxAttributesPerPackage,
  allowedMediaMimeTypes: DEFAULT_ALLOWED_MEDIA_MIME_TYPES
};
var xmlResourceLimitsFor = (limits) => ({
  maxBytes: limits.maxXmlBytes,
  maxDepth: FOLIO_XML_RESOURCE_LIMITS.maxDepth,
  maxElementsPerPart: limits.maxXmlElementsPerPart,
  maxAttributesPerPart: limits.maxXmlAttributesPerPart,
  maxElementsPerPackage: limits.maxXmlElementsPerPackage,
  maxAttributesPerPackage: limits.maxXmlAttributesPerPackage
});
var PARSED_XML_PARTS = new Set([
  "[content_types].xml",
  "_rels/.rels",
  "docprops/app.xml",
  "docprops/core.xml",
  "docprops/custom.xml",
  "word/_rels/document.xml.rels",
  "word/_rels/fonttable.xml.rels",
  "word/comments.xml",
  "word/commentsextended.xml",
  "word/commentsextensible.xml",
  "word/document.xml",
  "word/endnotes.xml",
  "word/fonttable.xml",
  "word/footnotes.xml",
  "word/numbering.xml",
  "word/settings.xml",
  "word/styles.xml",
  "word/theme/theme1.xml"
]);
var shouldExtractXmlPart = (path) => PARSED_XML_PARTS.has(path) || path.startsWith("word/");
var isOptionalOpaqueXmlPart = (lowerPath) => lowerPath.startsWith("customxml/") || lowerPath.startsWith("docprops/");
var recordOpaqueOptionalXmlPart = (content, path) => {
  content.warnings.push(`Preserved unreadable optional XML part as opaque bytes: ${path}`);
};
var EXTRACTION_CONCURRENCY = 6;
async function unzipDocx(buffer, options = {}, { verifyUnreadEntries = true } = {}) {
  const limits = createUnzipLimits(options);
  if (buffer.byteLength > limits.maxInputBytes) {
    throw new DocxSecurityError("DOCX file exceeds the maximum allowed size", "resource-limit");
  }
  const containerType = detectDocxContainerType(buffer);
  let zipBuffer = buffer;
  if (containerType !== DOCX_CONTAINER_TYPES.ZIP) {
    const reader = await Result.tryPromise({
      try: () => import("./encryption/openEncryptedDocx.js"),
      catch: (cause) => new DocxEncryptionError({
        code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
        message: "Failed to load the encrypted document reader.",
        cause
      })
    });
    if (reader.isErr())
      throw reader.error;
    zipBuffer = await reader.value.openDocxBuffer(buffer, {
      password: options.password
    });
  }
  if (zipBuffer.byteLength > limits.maxInputBytes) {
    throw new DocxSecurityError("DOCX file exceeds the maximum allowed size", "resource-limit");
  }
  const wasEncrypted = containerType === DOCX_CONTAINER_TYPES.CFB;
  const loaded = await loadDocxZip(zipBuffer, limits);
  if (await moveToStandardPartPaths(loaded.zip).catch(rethrowRead)) {
    loaded.buffer = (await loaded.zip.generate()).slice().buffer;
  }
  if (loaded.buffer.byteLength > limits.maxInputBytes) {
    throw new DocxSecurityError("DOCX file exceeds the maximum allowed size", "resource-limit");
  }
  const { zip } = loaded;
  const entries = zip.entries();
  const content = {
    documentXml: null,
    stylesXml: null,
    themeXml: null,
    numberingXml: null,
    fontTableXml: null,
    settingsXml: null,
    webSettingsXml: null,
    headers: new Map,
    footers: new Map,
    footnotesXml: null,
    endnotesXml: null,
    commentsXml: null,
    commentsExtensibleXml: null,
    commentsExtendedXml: null,
    documentRels: null,
    packageRels: null,
    contentTypesXml: null,
    corePropsXml: null,
    appPropsXml: null,
    customPropsXml: null,
    media: new Map,
    fonts: new Map,
    allXml: new Map,
    originalZip: zip,
    originalBuffer: loaded.buffer,
    warnings: [],
    wasEncrypted
  };
  const extractionTasks = [];
  const verifyEntry = (file) => {
    if (!verifyUnreadEntries) {
      return;
    }
    extractionTasks.push(async () => {
      await verifyEntryData(file);
      return null;
    });
  };
  for (const file of entries) {
    const { path, size: declaredSize } = file;
    if (!isParsedDocxEntry(path)) {
      verifyEntry(file);
      continue;
    }
    const lowerPath = path.toLowerCase();
    if (lowerPath.endsWith(".xml") || lowerPath.endsWith(".rels")) {
      assertEntrySize(path, declaredSize, limits.maxXmlBytes);
      if (options.extractAllXml === false && !shouldExtractXmlPart(lowerPath) && !(options.extractCustomXml && lowerPath.startsWith("customxml/"))) {
        verifyEntry(file);
        continue;
      }
      const optionalPart = isOptionalOpaqueXmlPart(lowerPath);
      extractionTasks.push(async () => {
        const bytes = await readXmlEntry(file, optionalPart);
        if (bytes === null) {
          recordOpaqueOptionalXmlPart(content, path);
          return null;
        }
        return {
          type: "xml",
          path,
          lowerPath,
          content: decodePartText(bytes, { byteOrderMark: "drop" })
        };
      });
    } else if (lowerPath.startsWith("word/media/")) {
      const mimeType = getMediaMimeType(path);
      if (!limits.allowedMediaMimeTypes.has(mimeType)) {
        verifyEntry(file);
        continue;
      }
      if (isEntryTooLarge(declaredSize, limits.maxMediaBytes)) {
        content.warnings.push(`Skipped oversized media file: ${path}; original entry preserved for round-trip.`);
        verifyEntry(file);
        continue;
      }
      extractionTasks.push(async () => {
        const binaryContent = (await readEntry(file)).buffer;
        const effectiveMimeType = RASTER_MIME_TYPES.has(mimeType) ? detectRasterMimeType(binaryContent) : mimeType;
        if (!effectiveMimeType || !limits.allowedMediaMimeTypes.has(effectiveMimeType) || !isMediaContentAllowed(binaryContent, effectiveMimeType)) {
          return null;
        }
        return {
          type: "media",
          path,
          mimeType: effectiveMimeType,
          content: binaryContent
        };
      });
    } else if (lowerPath.startsWith("word/fonts/")) {
      if (isEntryTooLarge(declaredSize, limits.maxFontBytes)) {
        verifyEntry(file);
        continue;
      }
      extractionTasks.push(async () => ({
        type: "font",
        path,
        content: (await readEntry(file)).buffer
      }));
    } else {
      verifyEntry(file);
    }
  }
  const xmlBudget = createXmlPackageBudget();
  for (const extracted of await runExtractionTasks(extractionTasks)) {
    if (!extracted) {
      continue;
    }
    if (extracted.type === "xml") {
      assignXmlContent(content, extracted, limits, xmlBudget);
      continue;
    }
    if (extracted.type === "media") {
      content.media.set(extracted.path, extracted.content);
      continue;
    }
    content.fonts.set(extracted.path, extracted.content);
  }
  return content;
}
var replaceRawDocxXmlParts = async (content, parts) => {
  let identitiesChanged = false;
  for (const [path, xmlContent] of parts) {
    if (content.allXml.get(path) === xmlContent)
      continue;
    indexXmlContent(content, {
      type: "xml",
      path,
      lowerPath: path.toLowerCase(),
      content: xmlContent
    });
    content.originalZip.set(path, xmlContent);
    identitiesChanged = true;
  }
  if (identitiesChanged) {
    content.originalBuffer = (await content.originalZip.generate({ level: 1 })).buffer;
  }
};
function assignXmlContent(content, {
  path,
  lowerPath,
  content: xmlContent
}, limits, budget) {
  const preflight = Result.try({
    try: () => assertXmlResourceLimits({
      xml: xmlContent,
      limits: xmlResourceLimitsFor(limits),
      partPath: path,
      budget
    }),
    catch: (cause) => cause
  });
  if (Result.isError(preflight)) {
    const error = preflight.error;
    if (isOptionalOpaqueXmlPart(lowerPath) && error instanceof XmlResourceLimitError && error.limit === "syntax") {
      recordOpaqueOptionalXmlPart(content, path);
      return;
    }
    throw error;
  }
  if (isOptionalOpaqueXmlPart(lowerPath) && parseStreamingXml(xmlContent).status !== "parsed") {
    recordOpaqueOptionalXmlPart(content, path);
    return;
  }
  indexXmlContent(content, {
    type: "xml",
    path,
    lowerPath,
    content: xmlContent
  });
}
var indexXmlContent = (content, {
  path,
  lowerPath,
  content: xmlContent
}) => {
  content.allXml.set(path, xmlContent);
  if (lowerPath === "word/document.xml") {
    content.documentXml = xmlContent;
  } else if (lowerPath === "word/styles.xml") {
    content.stylesXml = xmlContent;
  } else if (lowerPath === "word/theme/theme1.xml") {
    content.themeXml = xmlContent;
  } else if (lowerPath === "word/numbering.xml") {
    content.numberingXml = xmlContent;
  } else if (lowerPath === "word/fonttable.xml") {
    content.fontTableXml = xmlContent;
  } else if (lowerPath === "word/settings.xml") {
    content.settingsXml = xmlContent;
  } else if (lowerPath === "word/websettings.xml") {
    content.webSettingsXml = xmlContent;
  } else if (lowerPath === "word/footnotes.xml") {
    content.footnotesXml = xmlContent;
  } else if (lowerPath === "word/endnotes.xml") {
    content.endnotesXml = xmlContent;
  } else if (lowerPath === "word/comments.xml") {
    content.commentsXml = xmlContent;
  } else if (lowerPath === "word/commentsextensible.xml") {
    content.commentsExtensibleXml = xmlContent;
  } else if (lowerPath === "word/commentsextended.xml") {
    content.commentsExtendedXml = xmlContent;
  } else if (lowerPath === "word/_rels/document.xml.rels") {
    content.documentRels = xmlContent;
  } else if (lowerPath === "_rels/.rels") {
    content.packageRels = xmlContent;
  } else if (lowerPath === "[content_types].xml") {
    content.contentTypesXml = xmlContent;
  } else if (lowerPath === "docprops/core.xml") {
    content.corePropsXml = xmlContent;
  } else if (lowerPath === "docprops/app.xml") {
    content.appPropsXml = xmlContent;
  } else if (lowerPath === "docprops/custom.xml") {
    content.customPropsXml = xmlContent;
  } else if (/^word\/header[^/]*\.xml$/u.test(lowerPath)) {
    const filename = path.split("/").pop() || path;
    content.headers.set(filename, xmlContent);
  } else if (/^word\/footer[^/]*\.xml$/u.test(lowerPath)) {
    const filename = path.split("/").pop() || path;
    content.footers.set(filename, xmlContent);
  }
};
function docxErrorFor(error) {
  const path = error.path ?? "";
  switch (error.reason) {
    case "declared-size-exceeded":
      return new DocxSecurityError(`DOCX entry inflates past its declared size: ${path}`, "resource-limit");
    case "compression-ratio":
      return new DocxSecurityError(error.path === undefined ? "DOCX file exceeds the maximum compression ratio" : `DOCX entry exceeds the maximum compression ratio: ${path}`, "resource-limit");
    case "too-many-entries":
      return new DocxSecurityError("DOCX file contains too many entries", "resource-limit");
    case "entry-too-large":
    case "total-too-large":
      return new DocxSecurityError("DOCX file expands beyond the maximum allowed size", "resource-limit");
    case "invalid-entry-name":
      return new DocxSecurityError("DOCX file contains an unsafe entry path", "unsafe-entry-path");
    case "malformed":
    case "unsupported":
    case "duplicate-entry":
    case "corrupt-entry":
      return error;
  }
}
var rethrowRead = (error) => {
  throw error instanceof ZipError ? docxErrorFor(error) : error;
};
async function readEntry(file) {
  const read = await Result.tryPromise({
    try: async () => await file.bytes(),
    catch: (cause) => cause
  });
  return Result.isOk(read) ? read.value : rethrowRead(read.error);
}
async function readXmlEntry(file, optionalOpaqueFallback) {
  if (!optionalOpaqueFallback) {
    return await readEntry(file);
  }
  const read = await Result.tryPromise({
    try: async () => await file.bytes(),
    catch: (cause) => cause
  });
  if (Result.isOk(read)) {
    return read.value;
  }
  const error = read.error;
  if (error instanceof ZipError && error.reason === "corrupt-entry") {
    return null;
  }
  return rethrowRead(error);
}
async function verifyEntryData(file) {
  const read = await Result.tryPromise({
    try: async () => await file.bytes(),
    catch: (cause) => cause
  });
  if (Result.isOk(read)) {
    return;
  }
  const error = read.error;
  if (!(error instanceof ZipError) || error.reason === "declared-size-exceeded") {
    rethrowRead(error);
  }
}
async function runExtractionTasks(tasks) {
  const results = Array.from({ length: tasks.length }, () => null);
  let next = 0;
  let aborted = false;
  const worker = async () => {
    while (next < tasks.length && !aborted) {
      const index = next;
      next += 1;
      const task = tasks[index];
      if (!task) {
        return;
      }
      const result = await Result.tryPromise({
        try: async () => await task(),
        catch: (cause) => cause
      });
      if (Result.isError(result)) {
        aborted = true;
        throw result.error;
      }
      results[index] = result.value;
    }
  };
  await Promise.all(Array.from({ length: Math.min(EXTRACTION_CONCURRENCY, tasks.length) }, async () => await worker()));
  return results;
}
async function loadDocxZip(buffer, limits) {
  const read = await Result.tryPromise({
    try: async () => await readDocxPackage(buffer, {
      limits: {
        maxEntries: limits.maxFiles,
        maxEntryBytes: limits.maxTotalUncompressedBytes,
        maxTotalBytes: limits.maxTotalUncompressedBytes,
        maxCompressionRatio: limits.maxCompressionRatio
      }
    }),
    catch: (cause) => cause
  });
  if (Result.isError(read))
    return rethrowRead(read.error);
  const { zip, bytes } = read.value;
  return {
    zip,
    buffer: bytes.buffer === buffer ? buffer : bytes.slice().buffer
  };
}
function createUnzipLimits(options) {
  const { maxCompressionRatio } = options;
  if (maxCompressionRatio !== undefined && (!Number.isSafeInteger(maxCompressionRatio) || maxCompressionRatio < 0)) {
    throw new RangeError("DOCX compression ratio limit must be a non-negative safe integer");
  }
  return {
    ...DEFAULT_UNZIP_LIMITS,
    ...options,
    maxCompressionRatio: maxCompressionRatio ?? DEFAULT_UNZIP_LIMITS.maxCompressionRatio,
    allowedMediaMimeTypes: options.allowedMediaMimeTypes ? new Set(options.allowedMediaMimeTypes) : DEFAULT_UNZIP_LIMITS.allowedMediaMimeTypes
  };
}
function isSafeDocxPath(path) {
  if (!path || path.startsWith("/") || path.includes("\\")) {
    return false;
  }
  return !path.split("/").some((part) => part === "..");
}
var UNINTERPRETED_PART_NAMES = new Set([
  "word/vbaproject.bin",
  "word/vbadata.xml"
]);
var isUninterpretedPart = (lowerPath) => UNINTERPRETED_PART_NAMES.has(lowerPath) || lowerPath.startsWith("word/activex/");
function isParsedDocxEntry(path) {
  if (!isSafeDocxPath(path)) {
    return false;
  }
  const lowerPath = path.toLowerCase();
  if (isUninterpretedPart(lowerPath)) {
    return false;
  }
  if (lowerPath.startsWith("word/media/")) {
    return PRESERVABLE_MEDIA_MIME_TYPES.has(getMediaMimeType(path));
  }
  if (lowerPath.startsWith("docprops/thumbnail.")) {
    return PRESERVABLE_MEDIA_MIME_TYPES.has(getMediaMimeType(path));
  }
  if (lowerPath.startsWith("word/fonts/")) {
    return true;
  }
  if (!(lowerPath.endsWith(".xml") || lowerPath.endsWith(".rels"))) {
    return false;
  }
  return lowerPath === "[content_types].xml" || lowerPath.startsWith("_rels/") || lowerPath.startsWith("docprops/") || lowerPath.startsWith("word/") || lowerPath.startsWith("customxml/");
}
function assertEntrySize(path, declaredSize, maxBytes) {
  if (isEntryTooLarge(declaredSize, maxBytes)) {
    throw new DocxSecurityError(`DOCX entry exceeds maximum size: ${path}`, "resource-limit");
  }
}
function isEntryTooLarge(declaredSize, maxBytes) {
  return declaredSize > maxBytes;
}
function isMediaContentAllowed(data, mimeType) {
  if (RASTER_MIME_TYPES.has(mimeType)) {
    return detectRasterMimeType(data) === mimeType;
  }
  const bytes = new Uint8Array(data);
  switch (mimeType) {
    case "image/x-emf":
    case "image/emf":
      return bytes.length >= 44 && bytes[0] === 1 && bytes[40] === 32 && bytes[41] === 69 && bytes[42] === 77 && bytes[43] === 70;
    case "image/x-wmf":
    case "image/wmf":
      return bytes.length >= 4 && (bytes[0] === 215 && bytes[1] === 205 && bytes[2] === 198 && bytes[3] === 154 || (bytes[0] === 1 || bytes[0] === 2) && bytes[1] === 0 && bytes[2] === 9 && bytes[3] === 0);
    default:
      return false;
  }
}
function getFileList(content) {
  const files = [];
  for (const path of content.originalZip.paths()) {
    if (isParsedDocxEntry(path)) {
      files.push(path);
    }
  }
  return files.toSorted();
}
function getMediaMimeType(path) {
  const ext = path.toLowerCase().split(".").pop();
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "bmp":
      return "image/bmp";
    case "tif":
    case "tiff":
      return "image/tiff";
    case "wmf":
      return "image/x-wmf";
    case "emf":
      return "image/x-emf";
    case "svg":
      return "image/svg+xml";
    case "webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}
function mediaToDataUrl(data, mimeType) {
  return bytesToDataUrl(new Uint8Array(data), mimeType);
}
function extractFile(content, path) {
  const file = content.originalZip.entry(path);
  if (!file || !isParsedDocxEntry(path)) {
    return Promise.resolve(null);
  }
  const lowerPath = path.toLowerCase();
  if (lowerPath.endsWith(".xml") || lowerPath.endsWith(".rels")) {
    return file.bytes().then((bytes) => decodePartText(bytes, { byteOrderMark: "drop" }));
  }
  return file.arrayBuffer();
}
function hasFile(content, path) {
  return content.originalZip.has(path);
}
function getContentSummary(content) {
  return {
    hasDocument: content.documentXml !== null,
    hasStyles: content.stylesXml !== null,
    hasTheme: content.themeXml !== null,
    hasNumbering: content.numberingXml !== null,
    hasFontTable: content.fontTableXml !== null,
    hasFootnotes: content.footnotesXml !== null,
    hasEndnotes: content.endnotesXml !== null,
    hasComments: content.commentsXml !== null,
    headerCount: content.headers.size,
    footerCount: content.footers.size,
    mediaCount: content.media.size,
    fontCount: content.fonts.size,
    totalFiles: content.originalZip.paths().length
  };
}
export {
  DocxSecurityError,
  extractFile,
  getContentSummary,
  getFileList,
  getMediaMimeType,
  hasFile,
  mediaToDataUrl,
  replaceRawDocxXmlParts,
  unzipDocx
};
