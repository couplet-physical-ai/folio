// src/docx/server/boundedArchive.ts
import { Result, TaggedError } from "better-result";
import {
  assertXmlResourceLimits,
  createXmlPackageBudget,
  FOLIO_XML_RESOURCE_LIMITS
} from "@stll/docx-core/xml/limits";
import {
  decodePartText,
  DOCX_MAX_COMPRESSION_RATIO,
  DOCX_MAX_ENTRIES,
  DOCX_MAX_ENTRY_BYTES,
  DOCX_MAX_INPUT_BYTES,
  DOCX_MAX_TOTAL_BYTES,
  readDocxPackage,
  ZipError
} from "@stll/docx-core/zip";
var DocxArchiveErrorBase = TaggedError("DocxArchiveError");

class DocxArchiveError extends DocxArchiveErrorBase {
}
var archiveErrorFor = (error, {
  maxEntryBytes,
  maxTotalBytes,
  maxEntries,
  maxCompressionRatio
}) => {
  const entry = error.path === undefined ? "" : ` "${error.path}"`;
  switch (error.reason) {
    case "too-many-entries":
      return new DocxArchiveError({
        message: `DOCX archive holds more than ${maxEntries} entries`,
        reason: "too-many-entries"
      });
    case "entry-too-large":
      return new DocxArchiveError({
        message: `DOCX entry${entry} declares more than ${maxEntryBytes} bytes`,
        reason: "entry-too-large"
      });
    case "declared-size-exceeded":
      return new DocxArchiveError({
        message: `DOCX entry${entry} inflated past its declared size`,
        reason: "entry-too-large"
      });
    case "total-too-large":
      return new DocxArchiveError({
        message: `DOCX archive declares more than ${maxTotalBytes} cumulative bytes`,
        reason: "total-too-large"
      });
    case "compression-ratio":
      return new DocxArchiveError({
        message: error.path === undefined ? `DOCX archive declares more than ${maxCompressionRatio} bytes per archive byte` : `DOCX entry${entry} declares more than ${maxCompressionRatio} bytes per compressed byte`,
        reason: "compression-ratio-exceeded"
      });
    case "malformed":
    case "unsupported":
    case "invalid-entry-name":
    case "duplicate-entry":
    case "corrupt-entry":
      return new DocxArchiveError({
        message: "Failed to parse DOCX archive",
        reason: "load-failed",
        cause: error
      });
  }
};
var toArchiveError = (cause, limits) => cause instanceof ZipError ? archiveErrorFor(cause, limits) : cause;
var resolveByteLimit = ({
  value,
  fallback,
  name
}) => {
  const limit = value ?? fallback;
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new DocxArchiveError({
      message: `${name} must be a non-negative safe integer`,
      reason: "invalid-options"
    });
  }
  return limit;
};
var loadDocxArchive = async (bytes, options = {}) => {
  const maxInputBytes = resolveByteLimit({
    value: options.maxInputBytes,
    fallback: DOCX_MAX_INPUT_BYTES,
    name: "DOCX input byte limit"
  });
  const maxEntryBytes = resolveByteLimit({
    value: options.maxEntryBytes,
    fallback: DOCX_MAX_ENTRY_BYTES,
    name: "DOCX entry byte limit"
  });
  const maxTotalBytes = resolveByteLimit({
    value: options.maxTotalBytes,
    fallback: DOCX_MAX_TOTAL_BYTES,
    name: "DOCX cumulative byte limit"
  });
  const maxEntries = resolveByteLimit({
    value: options.maxEntries,
    fallback: DOCX_MAX_ENTRIES,
    name: "DOCX entry limit"
  });
  const maxCompressionRatio = resolveByteLimit({
    value: options.maxCompressionRatio,
    fallback: DOCX_MAX_COMPRESSION_RATIO,
    name: "DOCX compression ratio limit"
  });
  if (bytes.byteLength > maxInputBytes) {
    throw new DocxArchiveError({
      message: `DOCX input contains ${bytes.byteLength} bytes (max ${maxInputBytes})`,
      reason: "input-too-large"
    });
  }
  const limits = {
    maxEntryBytes: options.maxEntryBytes === undefined ? maxTotalBytes : maxEntryBytes,
    maxTotalBytes,
    maxEntries,
    maxCompressionRatio
  };
  const read = await Result.tryPromise({
    try: async () => await readDocxPackage(bytes, { limits }),
    catch: (cause) => toArchiveError(cause, limits)
  });
  if (Result.isError(read)) {
    throw read.error;
  }
  const { zip } = read.value;
  const archiveEntries = zip.entries();
  const xmlLimits = {
    ...FOLIO_XML_RESOURCE_LIMITS,
    ...options.xmlLimits
  };
  const xmlBudget = createXmlPackageBudget();
  const countedParts = new Set;
  let readBytes = 0;
  const readEntry = async (path, readOptions = {}) => {
    const requestedMaxBytes = resolveByteLimit({
      value: readOptions.maxBytes,
      fallback: maxEntryBytes,
      name: "DOCX entry read byte limit"
    });
    const entry = zip.entry(path);
    if (!entry) {
      return null;
    }
    const entryLimit = Math.min(requestedMaxBytes, maxEntryBytes);
    if (entry.size > entryLimit) {
      throw new DocxArchiveError({
        message: `DOCX entry "${path}" exceeded the ${entryLimit}-byte limit`,
        reason: "entry-too-large"
      });
    }
    if (readBytes + entry.size > maxTotalBytes) {
      throw new DocxArchiveError({
        message: `DOCX archive exceeded the ${maxTotalBytes}-byte cumulative limit while reading "${path}"`,
        reason: "total-too-large"
      });
    }
    readBytes += entry.size;
    const content = await Result.tryPromise({
      try: async () => await entry.bytes(),
      catch: (cause) => toArchiveError(cause, limits)
    });
    if (Result.isError(content)) {
      readBytes -= entry.size;
      throw content.error;
    }
    return content.value;
  };
  return {
    entries: Object.freeze(archiveEntries.map(({ path }) => path)),
    entryMetadata: Object.freeze(archiveEntries.map((entry) => ({
      path: entry.path,
      declaredUncompressedBytes: entry.size
    }))),
    async readEntryString(path) {
      const content = await readEntry(path);
      if (content === null) {
        return null;
      }
      const xml = decodePartText(content);
      const lower = path.toLowerCase();
      if (!lower.endsWith(".xml") && !lower.endsWith(".rels")) {
        return xml;
      }
      const charged = countedParts.has(path);
      countedParts.add(path);
      assertXmlResourceLimits({
        xml,
        limits: xmlLimits,
        partPath: path,
        ...charged ? {} : { budget: xmlBudget }
      });
      return xml;
    },
    readEntryUint8: readEntry
  };
};
export {
  DocxArchiveError,
  loadDocxArchive
};
