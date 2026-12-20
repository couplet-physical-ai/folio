// src/docx/canonicalSessionInput.ts
import {
  Result,
  TaggedError
} from "better-result";
import {
  documentStories,
  idKey,
  keepSourceRevisionIds,
  packageParagraphIds,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
import { MalformedXmlReferenceError } from "@stll/docx-core/xml";
import { toArrayBuffer } from "../utils/docxInput.js";
import {
  detectDocxContainerType,
  DOCX_CONTAINER_TYPES
} from "./encryption/containerFormat.js";
import { LEGACY_CONTAINER_MESSAGE } from "./encryption/errors.js";
import {
  isDigitallySignedPackage,
  planPackageParaIds,
  signedPackageMutationError,
  writePackagePartsWithOriginals
} from "./ensureParaIds.js";
import { uniqueControlIdUpdates } from "./ensureUniqueControlIds.js";
import { uniqueRevisionIdUpdates } from "./ensureUniqueRevisionIds.js";
import { keepNormalizedSourceParts } from "./normalizedSourceParts.js";
import { MalformedPackageRelationshipsError } from "./packageRelationshipsRoot.js";
import {
  parseDocx,
  parseDocxWithPreviewBudget
} from "./parser.js";
var CanonicalDocxInputErrorBase = TaggedError("CanonicalDocxInputError");

class CanonicalDocxInputError extends CanonicalDocxInputErrorBase {
}
var malformedPartCause = (cause) => {
  for (let current = cause;current instanceof Error; current = current.cause) {
    if (current instanceof MalformedXmlReferenceError || current instanceof MalformedPackageRelationshipsError)
      return current;
  }
  return;
};
var prepareCanonicalDocxInput = async (input) => {
  const source = await prepareCanonicalDocxSource(input);
  return source.isErr() ? Result.err(source.error) : Result.ok(source.value.docx);
};
var preparedOriginalParts = new WeakMap;
var normalizeCanonicalPackage = async (bytes) => {
  const paragraphs = await planPackageParaIds(bytes);
  const signed = isDigitallySignedPackage(paragraphs.entries);
  if (signed && paragraphs.updates.size > 0)
    throw signedPackageMutationError();
  const texts = new Map(paragraphs.partTexts);
  const updates = new Map(paragraphs.updates);
  for (const [path, text] of updates)
    texts.set(path, text);
  const apply = (rewritten) => {
    for (const [path, text] of rewritten ?? []) {
      texts.set(path, text);
      updates.set(path, text);
    }
  };
  if (!signed)
    apply(uniqueControlIdUpdates(texts)?.updates);
  const revisions = signed ? undefined : uniqueRevisionIdUpdates(texts);
  apply(revisions?.updates);
  if (updates.size === 0) {
    const docx = new Uint8Array(bytes);
    preparedOriginalParts.set(docx, new Map);
    return {
      docx,
      mintedParaIds: new Set(paragraphs.mintedParaIds),
      revisionIds: revisions?.ids
    };
  }
  const written = await writePackagePartsWithOriginals(bytes, updates);
  if (written.standardMainDocumentPath) {
    preparedOriginalParts.set(written.docx, written.originalParts);
  }
  return {
    docx: written.docx,
    mintedParaIds: new Set(paragraphs.mintedParaIds),
    revisionIds: revisions?.ids
  };
};
var prepareCanonicalDocxSource = async (input) => {
  const bytes = await Result.tryPromise({
    try: () => toArrayBuffer(input),
    catch: (cause) => new CanonicalDocxInputError({
      message: "Cannot read canonical document bytes.",
      cause
    })
  });
  if (bytes.isErr())
    return Result.err(bytes.error);
  if (detectDocxContainerType(bytes.value) === DOCX_CONTAINER_TYPES.CFB) {
    const reader = await Result.tryPromise({
      try: () => import("./encryption/compoundFile.js"),
      catch: (cause) => new CanonicalDocxInputError({
        message: "Failed to load the compound document reader.",
        cause
      })
    });
    if (reader.isErr())
      return Result.err(reader.error);
    const { compoundFileContents, COMPOUND_FILE_CONTENTS } = reader.value;
    return Result.err(new CanonicalDocxInputError({
      message: compoundFileContents(bytes.value) === COMPOUND_FILE_CONTENTS.otherFormat ? LEGACY_CONTAINER_MESSAGE : "Password-protected documents are unavailable in the experimental canonical session."
    }));
  }
  return Result.tryPromise({
    try: () => normalizeCanonicalPackage(bytes.value),
    catch: (cause) => malformedPartCause(cause) ?? new CanonicalDocxInputError({
      message: cause instanceof Error ? cause.message : "Canonical document normalization failed.",
      cause
    })
  });
};
var CANONICAL_DOCX_PARSE_OPTIONS = {
  detectVariables: false,
  preloadFonts: false
};
var openCanonicalDocx = (input, options = {}) => openCanonical(input, options, { sourceBody: "copy" });
var EDITOR_OPEN_FRAME_BUDGET_MS = 16;
var MAX_OPEN_SNAPSHOT_BYTES = 1024 * 1024;
var browserOpenScheduler = () => {
  const scheduler = typeof window === "undefined" ? undefined : window.scheduler;
  if (typeof scheduler?.yield !== "function")
    return;
  return { now: () => performance.now(), yield: () => scheduler.yield() };
};
var resumeOpen = (scheduler) => Result.tryPromise({
  try: () => scheduler.yield(),
  catch: (cause) => new CanonicalDocxInputError({
    message: "Document opening was interrupted.",
    cause
  })
});
var openCanonical = async (input, options, { sourceBody, scheduler }) => {
  let started = scheduler?.now() ?? 0;
  const bytes = await Result.tryPromise({
    try: async () => {
      const buffer = await toArrayBuffer(input);
      const borrowed = input === buffer || input instanceof Uint8Array && input.buffer === buffer;
      if (borrowed && scheduler !== undefined && buffer.byteLength <= MAX_OPEN_SNAPSHOT_BYTES) {
        return {
          source: new Uint8Array(new Uint8Array(buffer)).buffer,
          borrowed: false
        };
      }
      return { source: buffer, borrowed };
    },
    catch: (cause) => new CanonicalDocxInputError({
      message: "Cannot read canonical document bytes.",
      cause
    })
  });
  if (bytes.isErr())
    return Result.err(bytes.error);
  const { source, borrowed } = bytes.value;
  const prepared = await prepareCanonicalDocxSource(source);
  if (prepared.isErr())
    return Result.err(prepared.error);
  if (!borrowed && scheduler !== undefined && scheduler.now() - started >= EDITOR_OPEN_FRAME_BUDGET_MS) {
    const resumed = await resumeOpen(scheduler);
    if (resumed.isErr())
      return Result.err(resumed.error);
    started = scheduler.now();
  }
  const document = await parseDocxWithPreviewBudget(prepared.value.docx, options, {}, sourceBody);
  keepSourceRevisionIds(document, prepared.value.revisionIds);
  const sameBuffer = (left, right) => {
    if (left.byteLength !== right.byteLength)
      return false;
    for (let i = 0;i < left.byteLength; i += 1)
      if (left[i] !== right[i])
        return false;
    return true;
  };
  const originalParts = document.originalBuffer !== undefined && sameBuffer(new Uint8Array(document.originalBuffer), prepared.value.docx) ? preparedOriginalParts.get(prepared.value.docx) : undefined;
  await keepNormalizedSourceParts({
    source,
    document,
    ...originalParts === undefined ? {} : { originalParts }
  });
  if (scheduler !== undefined && scheduler.now() - started >= EDITOR_OPEN_FRAME_BUDGET_MS) {
    const resumed = await resumeOpen(scheduler);
    if (resumed.isErr())
      return Result.err(resumed.error);
  }
  return Result.ok({ document, mintedParaIds: prepared.value.mintedParaIds });
};
var ownedDocuments = new WeakSet;
var openOwnedCanonicalDocx = async (input, options = {}, scheduler = browserOpenScheduler()) => {
  const opened = await openCanonical(input, options, {
    sourceBody: "itself",
    scheduler
  });
  if (opened.isErr())
    return opened;
  ownedDocuments.add(opened.value.document);
  return opened;
};
var takeOwnedDocument = (document) => ownedDocuments.delete(document);
var holdsUniqueParagraphIds = (document) => {
  const paragraphs = documentStories(document).flatMap((story) => paragraphsThroughTextBoxes(document, story));
  if (paragraphs.some(({ paragraph }) => paragraph.paraId === undefined))
    return false;
  const ids = packageParagraphIds(document.package).map(idKey);
  return new Set(ids).size === ids.length;
};
var holdsUniqueRevisionIds = (document) => {
  const seen = new Set;
  const open = new Set;
  const visit = (value) => {
    if (typeof value !== "object" || value === null || open.has(value))
      return true;
    open.add(value);
    const unique = visitRecord(value);
    open.delete(value);
    return unique;
  };
  const visitRecord = (value) => {
    if (value instanceof Map)
      return [...value.values()].every(visit);
    if (Array.isArray(value))
      return value.every(visit);
    if ("info" in value && typeof value.info === "object" && value.info !== null && "id" in value.info && typeof value.info.id === "number" && "author" in value.info && typeof value.info.author === "string") {
      if (seen.has(value.info.id))
        return false;
      seen.add(value.info.id);
    }
    return Object.values(value).every(visit);
  };
  return visit({
    ...document.package,
    document: { ...document.package.document, sections: undefined }
  });
};
var holdsUniqueSeedIds = (document) => holdsUniqueParagraphIds(document) && holdsUniqueRevisionIds(document);
var prepareCanonicalDocumentInput = async (document) => {
  if (holdsUniqueSeedIds(document))
    return Result.ok(document);
  const written = await Result.tryPromise({
    try: async () => {
      const { createDocx } = await import("./rezip.js");
      return createDocx(document);
    },
    catch: (cause) => new CanonicalDocxInputError({
      message: cause instanceof Error ? cause.message : "Cannot write the document to establish paragraph ids.",
      cause
    })
  });
  if (written.isErr())
    return written;
  const prepared = await prepareCanonicalDocxInput(written.value);
  if (prepared.isErr())
    return prepared;
  return Result.tryPromise({
    try: () => parseDocx(prepared.value, {
      detectVariables: false,
      preloadFonts: false
    }),
    catch: (cause) => new CanonicalDocxInputError({
      message: cause instanceof Error ? cause.message : "Cannot read the document back with its paragraph ids.",
      cause
    })
  });
};
export {
  CANONICAL_DOCX_PARSE_OPTIONS,
  CanonicalDocxInputError,
  holdsUniqueParagraphIds,
  holdsUniqueSeedIds,
  openCanonicalDocx,
  openOwnedCanonicalDocx,
  prepareCanonicalDocumentInput,
  prepareCanonicalDocxInput,
  prepareCanonicalDocxSource,
  takeOwnedDocument
};
