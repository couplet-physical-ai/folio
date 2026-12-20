// src/docx/rezip.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import {
  assertValidOoxmlNumericIds,
  escapeXmlAttribute,
  escapeXmlText,
  validateDocxPackage
} from "@stll/docx-core";
import {
  mintRelationshipId,
  numberingInstanceResolves
} from "@stll/docx-core/model";
import {
  getXmlSourceRange,
  parseStreamingXml,
  parseStreamingXmlWithSourceRanges
} from "@stll/docx-core/xml";
import {
  assertXmlResourceLimits,
  XmlResourceLimitError
} from "@stll/docx-core/xml/limits";
import {
  decodePartText,
  ZipArchive,
  ZipError
} from "@stll/docx-core/zip";
import {
  consumeTrackedSectionEndpointRemoval
} from "../internal/sectionEndpointResolution.js";
import { consumeSectionReferenceResolution } from "../internal/sectionReferenceResolution.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { base64ToBytes, encodeUtf8 } from "../utils/textEncoding.js";
import { isAllowedExternalWatermarkImageUrl } from "../watermark/index.js";
import {
  appVersionInSchemaForm,
  normalizeAppVersionInExtendedProperties
} from "./appVersionNormalization.js";
import {
  withoutExhaustedComments,
  withoutOrphanCommentRanges
} from "./commentRangeIntegrity.js";
import { applyReplyThreadMarkers } from "./commentReplyMarkers.js";
import {
  ensureContentTypePart,
  registerContentTypeParts,
  replaceContentTypePart
} from "./contentTypeRegistry.js";
import {
  headerFooterRelationshipsKey,
  publishCopiedPackageParts,
  relativeTarget
} from "./copiedPackageParts.js";
import {
  readDocumentSectionFacts
} from "./documentSectionFacts.js";
import { normalizeDrawingIds } from "./drawingIdNormalization.js";
import { rebindDrawingImageRelationship } from "./drawingRelationships.js";
import {
  EnsureParaIdsError,
  isDigitallySignedPackage,
  planParaIdsReading
} from "./ensureParaIds.js";
import { parseEndnotes, parseFootnotes } from "./footnoteParser.js";
import {
  getDocumentSourceBaseline,
  getDocumentSourceStyles
} from "./headerFooterVerbatim.js";
import { imageExtensionOf } from "./imageExtensions.js";
import { readPackageForSave } from "./mainDocumentPart.js";
import { assertValidFolioDocumentModel } from "./modelValidation.js";
import { isNewDataUrlDrawing } from "./newImage.js";
import {
  missingNoteReferenceStyles,
  noteReferenceNeeds
} from "./noteReferenceStyles.js";
import { parseNumbering } from "./numberingParser.js";
import { paragraphNumberingReferenceId } from "./numberingReference.js";
import {
  isUnsafePackagePath,
  reconcilePackageReferences,
  removeUnsafeEntries
} from "./packageParts.js";
import { normalizeParaIdRangeInXmlParts } from "./paraIdRangeNormalization.js";
import {
  cloneDocumentWithParagraphPropertySources,
  cloneParagraphWithPropertySource,
  copyDocumentParagraphPropertySourceContract
} from "./paragraphPropertySource.js";
import {
  BLOCK_TREE_DESCENT,
  visitBlockTreeRecords,
  visitInlineContentSlots,
  visitParagraphRuns
} from "./paragraphTraversal.js";
import {
  EMPTY_RELS_XML,
  relationshipAppender,
  withoutPartRelationship,
  withPartRelationship
} from "./partRelationships.js";
import {
  parseRelationships,
  RELATIONSHIP_TYPES,
  relationshipsFromRoot,
  resolveRelativePath
} from "./relsParser.js";
import { removeResolvedHeaderFooterParts } from "./removeHeaderFooterParts.js";
import { normalizeRevisionIdsInXmlParts } from "./revisionIdNormalization.js";
import {
  buildPatchedNotePartXml,
  collectChangedNoteParaIds,
  collectParaIds,
  patchNumberingDefinitions,
  spliceXml
} from "./selectiveXmlPatch.js";
import {
  canReplayCommentsPart,
  hasOwnedCommentsPart,
  planCommentParts,
  serializeComments,
  serializeCommentsExtended
} from "./serializer/commentSerializer.js";
import {
  serializeDocument
} from "./serializer/documentSerializer.js";
import { serializeFontTableXml } from "./serializer/fontTableSerializer.js";
import { serializeHeaderFooter } from "./serializer/headerFooterSerializer.js";
import {
  serializeEndnotes,
  serializeFootnotes,
  serializeNewEndnotesPart,
  serializeNewFootnotesPart
} from "./serializer/noteSerializer.js";
import { serializeNumberingXml } from "./serializer/numberingSerializer.js";
import {
  readRootNamespaceBindings,
  serializePartElement
} from "./serializer/partNamespaces.js";
import { serializeSettingsXml } from "./serializer/settingsSerializer.js";
import {
  MODELED_STYLE_ATTRIBUTES,
  MODELED_STYLE_CHILDREN,
  serializeDocumentDefaults,
  serializeLatentStylesAround,
  serializeStyle,
  serializeStylesXml
} from "./serializer/stylesSerializer.js";
import { serializeThemeXml } from "./serializer/themeSerializer.js";
import { updateEvenAndOddHeaders } from "./settingsHeaderFooterUpdate.js";
import { parseSettings } from "./settingsParser.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import { hasCanonicalWordprocessingPrefixes } from "./wordprocessingPrefixes.js";
import {
  findAttributeByNamespaceUri,
  findChild,
  findChildByNamespaceUri,
  findChildrenByNamespaceUri,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  matchesName,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  resolveAttributeNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var DocxPackageFidelityErrorBase = TaggedError("DocxPackageFidelityError");

class DocxPackageFidelityError extends DocxPackageFidelityErrorBase {
  constructor(message) {
    super({ message });
  }
}

class DocxDuplicateSectionCarrierError extends DocxPackageFidelityError {
  paraId;
  carrierIndex;
  duplicatesCarrierIndex;
  constructor(options) {
    super(`Full DOCX repack would add a section: paragraph-level w:sectPr carrier ${options.carrierIndex}` + `${options.paraId === null ? "" : ` (w:paraId ${options.paraId})`}` + ` holds the same section record as carrier ${options.duplicatesCarrierIndex}.`);
    this.name = "DocxDuplicateSectionCarrierError";
    this.paraId = options.paraId;
    this.carrierIndex = options.carrierIndex;
    this.duplicatesCarrierIndex = options.duplicatesCarrierIndex;
  }
}
var relationshipsForSave = (xml, partPath, reservedIds) => {
  const writer = relationshipAppender(xml, reservedIds);
  if (!writer)
    throw new DocxPackageFidelityError(`Cannot append relationships in ${partPath}`);
  return writer;
};
var hasParsedHeaderFooterPart = (doc, ref) => {
  const map = ref.element === "headerReference" ? doc.package.headers : doc.package.footers;
  return map?.has(ref.rId) ?? false;
};
var headerFooterReferenceKey = ({
  element,
  type,
  rId
}) => `${element}:${type}:${rId}`;
var incrementReferenceCount = (counts, key) => {
  counts.set(key, (counts.get(key) ?? 0) + 1);
};
var consumeReferenceCount = (counts, key) => {
  const count = counts.get(key) ?? 0;
  if (count === 0) {
    return false;
  }
  counts.set(key, count - 1);
  return true;
};
var sectionCarrierParagraphs = (doc) => {
  const carriers = [];
  visitBlockTreeRecords(doc.package.document.content, (record) => {
    if (record.type === "paragraph" && record.sectionProperties !== undefined) {
      carriers.push(record);
    }
    return BLOCK_TREE_DESCENT.descend;
  });
  return carriers;
};
var assertSectionCarriersMatchModel = ({
  doc,
  serializedSectionCount
}) => {
  const carriers = sectionCarrierParagraphs(doc);
  const firstHolder = new Map;
  for (const [index, paragraph] of carriers.entries()) {
    const record = paragraph.sectionProperties;
    const duplicates = firstHolder.get(record);
    if (duplicates !== undefined) {
      throw new DocxDuplicateSectionCarrierError({
        paraId: paragraph.paraId ?? null,
        carrierIndex: index,
        duplicatesCarrierIndex: duplicates
      });
    }
    firstHolder.set(record, index);
  }
  const finalSectionProperties = doc.package.document.finalSectionProperties;
  if (finalSectionProperties !== undefined && firstHolder.has(finalSectionProperties)) {
    throw new DocxPackageFidelityError("Full DOCX repack would write the final section record from a paragraph carrier twice.");
  }
  const modelSectionCount = carriers.length + (finalSectionProperties === undefined ? 0 : 1);
  if (serializedSectionCount !== modelSectionCount) {
    throw new DocxPackageFidelityError(`Full DOCX repack would write ${serializedSectionCount} sections where the editor holds ${modelSectionCount}.`);
  }
};
function assertDocumentPackageFidelity({
  originalDocumentFacts,
  serializedDocumentXml,
  doc,
  sectionEndpointRemoval,
  sectionReferenceRemovals = []
}) {
  const serializedDocumentFacts = readDocumentSectionFacts(serializedDocumentXml);
  const originalSectionCount = originalDocumentFacts.sectionCount;
  const serializedSectionCount = serializedDocumentFacts.sectionCount;
  const trackedRemovedSectionCount = sectionEndpointRemoval ? sectionEndpointRemoval.sourceParagraphEndpointCount - sectionEndpointRemoval.expectedParagraphEndpointCount : 0;
  const exactTrackedSectionRemoval = trackedRemovedSectionCount > 0 && originalSectionCount - trackedRemovedSectionCount === serializedSectionCount && serializedSectionCount < originalSectionCount;
  if (serializedSectionCount < originalSectionCount && !exactTrackedSectionRemoval) {
    throw new DocxPackageFidelityError("Full DOCX repack would drop section properties. Use selective patching instead.");
  }
  assertSectionCarriersMatchModel({ doc, serializedSectionCount });
  const serializedReferenceCounts = new Map;
  for (const reference of serializedDocumentFacts.headerFooterReferences) {
    incrementReferenceCount(serializedReferenceCounts, headerFooterReferenceKey(reference));
  }
  const removedReferenceCounts = new Map;
  if (exactTrackedSectionRemoval && sectionEndpointRemoval) {
    for (const {
      part,
      type,
      relationshipId
    } of sectionEndpointRemoval.removedReferences) {
      incrementReferenceCount(removedReferenceCounts, `${part}Reference:${type}:${relationshipId}`);
    }
  }
  const resolvedReferenceCounts = new Map;
  for (const { part, type, relationshipId } of sectionReferenceRemovals) {
    incrementReferenceCount(resolvedReferenceCounts, `${part}Reference:${type}:${relationshipId}`);
  }
  for (const [key, count] of resolvedReferenceCounts) {
    removedReferenceCounts.set(key, Math.max(count, removedReferenceCounts.get(key) ?? 0));
  }
  const missingRefs = [];
  for (const reference of originalDocumentFacts.headerFooterReferences) {
    if (!hasParsedHeaderFooterPart(doc, reference)) {
      continue;
    }
    const key = headerFooterReferenceKey(reference);
    if (consumeReferenceCount(serializedReferenceCounts, key) || consumeReferenceCount(removedReferenceCounts, key)) {
      continue;
    }
    missingRefs.push(reference);
  }
  if (missingRefs.length > 0) {
    throw new DocxPackageFidelityError("Full DOCX repack would drop header/footer references. Use selective patching instead.");
  }
}
async function serializeCommentsToZip(doc, zip, compressionLevel) {
  const comments = doc.package.document.comments ?? [];
  const sourceCommentsFile = findZipEntryCaseInsensitive(zip, "word/comments.xml");
  const sourceCommentsXml = sourceCommentsFile ? await sourceCommentsFile.text() : undefined;
  if (sourceCommentsXml !== undefined && canReplayCommentsPart(doc, sourceCommentsXml))
    return;
  if (comments.length === 0) {
    const ownsCommentsPart = hasOwnedCommentsPart(doc);
    if (sourceCommentsXml === undefined ? !ownsCommentsPart : !hasCommentEntries(sourceCommentsXml)) {
      return;
    }
  }
  const plan = planCommentParts(comments);
  const commentsXml = serializeComments(plan, sourceCommentsXml === undefined ? undefined : readRootNamespaceBindings(sourceCommentsXml));
  const path = sourceCommentsFile?.path ?? "word/comments.xml";
  zip.set(path, commentsXml, { level: compressionLevel });
  await registerCommentPart({ kind: "comments", path }, zip, compressionLevel);
  await syncCommentsExtendedPart(plan, zip, compressionLevel);
}
var hasCommentEntries = (xml) => {
  const root = parseXml(xml);
  const comments = findChild(root, "w", "comments") ?? root;
  return getChildElements(comments).some((element) => matchesName(element, "w", "comment"));
};
async function syncCommentsExtendedPart(plan, zip, compressionLevel) {
  const xml = serializeCommentsExtended(plan);
  const existing = findZipEntryCaseInsensitive(zip, COMMENTS_EXTENDED_PART_LOWER);
  if (!xml) {
    if (!existing) {
      return;
    }
    zip.delete(existing.path);
    const removed = { kind: "commentsExtended", path: existing.path };
    await transformPackagingFile(zip, "[Content_Types].xml", (contentTypesXml) => replaceContentTypePart(contentTypesXml, {
      partName: `/${removed.path}`,
      contentType: undefined
    }), compressionLevel);
    await transformPackagingFile(zip, COMMENTS_RELS_PART, (relsXml) => withoutPartRelationship(relsXml, commentPartRelationship(removed)), compressionLevel);
    return;
  }
  const path = existing?.path ?? COMMENTS_EXTENDED_PART;
  zip.set(path, xml, { level: compressionLevel });
  await registerCommentPart({ kind: "commentsExtended", path }, zip, compressionLevel);
}
async function registerCommentPart(part, zip, compressionLevel) {
  await transformPackagingFile(zip, "[Content_Types].xml", (contentTypesXml) => withCommentPartContentType(contentTypesXml, part), compressionLevel);
  await transformPackagingFile(zip, COMMENTS_RELS_PART, (relsXml) => withCommentPartRelationship(relsXml, part), compressionLevel);
}
async function transformPackagingFile(zip, path, transform, compressionLevel) {
  const file = zip.entry(path);
  if (!file && !path.endsWith(".rels")) {
    return;
  }
  const xml = file ? await file.text() : await readRelsOrStub(zip, path);
  const next = transform(xml);
  if (next !== xml) {
    zip.set(path, next, { level: compressionLevel });
  }
}
function findZipEntryCaseInsensitive(zip, lowerPath) {
  const direct = zip.entry(lowerPath);
  if (direct) {
    return direct;
  }
  for (const file of zip.entries()) {
    const { path } = file;
    if (path.toLowerCase() === lowerPath) {
      return file;
    }
  }
  return null;
}
function headerFooterFilename(target) {
  return target.startsWith("/") ? target.slice(1) : `word/${target}`;
}
function headerFooterRelsPath(target) {
  const partPath = headerFooterFilename(target);
  const lastSlash = partPath.lastIndexOf("/");
  const directory = lastSlash === -1 ? "" : partPath.slice(0, lastSlash);
  const name = lastSlash === -1 ? partPath : partPath.slice(lastSlash + 1);
  return `${directory ? `${directory}/` : ""}_rels/${name}.rels`;
}
function collectDocxParts(doc, zip) {
  const parts = [
    {
      relsPath: "word/_rels/document.xml.rels",
      blocks: doc.package.document.content
    }
  ];
  const rels = doc.package.relationships;
  const addHeaderFooterParts = (map, type) => {
    if (!map || !rels) {
      return;
    }
    for (const [rId, headerFooter] of map.entries()) {
      const rel = rels.get(rId);
      if (!rel || rel.type !== type || !rel.target) {
        continue;
      }
      const relationships = doc.package.annotationRelationships?.get(headerFooterRelationshipsKey(type === RELATIONSHIP_TYPES.header ? "header" : "footer", rId));
      parts.push({
        relsPath: headerFooterRelsPath(rel.target),
        blocks: headerFooter.content,
        ...relationships === undefined ? {} : { relationships }
      });
    }
  };
  addHeaderFooterParts(doc.package.headers, RELATIONSHIP_TYPES.header);
  addHeaderFooterParts(doc.package.footers, RELATIONSHIP_TYPES.footer);
  const addNoteParts = (notes, conventionalLowerPath) => {
    if (!notes || notes.length === 0) {
      return;
    }
    const partPath = findNotePartEntry(zip, conventionalLowerPath)?.path ?? conventionalLowerPath;
    const relationships = doc.package.annotationRelationships?.get(conventionalLowerPath.slice("word/".length, -".xml".length));
    parts.push({
      relsPath: notePartRelsPath(partPath),
      blocks: notes.flatMap((note) => note.content),
      ...relationships === undefined ? {} : { relationships }
    });
  };
  addNoteParts(doc.package.footnotes, "word/footnotes.xml");
  addNoteParts(doc.package.endnotes, "word/endnotes.xml");
  addNoteParts(doc.package.document.comments, "word/comments.xml");
  return parts;
}
async function readRelsOrStub(zip, relsPath) {
  const file = zip.entry(relsPath);
  return file ? await file.text() : EMPTY_RELS_XML;
}
function findMaxImageNum(zip) {
  let maxImageNum = 0;
  for (const relativePath of zip.paths()) {
    const m = /^word\/media\/image(?<num>\d+)\./u.exec(relativePath);
    if (m) {
      const num = Number.parseInt(m.groups["num"], 10);
      if (num > maxImageNum) {
        maxImageNum = num;
      }
    }
  }
  return maxImageNum;
}
async function registerImageExtensions(zip, extensions, compressionLevel) {
  if (extensions.size === 0) {
    return;
  }
  const ctFile = zip.entry("[Content_Types].xml");
  if (!ctFile) {
    return;
  }
  let ctXml = await ctFile.text();
  let changed = false;
  for (const ext of extensions) {
    if (ctXml.includes(`Extension="${ext}"`)) {
      continue;
    }
    const contentType = getContentTypeForExtension(ext, "");
    ctXml = ctXml.replace("</Types>", `<Default Extension="${ext}" ContentType="${contentType}"/></Types>`);
    changed = true;
  }
  if (!changed) {
    return;
  }
  zip.set("[Content_Types].xml", ctXml, { level: compressionLevel });
}
function collectNewImages(blocks) {
  const images = [];
  const collectFromRun = (run) => {
    for (const c of run.content) {
      if (isNewDataUrlDrawing(c)) {
        images.push(c);
      }
    }
  };
  for (const block of blocks) {
    if (block.type === "paragraph") {
      for (const item of block.content) {
        if (item.type === "run") {
          collectFromRun(item);
        } else if (item.type === "insertion" || item.type === "deletion" || item.type === "moveFrom" || item.type === "moveTo") {
          for (const sub of item.content) {
            if (sub.type === "run") {
              collectFromRun(sub);
            }
          }
        }
      }
    } else if (block.type === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          images.push(...collectNewImages(cell.content));
        }
      }
    } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      images.push(...collectNewImages(block.content));
    }
  }
  return images;
}
function decodeDataUrl(dataUrl) {
  const match = /^data:(?<mime>[^;,]+)(?<parameters>(?:;[^,]*)?),(?<data>[\s\S]*)$/u.exec(dataUrl);
  if (!match) {
    panic("Invalid data URL");
  }
  const payload = match.groups["data"];
  const parameters = match.groups["parameters"];
  let bytes;
  const isBase64 = parameters.split(";").some((parameter) => parameter.toLowerCase() === "base64");
  if (isBase64) {
    bytes = base64ToBytes(payload);
  } else {
    bytes = encodeUtf8(decodeURIComponent(payload));
  }
  return {
    data: bytes.slice().buffer,
    extension: imageExtensionOf(match.groups["mime"]) ?? "png"
  };
}
async function processNewImages(parts, zip, compressionLevel) {
  let maxImageNum = findMaxImageNum(zip);
  const extensionsAdded = new Set;
  for (const { relsPath, blocks } of parts) {
    const newImages = collectNewImages(blocks);
    if (newImages.length === 0) {
      continue;
    }
    const relsXml = await readRelsOrStub(zip, relsPath);
    const writer = relationshipsForSave(relsXml, relsPath);
    const relEntries = [];
    const partPath = relsPath.replace("/_rels/", "/").replace(/\.rels$/u, "");
    for (const drawing of newImages) {
      const { image } = drawing;
      if (!image.src) {
        continue;
      }
      const { data, extension } = decodeDataUrl(image.src);
      maxImageNum++;
      const mediaFilename = `image${maxImageNum}.${extension}`;
      const mediaPath = `word/media/${mediaFilename}`;
      const newRId = writer.nextId();
      zip.set(mediaPath, new Uint8Array(data), { level: compressionLevel });
      relEntries.push({
        id: newRId,
        type: RELATIONSHIP_TYPES.image,
        target: relativeTarget(partPath, mediaPath)
      });
      extensionsAdded.add(extension);
      if (drawing.rawXml) {
        drawing.rawXml = rebindDrawingImageRelationship({
          xml: drawing.rawXml,
          previousId: image.rId ?? "",
          nextId: newRId
        }) ?? panic("A detached drawing lost its embedded image relationship");
      }
      image.rId = newRId;
    }
    if (relEntries.length > 0) {
      const updatedRelsXml = writer.withEntries(relEntries);
      zip.set(relsPath, updatedRelsXml, { level: compressionLevel });
    }
  }
  await registerImageExtensions(zip, extensionsAdded, compressionLevel);
}
var materializeEmbeddedMedia = async ({
  document,
  zip,
  compressionLevel
}) => {
  const extensions = new Set;
  for (const media of document.package.media?.values() ?? []) {
    if (findZipEntryCaseInsensitive(zip, media.path.toLowerCase()))
      continue;
    if (isUnsafePackagePath(media.path) || !media.path.startsWith("word/media/"))
      panic("Detached media has an invalid package path");
    const extension = media.path.split(".").at(-1)?.toLowerCase();
    if (!extension || !/^[a-z0-9]+$/u.test(extension))
      panic("Embedded media has an invalid extension");
    zip.set(media.path, new Uint8Array(media.data), {
      level: compressionLevel
    });
    extensions.add(extension);
  }
  await registerImageExtensions(zip, extensions, compressionLevel);
};
var CanonicalImageRelationshipRefusalErrorBase = TaggedError("CanonicalImageRelationshipRefusalError");

class CanonicalImageRelationshipRefusalError extends CanonicalImageRelationshipRefusalErrorBase {
}
var publishCanonicalMediaReplacements = async ({
  document,
  zip,
  compressionLevel
}) => {
  const baseline = getDocumentSourceBaseline(document);
  if (baseline.type !== "captured")
    return;
  const contentTypes = [];
  let targets;
  const relationshipTargets = async () => {
    const found = new Set;
    for (const entry of zip.entries()) {
      if (!entry.path.toLowerCase().endsWith(".rels"))
        continue;
      const xml = await entry.text();
      for (const relationship of parseRelationships(xml).values())
        if (relationship.targetMode !== "External")
          found.add(resolveRelativePath(entry.path, relationship.target).toLowerCase());
    }
    return found;
  };
  for (const [path, source] of baseline.resourceMedia) {
    if (!path.startsWith("word/media/"))
      continue;
    const current = document.package.media?.get(path);
    const entry = findZipEntryCaseInsensitive(zip, path.toLowerCase());
    if (!entry)
      continue;
    if (current === undefined) {
      targets ??= await relationshipTargets();
      if (targets.has(path.toLowerCase()))
        continue;
      zip.delete(entry.path);
      contentTypes.push({ partName: `/${entry.path}`, contentType: undefined });
      continue;
    }
    const sourceBytes = new Uint8Array(source.data);
    const currentBytes = new Uint8Array(current.data);
    if (source.mimeType === current.mimeType && sourceBytes.length === currentBytes.length && sourceBytes.every((byte, index) => byte === currentBytes[index]))
      continue;
    zip.set(entry.path, currentBytes, { level: compressionLevel });
    if (source.mimeType !== current.mimeType)
      contentTypes.push({
        partName: `/${entry.path}`,
        contentType: current.mimeType
      });
  }
  if (contentTypes.length === 0)
    return;
  const registry = zip.entry("[Content_Types].xml");
  if (!registry)
    throw new DocxPackageFidelityError("Cannot record replaced media: the DOCX package is missing content types");
  let xml = await registry.text();
  for (const part of contentTypes)
    xml = replaceContentTypePart(xml, part);
  zip.set(registry.path, xml, { level: compressionLevel });
};
var publishCanonicalImageResources = async ({
  document,
  zip,
  compressionLevel,
  rebind
}) => {
  const rebindingParts = [];
  await publishCanonicalMediaReplacements({ document, zip, compressionLevel });
  const baseline = getDocumentSourceBaseline(document);
  for (const { relsPath, blocks, relationships: modelled } of collectDocxParts(document, zip)) {
    const images = [];
    visitBlockTreeRecords(blocks, (record) => {
      if (record.type !== "paragraph")
        return BLOCK_TREE_DESCENT.descend;
      visitParagraphRuns(record, (run) => {
        for (const content of run.content) {
          if (content.type === "drawing" && content.image.rId !== undefined)
            images.push(content.image);
        }
      });
      return BLOCK_TREE_DESCENT.descend;
    });
    if (images.length === 0)
      continue;
    const xml = await readRelsOrStub(zip, relsPath);
    const local = parseRelationships(xml);
    const partPath = relsPath.replace("/_rels/", "/").replace(/\.rels$/u, "");
    const additions = [];
    const rebound = new Map;
    for (const image of images) {
      const rootId = image.rId;
      if (rootId === undefined)
        continue;
      const reboundId = rebound.get(rootId);
      if (reboundId !== undefined) {
        image.rId = reboundId;
        continue;
      }
      let id = rootId;
      const refuse = (reason, message) => {
        throw new CanonicalImageRelationshipRefusalError({
          message,
          part: relsPath,
          relationshipId: id,
          reason
        });
      };
      let source = local.get(id);
      const placed = source === undefined && modelled?.get(id)?.type === RELATIONSHIP_TYPES.image ? modelled.get(id) : undefined;
      const allocated = document.package.relationships?.get(id);
      const allocatedMediaPath = allocated?.targetMode === "External" || allocated?.type !== RELATIONSHIP_TYPES.image ? undefined : resolveRelativePath("word/_rels/document.xml.rels", allocated.target);
      const allocatedMedia = allocatedMediaPath === undefined ? undefined : document.package.media?.get(allocatedMediaPath);
      const newlyAllocated = allocated?.type === RELATIONSHIP_TYPES.image && (baseline.type !== "captured" || canonicalJson(allocated) !== canonicalJson(baseline.resourceRelationships?.get(id)));
      const identifiesAllocated = relsPath === "word/_rels/document.xml.rels" || newlyAllocated || source === undefined && image.src !== undefined && (allocated?.targetMode === "External" ? image.src === allocated.target : image.src === allocatedMedia?.dataUrl);
      const desired = placed ?? (identifiesAllocated ? allocated : source);
      if (desired?.type !== RELATIONSHIP_TYPES.image)
        return refuse("unresolved", "A canonical inline picture has no owning image relationship.");
      const desiredRelsPath = desired === allocated && placed === undefined ? "word/_rels/document.xml.rels" : relsPath;
      const absolute = desired.targetMode === "External" ? undefined : resolveRelativePath(desiredRelsPath, desired.target);
      if (desired.targetMode === "External" && !isAllowedExternalWatermarkImageUrl(desired.target))
        return refuse("unsafeTarget", "A canonical inline picture has an unsafe external target.");
      if (absolute !== undefined && isUnsafePackagePath(absolute))
        return refuse("unsafeTarget", "A canonical inline picture has an unsafe media target.");
      if (source) {
        const sourceAbsolute = source.targetMode === "External" ? undefined : resolveRelativePath(relsPath, source.target);
        if (source.type !== RELATIONSHIP_TYPES.image || source.targetMode === "External" !== (desired.targetMode === "External") || (absolute === undefined ? source.target !== desired.target : sourceAbsolute !== absolute)) {
          if (desired !== allocated || relsPath === "word/_rels/document.xml.rels")
            return refuse("conflict", "A canonical inline picture relationship conflicts with its owning source binding.");
          if (!rebind) {
            if (!rebindingParts.includes(partPath))
              rebindingParts.push(partPath);
            continue;
          }
          let index = 1;
          while (local.has(`rId${index}`))
            index += 1;
          id = mintRelationshipId(index);
          rebound.set(rootId, id);
          image.rId = id;
          source = undefined;
        }
      }
      if (absolute !== undefined && !findZipEntryCaseInsensitive(zip, absolute.toLowerCase())) {
        const media = document.package.media?.get(absolute);
        if (!media && desired === source)
          continue;
        if (!media)
          return refuse("missingMedia", "A canonical inline picture is missing its media bytes.");
        if (isUnsafePackagePath(media.path) || media.path !== absolute)
          return refuse("unsafeTarget", "A canonical inline picture media path does not match its relationship.");
        zip.set(absolute, new Uint8Array(media.data), {
          level: compressionLevel
        });
        const extension = absolute.split(".").at(-1)?.toLowerCase();
        if (!extension || !/^[a-z0-9]+$/u.test(extension))
          return refuse("unsafeTarget", "A canonical inline picture media extension is invalid.");
        await registerImageExtensions(zip, new Set([extension]), compressionLevel);
      }
      if (source)
        continue;
      const target = absolute === undefined ? desired.target : relativeTarget(partPath, absolute);
      const entry = {
        id,
        type: RELATIONSHIP_TYPES.image,
        target,
        ...desired.targetMode === "External" ? { targetMode: "External" } : {}
      };
      additions.push(entry);
      local.set(id, entry);
    }
    if (additions.length > 0) {
      const writer = relationshipsForSave(xml, relsPath);
      const strict = getChildElements(writer.root).some((element) => getAttribute(element, null, "Type")?.startsWith("http://purl.oclc.org/ooxml/officeDocument/relationships/"));
      if (strict) {
        for (const entry of additions) {
          entry.type = "http://purl.oclc.org/ooxml/officeDocument/relationships/image";
        }
      }
      zip.set(relsPath, writer.withEntries(additions), {
        level: compressionLevel
      });
    }
  }
  return rebindingParts;
};
var collectExternalHyperlinkResources = (blocks) => {
  const resources = [];
  visitBlockTreeRecords(blocks, (record) => {
    if (record.type !== "paragraph")
      return BLOCK_TREE_DESCENT.descend;
    visitInlineContentSlots(record, ({ item }) => {
      if (item.type === "hyperlink" && item.href && !item.anchor) {
        resources.push({ type: "text", hyperlink: item });
      }
    });
    visitParagraphRuns(record, (run) => {
      for (const drawing of run.content) {
        if (drawing.type === "drawing" && drawing.rawXmlMode === undefined && drawing.image.hlinkHref) {
          resources.push({ type: "drawing", image: drawing.image, drawing });
        }
      }
    });
    return BLOCK_TREE_DESCENT.descend;
  });
  return resources;
};
var externalHyperlinkTarget = (resource) => {
  switch (resource.type) {
    case "text":
      return { id: resource.hyperlink.rId, href: resource.hyperlink.href };
    case "drawing":
      return { id: resource.image.hlinkRId, href: resource.image.hlinkHref };
    default: {
      const unreachable = resource;
      return unreachable;
    }
  }
};
function collectHyperlinksWithoutRId(blocks) {
  return collectExternalHyperlinkResources(blocks).flatMap((resource) => resource.type === "text" && !resource.hyperlink.rId ? [resource.hyperlink] : []);
}
var hasUnmaterializedInlineResources = (blocks) => collectNewImages(blocks).length > 0 || collectExternalHyperlinkResources(blocks).some((resource) => externalHyperlinkTarget(resource).id === undefined);
var matchesExternalHyperlink = (relation, href) => relation?.type === RELATIONSHIP_TYPES.hyperlink && relation.targetMode === "External" && relation.target === href;
var hasUnmaterializedHyperlinkBindings = async (document, zip) => {
  for (const { blocks, relsPath } of collectDocxParts(document, zip)) {
    const resources = collectExternalHyperlinkResources(blocks);
    if (resources.length === 0)
      continue;
    const relationships = parseRelationships(await readRelsOrStub(zip, relsPath));
    for (const resource of resources) {
      const { id, href } = externalHyperlinkTarget(resource);
      if (href && (id === undefined || !matchesExternalHyperlink(relationships.get(id), href)))
        return true;
    }
  }
  return false;
};
var rebindCapturedDrawingLink = ({
  xml,
  previousId,
  nextId
}) => {
  const parsed = Result.try({
    try: () => parseXml(xml, OOXML_NAMESPACE_SCOPE),
    catch: () => new DocxPackageFidelityError("Cannot rebind invalid captured drawing hyperlink XML.")
  });
  if (parsed.isErr())
    throw parsed.error;
  let rebound = 0;
  const visit = (element) => {
    const attribute = findAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "id");
    if (attribute?.value === previousId && element.attributes !== undefined) {
      element.attributes[attribute.name] = nextId;
      rebound += 1;
    }
    for (const child of element.elements ?? [])
      visit(child);
  };
  visit(parsed.value);
  if (rebound !== 1)
    throw new DocxPackageFidelityError("Captured drawing hyperlink must own exactly one click relationship.");
  return (parsed.value.elements ?? []).map(captureVerbatimXml).join("");
};
async function processNewHyperlinks(parts, zip, compressionLevel) {
  for (const { relsPath, blocks } of parts) {
    const resources = collectExternalHyperlinkResources(blocks);
    if (resources.length === 0)
      continue;
    const relsXml = await readRelsOrStub(zip, relsPath);
    const writer = relationshipsForSave(relsXml, relsPath);
    const relationships = relationshipsFromRoot(writer.root);
    const strictRelationshipNamespace = "http://purl.oclc.org/ooxml/officeDocument/relationships";
    const relationshipType = getChildElements(writer.root).some((child) => getAttribute(child, null, "Type")?.startsWith(`${strictRelationshipNamespace}/`)) ? `${strictRelationshipNamespace}/hyperlink` : RELATIONSHIP_TYPES.hyperlink;
    const byTarget = new Map;
    for (const relation of relationships.values()) {
      if (relation.type === RELATIONSHIP_TYPES.hyperlink && relation.targetMode === "External" && !byTarget.has(relation.target)) {
        byTarget.set(relation.target, relation.id);
      }
    }
    const relEntries = [];
    for (const resource of resources) {
      const { id, href } = externalHyperlinkTarget(resource);
      if (!href || id !== undefined && matchesExternalHyperlink(relationships.get(id), href))
        continue;
      let nextId = byTarget.get(href);
      if (nextId === undefined) {
        if (id !== undefined && !relationships.has(id))
          nextId = id;
        else {
          do {
            nextId = writer.nextId();
          } while (relationships.has(nextId));
        }
        relationships.set(nextId, {
          id: nextId,
          type: RELATIONSHIP_TYPES.hyperlink,
          target: href,
          targetMode: "External"
        });
        byTarget.set(href, nextId);
        relEntries.push({
          id: nextId,
          type: relationshipType,
          target: href,
          targetMode: "External"
        });
      }
      switch (resource.type) {
        case "text":
          resource.hyperlink.rId = nextId;
          break;
        case "drawing": {
          const source = resource.image.hlinkClickSource;
          if (source !== undefined && source.rId === id && id !== undefined) {
            resource.image.hlinkClickSource = {
              xml: rebindCapturedDrawingLink({
                xml: source.xml,
                previousId: id,
                nextId
              }),
              rId: nextId
            };
          }
          resource.image.hlinkRId = nextId;
          delete resource.drawing.rawXml;
          delete resource.drawing.rawImageFingerprint;
          break;
        }
        default: {
          const unreachable = resource;
          panic(`Unsupported hyperlink resource ${JSON.stringify(unreachable)}`);
        }
      }
    }
    if (relEntries.length > 0) {
      zip.set(relsPath, writer.withEntries(relEntries), {
        level: compressionLevel
      });
    }
  }
}
var normalizePackageIdsInZip = async (zip, compressionLevel) => {
  const xmlParts = new Map;
  for (const file of zip.entries()) {
    const { path } = file;
    if (path.startsWith("word/") && path.endsWith(".xml")) {
      const xml = await file.text();
      assertValidOoxmlNumericIds(xml, path);
      xmlParts.set(path, xml);
    }
  }
  const normalizedParts = normalizeParaIdRangeInXmlParts(normalizeRevisionIdsInXmlParts(xmlParts));
  for (const [path, xml] of await withParagraphIds(zip, normalizedParts))
    normalizedParts.set(path, xml);
  for (const [path, xml] of normalizedParts) {
    if (xml !== xmlParts.get(path)) {
      assertValidOoxmlNumericIds(xml, path);
      zip.set(path, xml, { level: compressionLevel });
    }
  }
};
var withParagraphIds = async (zip, parts) => {
  const entries = zip.paths();
  if (isDigitallySignedPackage(entries))
    return new Map;
  try {
    const plan = await planParaIdsReading({
      entries,
      read: async (name) => {
        const known = parts.get(name);
        if (known !== undefined)
          return known;
        return await zip.entry(name)?.text() ?? null;
      }
    });
    return plan.updates;
  } catch (error) {
    if (error instanceof EnsureParaIdsError || error instanceof ZipError)
      return new Map;
    throw error;
  }
};
var EXTENDED_PROPERTIES_PATH = "docProps/app.xml";
var readOptionalDocPropsXml = async (zip, path) => {
  const entry = zip.entry(path);
  if (!entry) {
    return;
  }
  const read = await Result.tryPromise({
    try: async () => await entry.bytes(),
    catch: (cause) => cause
  });
  if (Result.isError(read)) {
    if (read.error instanceof ZipError && read.error.reason === "corrupt-entry") {
      return;
    }
    throw read.error;
  }
  const xml = decodePartText(read.value, { byteOrderMark: "drop" });
  const preflight = Result.try({
    try: () => assertXmlResourceLimits({ xml, partPath: path }),
    catch: (cause) => cause
  });
  if (Result.isError(preflight)) {
    if (preflight.error instanceof XmlResourceLimitError && preflight.error.limit === "syntax") {
      return;
    }
    throw preflight.error;
  }
  if (parseStreamingXml(xml).status !== "parsed") {
    return;
  }
  return xml;
};
var normalizeAppVersionInZip = async (zip, compressionLevel) => {
  const xml = await readOptionalDocPropsXml(zip, EXTENDED_PROPERTIES_PATH);
  if (xml === undefined) {
    return;
  }
  const normalized = normalizeAppVersionInExtendedProperties(xml);
  if (normalized !== xml) {
    zip.set(EXTENDED_PROPERTIES_PATH, normalized, { level: compressionLevel });
  }
};
var normalizePackageOnSave = async (zip, compressionLevel) => {
  await normalizePackageIdsInZip(zip, compressionLevel);
  await normalizeAppVersionInZip(zip, compressionLevel);
};
var generateDocxZip = async (zip, compressionLevel, source) => {
  await reconcilePackageReferences(zip, compressionLevel, source);
  await normalizePackageOnSave(zip, compressionLevel);
  return zip.generate({ level: compressionLevel }).then((bytes) => bytes.buffer);
};
var sourceDocumentSectionFacts = new WeakMap;
var originalDocumentPart = (buffer, xml) => {
  if (xml === undefined) {
    return;
  }
  return {
    xml,
    sectionFacts: () => {
      const cached = sourceDocumentSectionFacts.get(buffer);
      if (cached?.xml === xml) {
        return cached.facts;
      }
      const facts = readDocumentSectionFacts(xml);
      sourceDocumentSectionFacts.set(buffer, { xml, facts });
      return facts;
    }
  };
};
var parsedZipSources = new WeakMap;
var loadParsedZipSource = async (document, buffer) => {
  const cached = parsedZipSources.get(document);
  if (cached?.buffer === buffer) {
    return cached;
  }
  const zip = await readPackageForSave(buffer);
  removeUnsafeEntries(zip);
  const [documentXml, corePropertiesXml] = await Promise.all([
    zip.entry("word/document.xml")?.text(),
    readOptionalDocPropsXml(zip, "docProps/core.xml")
  ]);
  const source = {
    buffer,
    zip,
    document: originalDocumentPart(buffer, documentXml),
    corePropertiesXml
  };
  parsedZipSources.set(document, source);
  return source;
};
var cloneDocxZip = (source) => source.clone();
var normalizeExportDrawingIds = ({
  package: docxPackage
}) => {
  normalizeDrawingIds({
    documentBody: docxPackage.document,
    ...docxPackage.headers !== undefined ? { headers: docxPackage.headers } : {},
    ...docxPackage.footers !== undefined ? { footers: docxPackage.footers } : {},
    ...docxPackage.footnotes !== undefined ? { footnotes: docxPackage.footnotes } : {},
    ...docxPackage.endnotes !== undefined ? { endnotes: docxPackage.endnotes } : {}
  });
};
var cloneExportDocument = (sourceDocument) => {
  const { originalBuffer, ...graph } = sourceDocument;
  const document = cloneDocumentWithParagraphPropertySources(graph);
  if (originalBuffer !== undefined)
    document.originalBuffer = originalBuffer;
  copyDocumentParagraphPropertySourceContract(document, sourceDocument);
  return document;
};
var finishRepack = async ({
  document: sourceDocument,
  originalZip,
  outputZip,
  originalDocument,
  originalCorePropertiesXml,
  compressionLevel,
  updateModifiedDate,
  modifiedBy,
  changedNoteParaIds,
  onDiagnostic,
  bodyAuthority,
  sectionEndpointRemoval,
  sectionReferenceRemovals
}) => {
  const document = await materializeNewHeaderFooterParts(cloneExportDocument(sourceDocument), outputZip, compressionLevel);
  await materializeEmbeddedMedia({
    document,
    zip: outputZip,
    compressionLevel
  });
  await publishCopiedPackageParts({
    document,
    zip: outputZip,
    compressionLevel
  });
  if (bodyAuthority === "canonical")
    await publishCanonicalImageResources({
      document,
      zip: outputZip,
      compressionLevel,
      rebind: true
    });
  const parts = collectDocxParts(document, outputZip);
  normalizeExportDrawingIds(document);
  await processNewImages(parts, outputZip, compressionLevel);
  await processNewHyperlinks(parts, outputZip, compressionLevel);
  assertValidFolioDocumentModel(document, "Cannot repack invalid DOCX document model");
  applyReplyThreadMarkers(document);
  const documentXml = serializeDocument(document, originalDocument === undefined ? undefined : readRootNamespaceBindings(originalDocument.xml), { xml: originalDocument?.xml, onDiagnostic, bodyAuthority });
  if (originalDocument?.xml) {
    assertDocumentPackageFidelity({
      originalDocumentFacts: originalDocument.sectionFacts(),
      serializedDocumentXml: documentXml,
      doc: document,
      ...sectionEndpointRemoval !== undefined && { sectionEndpointRemoval },
      ...sectionReferenceRemovals !== undefined && {
        sectionReferenceRemovals
      }
    });
  }
  await removeResolvedHeaderFooterParts({
    document,
    zip: outputZip,
    removedReferences: [
      ...sectionReferenceRemovals ?? [],
      ...sectionEndpointRemoval?.removedReferences ?? []
    ],
    compressionLevel
  });
  outputZip.set("word/document.xml", documentXml, { level: compressionLevel });
  await rebindWatermarkRelIds({
    document,
    zip: outputZip,
    compressionLevel,
    bodyAuthority
  });
  await serializeHeadersFootersToZip({
    doc: document,
    zip: outputZip,
    compressionLevel,
    onDiagnostic
  });
  await serializeNotesToZip({
    doc: document,
    originalZip,
    newZip: outputZip,
    compressionLevel,
    changedNoteParaIds
  });
  await serializeNumberingIntoZip(document, originalZip, outputZip, compressionLevel);
  await serializeStylesIntoZip({
    doc: document,
    originalZip,
    newZip: outputZip,
    compressionLevel,
    bodyAuthority
  });
  await serializeHeaderFooterSettingsIntoZip(document, outputZip, compressionLevel);
  await serializeCommentsToZip(document, outputZip, compressionLevel);
  if (updateModifiedDate && originalCorePropertiesXml) {
    const updatedCoreProperties = updateCoreProperties(originalCorePropertiesXml, {
      updateModifiedDate,
      ...modifiedBy !== undefined ? { modifiedBy } : {}
    });
    if (updatedCoreProperties !== originalCorePropertiesXml) {
      outputZip.set("docProps/core.xml", updatedCoreProperties, {
        level: compressionLevel
      });
    }
  }
  return generateDocxZip(outputZip, compressionLevel, originalZip);
};
async function repackDocxWithSectionEndpointRemoval({
  document: doc,
  options,
  sectionEndpointRemoval,
  sectionReferenceRemovals
}) {
  if (!doc.originalBuffer) {
    panic("Cannot repack document: no original buffer for round-trip. " + "Use createDocx() for new documents.");
  }
  const {
    compressionLevel = 6,
    updateModifiedDate = true,
    modifiedBy,
    changedNoteParaIds
  } = options;
  const exportDocument = withoutExhaustedComments(withoutOrphanCommentRanges(doc));
  const originalZip = await readPackageForSave(doc.originalBuffer);
  const [originalDocumentXml, originalCorePropertiesXml] = await Promise.all([
    originalZip.entry("word/document.xml")?.text(),
    readOptionalDocPropsXml(originalZip, "docProps/core.xml")
  ]);
  removeUnsafeEntries(originalZip);
  const newZip = cloneDocxZip(originalZip);
  return finishRepack({
    document: exportDocument,
    originalZip,
    outputZip: newZip,
    originalDocument: originalDocumentPart(doc.originalBuffer, originalDocumentXml),
    originalCorePropertiesXml,
    compressionLevel,
    updateModifiedDate,
    onDiagnostic: options.onDiagnostic,
    bodyAuthority: options.bodyAuthority,
    ...modifiedBy !== undefined ? { modifiedBy } : {},
    ...changedNoteParaIds !== undefined ? { changedNoteParaIds } : {},
    ...sectionEndpointRemoval !== undefined ? { sectionEndpointRemoval } : {},
    ...sectionReferenceRemovals !== undefined ? { sectionReferenceRemovals } : {}
  });
}
function repackDocx(doc, options = {}) {
  const sectionEndpointRemoval = consumeTrackedSectionEndpointRemoval(doc);
  const sectionReferenceRemovals = consumeSectionReferenceResolution(doc);
  return repackDocxWithSectionEndpointRemoval({
    document: doc,
    options,
    ...sectionEndpointRemoval ? { sectionEndpointRemoval } : {},
    sectionReferenceRemovals
  });
}
async function repackDocxFromRaw(doc, rawContent, options = {}) {
  const {
    compressionLevel = 6,
    updateModifiedDate = true,
    modifiedBy,
    changedNoteParaIds
  } = options;
  let exportDocument = withoutExhaustedComments(withoutOrphanCommentRanges(cloneExportDocument(doc)));
  const newZip = rawContent.originalZip.clone();
  for (const path of newZip.paths()) {
    if (isUnsafePackagePath(path)) {
      newZip.delete(path);
    }
  }
  exportDocument = await materializeNewHeaderFooterParts(exportDocument, newZip, compressionLevel);
  await materializeEmbeddedMedia({
    document: exportDocument,
    zip: newZip,
    compressionLevel
  });
  if (options.bodyAuthority === "canonical")
    await publishCanonicalImageResources({
      document: exportDocument,
      zip: newZip,
      compressionLevel,
      rebind: true
    });
  const parts = collectDocxParts(exportDocument, newZip);
  normalizeExportDrawingIds(exportDocument);
  await processNewImages(parts, newZip, compressionLevel);
  await processNewHyperlinks(parts, newZip, compressionLevel);
  assertValidFolioDocumentModel(exportDocument, "Cannot repack invalid DOCX document model");
  applyReplyThreadMarkers(exportDocument);
  const documentXml = serializeDocument(exportDocument, rawContent.documentXml ? readRootNamespaceBindings(rawContent.documentXml) : undefined, {
    xml: rawContent.documentXml ?? undefined,
    onDiagnostic: options.onDiagnostic,
    bodyAuthority: options.bodyAuthority
  });
  if (rawContent.documentXml) {
    assertDocumentPackageFidelity({
      originalDocumentFacts: readDocumentSectionFacts(rawContent.documentXml),
      serializedDocumentXml: documentXml,
      doc: exportDocument
    });
  }
  newZip.set("word/document.xml", documentXml, { level: compressionLevel });
  await rebindWatermarkRelIds({
    document: exportDocument,
    zip: newZip,
    compressionLevel,
    bodyAuthority: options.bodyAuthority
  });
  await serializeHeadersFootersToZip({
    doc: exportDocument,
    zip: newZip,
    compressionLevel,
    onDiagnostic: options.onDiagnostic
  });
  await serializeHeaderFooterSettingsIntoZip(exportDocument, newZip, compressionLevel);
  await serializeNotesToZip({
    doc: exportDocument,
    originalZip: rawContent.originalZip,
    newZip,
    compressionLevel,
    changedNoteParaIds
  });
  await serializeNumberingIntoZip(exportDocument, rawContent.originalZip, newZip, compressionLevel);
  await serializeStylesIntoZip({
    doc: exportDocument,
    originalZip: rawContent.originalZip,
    newZip,
    compressionLevel,
    bodyAuthority: options.bodyAuthority
  });
  await serializeCommentsToZip(exportDocument, newZip, compressionLevel);
  if (updateModifiedDate && rawContent.corePropsXml) {
    const updatedCoreProps = updateCoreProperties(rawContent.corePropsXml, {
      updateModifiedDate,
      ...modifiedBy !== undefined ? { modifiedBy } : {}
    });
    newZip.set("docProps/core.xml", updatedCoreProps, {
      level: compressionLevel
    });
  }
  return generateDocxZip(newZip, compressionLevel, rawContent.originalZip);
}
var COMMENTS_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml";
var COMMENTS_EXTENDED_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml";
var COMMENTS_EXTENDED_PART = "word/commentsExtended.xml";
var COMMENTS_EXTENDED_PART_LOWER = "word/commentsextended.xml";
var COMMENT_PART_PACKAGING = {
  comments: {
    contentType: COMMENTS_CONTENT_TYPE,
    relationshipType: RELATIONSHIP_TYPES.comments
  },
  commentsExtended: {
    contentType: COMMENTS_EXTENDED_CONTENT_TYPE,
    relationshipType: RELATIONSHIP_TYPES.commentsExtended
  }
};
var COMMENTS_RELS_PART = "word/_rels/document.xml.rels";
var commentPartRelationship = ({ kind, path }) => ({
  relsPath: COMMENTS_RELS_PART,
  type: COMMENT_PART_PACKAGING[kind].relationshipType,
  partPath: path
});
var withCommentPartContentType = (contentTypesXml, { kind, path }) => ensureContentTypePart(contentTypesXml, {
  partName: `/${path}`,
  contentType: COMMENT_PART_PACKAGING[kind].contentType
});
var withCommentPartRelationship = (relsXml, part) => {
  const next = withPartRelationship(relsXml, commentPartRelationship(part));
  if (next === null)
    throw new DocxPackageFidelityError("Cannot relate comments to a document with an invalid relationships part.");
  return next;
};
async function updateDocumentXml(originalBuffer, newDocumentXml, options = {}) {
  const { compressionLevel = 6 } = options;
  const zip = await readPackageForSave(originalBuffer);
  zip.set("word/document.xml", newDocumentXml, { level: compressionLevel });
  return zip.generate({ level: compressionLevel }).then((bytes) => bytes.buffer);
}
async function updateXmlFile(originalBuffer, path, content, options = {}) {
  const { compressionLevel = 6 } = options;
  const zip = await readPackageForSave(originalBuffer);
  zip.set(path, content, { level: compressionLevel });
  return zip.generate({ level: compressionLevel }).then((bytes) => bytes.buffer);
}
async function updateMultipleFiles(originalBuffer, updates, options = {}) {
  const zip = await readPackageForSave(originalBuffer);
  return applyUpdatesToZip(zip, updates, options);
}
async function applyUpdatesToZip(zip, updates, options = {}) {
  const { compressionLevel = 6 } = options;
  for (const [path, content] of updates) {
    zip.set(path, typeof content === "string" ? encodeUtf8(content) : new Uint8Array(content), { level: compressionLevel });
  }
  await normalizePackageOnSave(zip, compressionLevel);
  return (await zip.generate({ level: compressionLevel })).buffer;
}
async function addRelationship(originalBuffer, relationship) {
  const zip = await readPackageForSave(originalBuffer);
  const relsPath = "word/_rels/document.xml.rels";
  const relsXml = await readRelsOrStub(zip, relsPath);
  const writer = relationshipsForSave(relsXml, relsPath);
  const newRId = writer.nextId();
  const updatedRelsXml = writer.withEntries([{ ...relationship, id: newRId }]);
  zip.set(relsPath, updatedRelsXml);
  const buffer = (await zip.generate({ level: 6 })).buffer;
  return { buffer, rId: newRId };
}
async function addMedia(originalBuffer, filename, data, mimeType) {
  const zip = await readPackageForSave(originalBuffer);
  const mediaPath = `word/media/${filename}`;
  zip.set(mediaPath, new Uint8Array(data));
  const relResult = await addRelationship((await zip.generate({ compression: "store" })).buffer, {
    type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
    target: `media/${filename}`
  });
  const contentTypesFile = zip.entry("[Content_Types].xml");
  if (contentTypesFile) {
    const contentTypesXml = await contentTypesFile.text();
    const extension = filename.split(".").pop()?.toLowerCase() || "";
    const hasExtension = contentTypesXml.includes(`Extension="${extension}"`);
    if (!hasExtension && extension) {
      const contentType = getContentTypeForExtension(extension, mimeType);
      const extensionElement = `<Default Extension="${extension}" ContentType="${contentType}"/>`;
      const updatedContentTypes = contentTypesXml.replace("</Types>", `${extensionElement}</Types>`);
      const finalZip = await readPackageForSave(relResult.buffer);
      finalZip.set("[Content_Types].xml", updatedContentTypes);
      return {
        buffer: (await finalZip.generate({ level: 6 })).buffer,
        rId: relResult.rId,
        path: mediaPath
      };
    }
  }
  return {
    buffer: relResult.buffer,
    rId: relResult.rId,
    path: mediaPath
  };
}
var HEADER_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml";
var FOOTER_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml";
function hasUnmaterializedHeaderFooter(doc) {
  const rels = doc.package.relationships;
  const hasNew = (map, type) => {
    if (!map) {
      return false;
    }
    for (const rId of map.keys()) {
      const rel = rels?.get(rId);
      if (!rel || rel.type !== type || !rel.target) {
        return true;
      }
    }
    return false;
  };
  return hasNew(doc.package.headers, RELATIONSHIP_TYPES.header) || hasNew(doc.package.footers, RELATIONSHIP_TYPES.footer);
}
function findMaxHeaderFooterNum(zip, prefix) {
  let max = 0;
  const pattern = new RegExp(`^word/${prefix}(\\d+)\\.xml$`, "u");
  for (const relativePath of zip.paths()) {
    const m = pattern.exec(relativePath);
    if (m) {
      const num = Number.parseInt(m[1], 10);
      if (num > max) {
        max = num;
      }
    }
  }
  return max;
}
async function materializeNewHeaderFooterParts(doc, zip, compressionLevel) {
  if (!doc.package.headers?.size && !doc.package.footers?.size)
    return doc;
  doc = {
    ...doc,
    package: {
      ...doc.package,
      relationships: new Map(doc.package.relationships),
      ...doc.package.headers === undefined ? {} : { headers: new Map(doc.package.headers) },
      ...doc.package.footers === undefined ? {} : { footers: new Map(doc.package.footers) }
    }
  };
  const rels = doc.package.relationships ?? panic("The export owns its relationship map.");
  const relEntries = [];
  const contentTypeParts = [];
  let maxHeaderNum = findMaxHeaderFooterNum(zip, "header");
  let maxFooterNum = findMaxHeaderFooterNum(zip, "footer");
  const relsPath = "word/_rels/document.xml.rels";
  const relsXml = await readRelsOrStub(zip, relsPath);
  const writer = relationshipsForSave(relsXml, relsPath, [
    ...rels.keys(),
    ...doc.package.headers?.keys() ?? [],
    ...doc.package.footers?.keys() ?? []
  ]);
  const zipRels = relationshipsFromRoot(writer.root);
  const remapRefs = (refs, oldRId, newRId) => {
    for (const ref of refs ?? []) {
      if (ref.rId === oldRId) {
        ref.rId = newRId;
      }
    }
  };
  const materialize = (map, relType, prefix, contentType, isHeader) => {
    if (!map) {
      return;
    }
    for (const rId of [...map.keys()]) {
      const registered = zipRels.get(rId);
      const existing = registered ?? rels.get(rId);
      if (existing && existing.type === relType && existing.target) {
        rels.set(rId, existing);
        const path = resolveRelativePath(relsPath, existing.target);
        contentTypeParts.push({ partName: `/${path}`, contentType });
        if (!registered)
          relEntries.push({ id: rId, type: relType, target: existing.target });
        continue;
      }
      let effectiveRId = rId;
      if (existing) {
        effectiveRId = writer.nextId();
        const headerFooter = map.get(rId);
        if (headerFooter) {
          map.delete(rId);
          map.set(effectiveRId, headerFooter);
        }
        const body = doc.package.document;
        doc.package.document = {
          ...body,
          content: body.content.map((block) => block.type === "paragraph" && block.sectionProperties !== undefined ? cloneParagraphWithPropertySource(block, {
            sectionProperties: structuredClone(block.sectionProperties)
          }) : block),
          ...body.finalSectionProperties === undefined ? {} : {
            finalSectionProperties: structuredClone(body.finalSectionProperties)
          }
        };
        for (const block of doc.package.document.content) {
          if (block.type === "paragraph") {
            remapRefs(isHeader ? block.sectionProperties?.headerReferences : block.sectionProperties?.footerReferences, rId, effectiveRId);
          }
        }
        const finalProps = doc.package.document.finalSectionProperties;
        remapRefs(isHeader ? finalProps?.headerReferences : finalProps?.footerReferences, rId, effectiveRId);
      }
      const num = prefix === "header" ? ++maxHeaderNum : ++maxFooterNum;
      const filename = `${prefix}${num}.xml`;
      rels.set(effectiveRId, {
        id: effectiveRId,
        type: relType,
        target: filename
      });
      relEntries.push({ id: effectiveRId, type: relType, target: filename });
      contentTypeParts.push({ partName: `/word/${filename}`, contentType });
    }
  };
  materialize(doc.package.headers, RELATIONSHIP_TYPES.header, "header", HEADER_CONTENT_TYPE, true);
  materialize(doc.package.footers, RELATIONSHIP_TYPES.footer, "footer", FOOTER_CONTENT_TYPE, false);
  const compressionOptions = { level: compressionLevel };
  if (relEntries.length > 0)
    zip.set(relsPath, writer.withEntries(relEntries), compressionOptions);
  const ctFile = zip.entry("[Content_Types].xml");
  if (ctFile) {
    const original = await ctFile.text();
    const updated = registerContentTypeParts(original, contentTypeParts);
    if (updated !== original)
      zip.set("[Content_Types].xml", updated, compressionOptions);
  }
  return doc;
}
function hasModelDrivenPictureWatermark(doc) {
  const headers = doc.package.headers;
  if (!headers) {
    return false;
  }
  for (const hf of headers.values()) {
    if (hf.watermark?.kind === "picture" && !hf.rawWatermarkXml) {
      return true;
    }
  }
  return false;
}
async function rebindWatermarkRelIds({
  document: doc,
  zip,
  compressionLevel,
  bodyAuthority
}) {
  const rels = doc.package.relationships;
  const headers = doc.package.headers;
  if (!headers)
    return;
  if (!rels) {
    if (bodyAuthority === "canonical" && [...headers.values()].some(({ watermark }) => watermark?.kind === "picture"))
      throw new DocxPackageFidelityError("A canonical picture watermark has no header relationship map");
    return;
  }
  const pending = [];
  for (const [rId, hf] of headers) {
    const watermark = hf.watermark;
    if (!watermark || watermark.kind !== "picture") {
      continue;
    }
    const rel = rels.get(rId);
    if (!rel?.target) {
      if (bodyAuthority === "canonical")
        throw new DocxPackageFidelityError(`A canonical picture watermark has no header target for ${rId}`);
      continue;
    }
    pending.push({
      watermark,
      header: hf,
      relsPath: headerFooterRelsPath(rel.target),
      partPath: headerFooterFilename(rel.target)
    });
  }
  if (pending.length === 0) {
    return;
  }
  const relsXmlByPath = new Map;
  const headerRelsPaths = new Set(pending.map((p) => p.relsPath));
  for (const rel of rels.values()) {
    if (rel.type === RELATIONSHIP_TYPES.header && rel.target) {
      headerRelsPaths.add(headerFooterRelsPath(rel.target));
    }
  }
  for (const relsPath of headerRelsPaths) {
    relsXmlByPath.set(relsPath, await readRelsOrStub(zip, relsPath));
  }
  const relImage = (rel, relsPath) => {
    if (rel?.type !== RELATIONSHIP_TYPES.image || !rel.target) {
      return;
    }
    return rel.targetMode === "External" ? { mode: "external", url: rel.target } : {
      mode: "internal",
      absolute: resolveRelativePath(relsPath, rel.target)
    };
  };
  const sameImage = (a, b) => a.mode === "internal" && b.mode === "internal" ? a.absolute === b.absolute : a.mode === "external" && b.mode === "external" && a.url === b.url;
  const resolveCanonical = (imageRId) => {
    for (const [relsPath, xml] of relsXmlByPath) {
      const canonical = relImage(parseRelationships(xml).get(imageRId), relsPath);
      if (canonical) {
        return canonical;
      }
    }
    return;
  };
  const changedPaths = new Set;
  for (const { watermark, header, relsPath, partPath } of pending) {
    let canonical;
    if (watermark.imageTarget !== undefined) {
      if (watermark.imageTargetExternal) {
        if (bodyAuthority === "canonical" && !isAllowedExternalWatermarkImageUrl(watermark.imageTarget))
          throw new DocxPackageFidelityError("A canonical picture watermark has an unsafe external target");
        canonical = isAllowedExternalWatermarkImageUrl(watermark.imageTarget) ? { mode: "external", url: watermark.imageTarget } : resolveCanonical(watermark.imageRId);
      } else {
        canonical = { mode: "internal", absolute: watermark.imageTarget };
      }
    } else {
      canonical = resolveCanonical(watermark.imageRId);
    }
    if (!canonical) {
      if (bodyAuthority === "canonical")
        throw new DocxPackageFidelityError("A canonical picture watermark image cannot be resolved");
      continue;
    }
    if (bodyAuthority === "canonical" && canonical.mode === "internal" && !zip.entry(canonical.absolute))
      throw new DocxPackageFidelityError("A canonical picture watermark image part is missing");
    const relsXml = relsXmlByPath.get(relsPath) ?? EMPTY_RELS_XML;
    const localRels = parseRelationships(relsXml);
    const local = relImage(localRels.get(watermark.imageRId), relsPath);
    if (local && sameImage(local, canonical)) {
      continue;
    }
    const addImage = (requestedId) => {
      const writer = relationshipsForSave(relsXml, relsPath);
      const id = requestedId ?? writer.nextId();
      const type = RELATIONSHIP_TYPES.image;
      relsXmlByPath.set(relsPath, writer.withEntries([
        canonical.mode === "external" ? { id, type, target: canonical.url, targetMode: "External" } : {
          id,
          type,
          target: relativeTarget(partPath, canonical.absolute)
        }
      ]));
      changedPaths.add(relsPath);
      return id;
    };
    if (bodyAuthority === "canonical") {
      if (localRels.has(watermark.imageRId))
        throw new DocxPackageFidelityError(`A canonical picture watermark relationship ${watermark.imageRId} has a conflicting target`);
      addImage(watermark.imageRId);
      continue;
    }
    let resolvedRId;
    for (const [id, rel] of localRels) {
      const image = relImage(rel, relsPath);
      if (image && sameImage(image, canonical)) {
        resolvedRId = id;
        break;
      }
    }
    if (!resolvedRId) {
      resolvedRId = addImage();
    }
    if (header.rawWatermarkXml && watermark.imageRId !== resolvedRId) {
      header.rawWatermarkXml = rebindDrawingImageRelationship({
        xml: header.rawWatermarkXml,
        previousId: watermark.imageRId,
        nextId: resolvedRId
      }) ?? panic("A watermark lost its embedded image relationship");
    }
    watermark.imageRId = resolvedRId;
  }
  const compressionOptions = { level: compressionLevel };
  for (const path of changedPaths) {
    const xml = relsXmlByPath.get(path);
    if (xml) {
      zip.set(path, xml, compressionOptions);
    }
  }
}
async function collectHeaderFooterUpdates(doc, { sourceZip, onDiagnostic }) {
  const updates = new Map;
  const rels = doc.package.relationships;
  if (!rels) {
    return updates;
  }
  const documentRelsPath = "word/_rels/document.xml.rels";
  const parts = [
    { map: doc.package.headers, type: RELATIONSHIP_TYPES.header },
    { map: doc.package.footers, type: RELATIONSHIP_TYPES.footer }
  ];
  for (const { map, type } of parts) {
    if (!map) {
      continue;
    }
    for (const [rId, headerFooter] of map.entries()) {
      const rel = rels.get(rId);
      if (rel && rel.type === type && rel.target) {
        const path = resolveRelativePath(documentRelsPath, rel.target);
        const sourceFile = findZipEntryCaseInsensitive(sourceZip, path.toLowerCase());
        const bindings = sourceFile ? readRootNamespaceBindings(await sourceFile.text()) : new Map;
        updates.set(path, serializeHeaderFooter(headerFooter, {
          path,
          bindings,
          onDiagnostic,
          originalBuffer: doc.originalBuffer
        }));
      }
    }
  }
  return updates;
}
async function serializeHeadersFootersToZip({
  doc,
  zip,
  compressionLevel,
  onDiagnostic
}) {
  const compressionOptions = { level: compressionLevel };
  for (const [filename, xml] of await collectHeaderFooterUpdates(doc, {
    sourceZip: zip,
    onDiagnostic
  })) {
    zip.set(filename, xml, compressionOptions);
  }
}
var notePartSerializations = (doc, elementName) => {
  if (elementName === "footnote") {
    const footnotes = doc.package.footnotes ?? [];
    return {
      currentXml: serializeFootnotes(footnotes),
      fromOriginal: (xml) => {
        const source = parseFootnotes(xml).getNormalFootnotes();
        return {
          baselineXml: serializeFootnotes(source),
          replacementXml: serializeNewFootnotesPart(footnotes, {
            document: doc,
            sourceNoteIds: new Set(source.map(({ id }) => id))
          })
        };
      }
    };
  }
  const endnotes = doc.package.endnotes ?? [];
  return {
    currentXml: serializeEndnotes(endnotes),
    fromOriginal: (xml) => {
      const source = parseEndnotes(xml).getNormalEndnotes();
      return {
        baselineXml: serializeEndnotes(source),
        replacementXml: serializeNewEndnotesPart(endnotes, {
          document: doc,
          sourceNoteIds: new Set(source.map(({ id }) => id))
        })
      };
    }
  };
};
var patchNotePartXml = ({
  doc,
  elementName,
  originalXml,
  changedParaIds
}) => {
  const { currentXml, fromOriginal } = notePartSerializations(doc, elementName);
  const { baselineXml, replacementXml } = fromOriginal(originalXml);
  return buildPatchedNotePartXml({
    originalXml,
    baselineXml,
    serializedXml: currentXml,
    replacementXml,
    elementName,
    changedParaIds
  });
};
async function serializeNotesToZip({
  doc,
  originalZip,
  newZip,
  compressionLevel,
  changedNoteParaIds,
  output = "originalCopy"
}) {
  const footnotes = doc.package.footnotes ?? [];
  const originalFootnotes = doc.package.footnotes === undefined ? null : findNotePartEntry(originalZip, "word/footnotes.xml");
  if (footnotes.length > 0 || originalFootnotes) {
    if (originalFootnotes) {
      await patchNotePartIntoZip({
        conventionalLowerPath: "word/footnotes.xml",
        ...notePartSerializations(doc, "footnote"),
        elementName: "footnote",
        changedNoteParaIds,
        originalZip,
        newZip,
        compressionLevel,
        output
      });
    } else if (output === "originalCopy") {
      await materializeNewNotePart({
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
        newZip,
        partPath: "word/footnotes.xml",
        relationshipType: RELATIONSHIP_TYPES.footnotes,
        serializedPart: serializeNewFootnotesPart(footnotes, { document: doc }),
        compressionLevel
      });
    }
  }
  const endnotes = doc.package.endnotes ?? [];
  const originalEndnotes = doc.package.endnotes === undefined ? null : findNotePartEntry(originalZip, "word/endnotes.xml");
  if (endnotes.length > 0 || originalEndnotes) {
    if (originalEndnotes) {
      await patchNotePartIntoZip({
        conventionalLowerPath: "word/endnotes.xml",
        ...notePartSerializations(doc, "endnote"),
        elementName: "endnote",
        changedNoteParaIds,
        originalZip,
        newZip,
        compressionLevel,
        output
      });
    } else if (output === "originalCopy") {
      await materializeNewNotePart({
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml",
        newZip,
        partPath: "word/endnotes.xml",
        relationshipType: RELATIONSHIP_TYPES.endnotes,
        serializedPart: serializeNewEndnotesPart(endnotes, { document: doc }),
        compressionLevel
      });
    }
  }
}
async function materializeNewNotePart({
  contentType,
  newZip,
  partPath,
  relationshipType,
  serializedPart,
  compressionLevel
}) {
  const contentTypesFile = findNotePartEntry(newZip, "[content_types].xml");
  if (!contentTypesFile) {
    throw new DocxPackageFidelityError(`Cannot create ${partPath}: the DOCX package is missing content types`);
  }
  const relationshipsPath = findNotePartEntry(newZip, "word/_rels/document.xml.rels")?.path ?? "word/_rels/document.xml.rels";
  const compressionOptions = { level: compressionLevel };
  const contentTypesXml = await contentTypesFile.text();
  const partName = `/${partPath}`;
  if (!contentTypesXml.toLowerCase().includes(partName.toLowerCase())) {
    newZip.set(contentTypesFile.path, contentTypesXml.replace("</Types>", () => `<Override PartName="${partName}" ContentType="${contentType}"/></Types>`), compressionOptions);
  }
  const relationshipsXml = await readRelsOrStub(newZip, relationshipsPath);
  const writer = relationshipsForSave(relationshipsXml, relationshipsPath);
  const existing = relationshipsFromRoot(writer.root);
  if (![...existing.values()].some(({ type }) => type === relationshipType)) {
    const target = partPath.slice("word/".length);
    newZip.set(relationshipsPath, writer.withEntries([
      { id: writer.nextId(), type: relationshipType, target }
    ]), compressionOptions);
  }
  newZip.set(partPath, serializedPart, compressionOptions);
}
var SETTINGS_PART = "word/settings.xml";
async function serializeHeaderFooterSettingsIntoZip(doc, zip, compressionLevel) {
  if (!doc.package.settings)
    return;
  const enabled = doc.package.settings.evenAndOddHeaders;
  const file = zip.entry(SETTINGS_PART);
  if (!file) {
    if (enabled === undefined)
      return;
    await materializeNewNotePart({
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml",
      newZip: zip,
      partPath: "word/settings.xml",
      relationshipType: RELATIONSHIP_TYPES.settings,
      serializedPart: serializeSettingsXml(doc.package.settings),
      compressionLevel
    });
    return;
  }
  const xml = await file.text();
  if (parseSettings(xml).evenAndOddHeaders === enabled)
    return;
  const patched = updateEvenAndOddHeaders(xml, enabled);
  if (patched === null)
    throw new DocxPackageFidelityError("Cannot update malformed header/footer settings");
  zip.set(file.path, patched, { level: compressionLevel });
}
var numberingBaselines = new WeakMap;
async function serializeNumberingIntoZip(doc, originalZip, newZip, compressionLevel) {
  const numbering = doc.package.numbering;
  if (!numbering || numbering.abstractNums.length === 0 && numbering.nums.length === 0) {
    return;
  }
  const file = findNotePartEntry(originalZip, "word/numbering.xml");
  if (!file) {
    await materializeNewNotePart({
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml",
      newZip,
      partPath: "word/numbering.xml",
      relationshipType: RELATIONSHIP_TYPES.numbering,
      serializedPart: serializeNumberingXml(numbering),
      compressionLevel
    });
    return;
  }
  let baseline = doc.originalBuffer ? numberingBaselines.get(doc) : undefined;
  if (!baseline || baseline.originalBuffer !== doc.originalBuffer) {
    const originalXml = await file.text();
    baseline = {
      originalBuffer: doc.originalBuffer,
      originalXml,
      serializedXml: serializeNumberingXml(parseNumbering(originalXml).definitions)
    };
    if (doc.originalBuffer) {
      numberingBaselines.set(doc, baseline);
    }
  }
  const currentXml = serializeNumberingXml(numbering);
  const patched = patchNumberingDefinitions({
    originalXml: baseline.originalXml,
    baselineXml: baseline.serializedXml,
    currentXml
  });
  if (patched === null || patched === baseline.originalXml) {
    return;
  }
  newZip.set(file.path, patched, { level: compressionLevel });
}
var STYLES_PART_PATH = "word/styles.xml";
var STYLES_CLOSE_ROOT = "</w:styles>";
var selfBoundFragment = (fragment, partPath) => {
  const openEnd = fragment.indexOf(">");
  const selfClosing = fragment[openEnd - 1] === "/";
  const rootName = /^<(?<name>[^\s/>]+)/u.exec(fragment)?.groups?.["name"];
  if (openEnd === -1 || rootName === undefined) {
    throw new DocxPackageFidelityError(`Cannot splice a malformed element into ${partPath}`);
  }
  return serializePartElement({
    partPath,
    rootName,
    rootAttributes: fragment.slice(rootName.length + 1, selfClosing ? openEnd - 1 : openEnd).trim(),
    baselinePrefixes: [],
    sourceBindings: undefined,
    body: selfClosing ? "" : fragment.slice(openEnd + 1, fragment.lastIndexOf("</"))
  });
};
var SEED_STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
        <w:sz w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="200" w:line="276" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>`;
var seedStylesXmlWith = (missing) => {
  if (missing.length === 0) {
    return SEED_STYLES_XML;
  }
  const rootClose = SEED_STYLES_XML.lastIndexOf(STYLES_CLOSE_ROOT);
  return SEED_STYLES_XML.slice(0, rootClose) + missing.map((style) => serializeStyle(style)).join("") + SEED_STYLES_XML.slice(rootClose);
};
var definedStyleIds = (stylesXml) => {
  const root = parseXml(stylesXml);
  const styles = findChildByNamespaceUri(root, WORDPROCESSINGML_NAMESPACE_URIS, "styles") ?? root;
  const ids = new Set;
  for (const style of findChildrenByNamespaceUri(styles, WORDPROCESSINGML_NAMESPACE_URIS, "style")) {
    const id = getAttributeByNamespaceUri(style, WORDPROCESSINGML_NAMESPACE_URIS, "styleId") ?? style.attributes?.["w:styleId"];
    if (id !== undefined && id !== null && id !== "") {
      ids.add(String(id));
    }
  }
  return ids;
};
var styleDefinitionsToSerialize = (doc) => {
  const styles = doc.package.styles;
  if (!styles) {
    return;
  }
  const missing = missingNoteReferenceStyles(styles, noteReferenceNeeds(doc.package));
  return missing.length === 0 ? styles : { ...styles, styles: [...styles.styles, ...missing] };
};
var unmodeledStyleAttributes = (element) => Object.entries(element.attributes ?? {}).flatMap(([name, value]) => {
  if (name === "xmlns" || name.startsWith("xmlns:"))
    return [];
  const local = getLocalName(name);
  const word = WORDPROCESSINGML_NAMESPACE_URIS.has(resolveAttributeNamespaceUri(element, name) ?? "");
  if (word && MODELED_STYLE_ATTRIBUTES.has(local))
    return [];
  return [
    `${word ? `w:${local}` : name}="${escapeXmlAttribute(String(value))}"`
  ];
});
var unmodeledStyleChildren = ({
  element,
  xml,
  canonicalPrefixes
}) => getChildElements(element).flatMap((child) => {
  const word = WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? "");
  const local = getLocalName(child.name ?? "");
  if (word && MODELED_STYLE_CHILDREN.has(local))
    return [];
  const range = getXmlSourceRange(child);
  if (!range)
    throw new DocxPackageFidelityError("Cannot locate a style definition child in word/styles.xml");
  return [
    {
      localName: word ? local : "",
      xml: canonicalPrefixes ? xml.slice(range.start, range.end) : captureVerbatimXml(child)
    }
  ];
});
var withSourceStyleReplacements = ({
  document,
  xml,
  partPath
}) => {
  const source = getDocumentSourceStyles(document);
  if (source.type !== "captured" || source.styles === undefined)
    return xml;
  const baseline = source.styles;
  const current = document.package.styles ?? { styles: [] };
  const currentById = new Map(current.styles.map((style) => [style.styleId, style]));
  const changedStyleIds = new Set(baseline.styles.filter((style) => canonicalJson(style) !== canonicalJson(currentById.get(style.styleId))).map(({ styleId }) => styleId));
  const defaultsChanged = canonicalJson(baseline.docDefaults) !== canonicalJson(current.docDefaults);
  const latentChanged = canonicalJson(baseline.latentStyles) !== canonicalJson(current.latentStyles);
  if (changedStyleIds.size === 0 && !defaultsChanged && !latentChanged)
    return xml;
  const fail = (message) => {
    throw new DocxPackageFidelityError(`${message} in ${partPath}`);
  };
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed")
    return fail("Cannot read the style table");
  const root = getChildElements(parsed.value).find((element) => getLocalName(element.name ?? "") === "styles" && WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(element) ?? ""));
  const rootRange = root ? getXmlSourceRange(root) : undefined;
  if (!root || !rootRange)
    return fail("Cannot find the style table root");
  const rootClose = xml.lastIndexOf("</", rootRange.end);
  if (rootClose < rootRange.start)
    return fail("Cannot extend an empty style table");
  const canonicalPrefixes = hasCanonicalWordprocessingPrefixes(xml);
  const fragment = canonicalPrefixes ? (markup) => markup : (markup) => markup === "" ? "" : selfBoundFragment(markup, partPath);
  const splices = [];
  let firstChild;
  const seen = { defaults: false, latent: false, firstStyle: undefined };
  const rewrite = new Map([
    [
      "docDefaults",
      (_child, range) => {
        seen.defaults = true;
        if (!defaultsChanged)
          return;
        splices.push({
          ...range,
          newXml: current.docDefaults === undefined ? "" : fragment(serializeDocumentDefaults(current))
        });
      }
    ],
    [
      "latentStyles",
      (child, range) => {
        seen.latent = true;
        if (!latentChanged)
          return;
        const exceptions = getChildElements(child).map((exception) => {
          const exceptionRange = getXmlSourceRange(exception);
          if (!exceptionRange)
            return fail("Cannot locate a latent style exception");
          return canonicalPrefixes ? xml.slice(exceptionRange.start, exceptionRange.end) : captureVerbatimXml(exception);
        });
        splices.push({
          ...range,
          newXml: current.latentStyles === undefined ? "" : fragment(serializeLatentStylesAround(current.latentStyles, exceptions.join("")))
        });
      }
    ],
    [
      "style",
      (child, range) => {
        seen.firstStyle ??= range.start;
        const styleId = getAttributeByNamespaceUri(child, WORDPROCESSINGML_NAMESPACE_URIS, "styleId");
        if (styleId === null || !changedStyleIds.has(styleId))
          return;
        const next = currentById.get(styleId);
        splices.push({
          ...range,
          newXml: next === undefined ? "" : fragment(serializeStyle(next, {
            attributes: unmodeledStyleAttributes(child),
            children: unmodeledStyleChildren({
              element: child,
              xml,
              canonicalPrefixes
            })
          }))
        });
      }
    ]
  ]);
  for (const child of getChildElements(root)) {
    const range = getXmlSourceRange(child);
    if (!range)
      return fail("Cannot locate a style table element");
    firstChild ??= range.start;
    if (WORDPROCESSINGML_NAMESPACE_URIS.has(getNamespaceUri(child) ?? ""))
      rewrite.get(getLocalName(child.name ?? ""))?.(child, range);
  }
  const insertions = new Map;
  const insert = (at, markup) => insertions.set(at, (insertions.get(at) ?? "") + fragment(markup));
  if (defaultsChanged && !seen.defaults && current.docDefaults !== undefined)
    insert(firstChild ?? rootClose, serializeDocumentDefaults(current));
  if (latentChanged && !seen.latent && current.latentStyles !== undefined)
    insert(seen.firstStyle ?? rootClose, serializeLatentStylesAround(current.latentStyles, ""));
  for (const [at, newXml] of insertions)
    splices.push({ start: at, end: at, newXml });
  return spliceXml(xml, splices) ?? fail("Cannot splice the style table");
};
async function planStyles(doc, originalZip, bodyAuthority) {
  const styles = doc.package.styles;
  const replacing = bodyAuthority === "canonical" && getDocumentSourceStyles(doc).type === "captured";
  if (!replacing && (!styles || styles.styles.length === 0)) {
    return { type: "unchanged" };
  }
  const file = findNotePartEntry(originalZip, STYLES_PART_PATH);
  const originalXml = file ? await file.text() : null;
  const rootName = originalXml === null ? undefined : /<(?![?!])(?<name>[^\s/>]+)/u.exec(originalXml)?.groups?.["name"];
  const rootClose = originalXml !== null && rootName !== undefined && getLocalName(rootName) === "styles" ? originalXml.lastIndexOf(`</${rootName}>`) : -1;
  if (file === null || originalXml === null || rootClose < 0) {
    return !styles || styles.styles.length === 0 ? { type: "unchanged" } : { type: "materialize", styles };
  }
  const replaced = replacing ? withSourceStyleReplacements({
    document: doc,
    xml: originalXml,
    partPath: file.path
  }) : originalXml;
  const existing = new Set(definedStyleIds(originalXml));
  const added = [];
  for (const style of styles?.styles ?? []) {
    if (existing.has(style.styleId)) {
      continue;
    }
    existing.add(style.styleId);
    added.push(style);
  }
  if (added.length === 0) {
    return replaced === originalXml ? { type: "unchanged" } : { type: "patch", path: file.path, xml: replaced };
  }
  const canonical = hasCanonicalWordprocessingPrefixes(replaced);
  const close = replaced.lastIndexOf(`</${rootName}>`);
  const patched = replaced.slice(0, close) + added.map((style) => canonical ? serializeStyle(style) : selfBoundFragment(serializeStyle(style), file.path)).join("") + replaced.slice(close);
  return { type: "patch", path: file.path, xml: patched };
}
async function serializeStylesIntoZip({
  doc,
  originalZip,
  newZip,
  compressionLevel,
  bodyAuthority
}) {
  const plan = await planStyles(doc, originalZip, bodyAuthority);
  switch (plan.type) {
    case "unchanged":
      return;
    case "materialize":
      await materializeNewNotePart({
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml",
        newZip,
        partPath: STYLES_PART_PATH,
        relationshipType: RELATIONSHIP_TYPES.styles,
        serializedPart: serializeStylesXml(plan.styles),
        compressionLevel
      });
      return;
    case "patch":
      newZip.set(plan.path, plan.xml, { level: compressionLevel });
      return;
    default: {
      const exhaustive = plan;
      return exhaustive;
    }
  }
}
var notePartXmlFor = ({
  patch,
  originalXml,
  replacementXml,
  hasDirtyParagraph,
  elementName,
  partName
}) => {
  const keepOriginal = () => {
    if (hasDirtyParagraph) {
      throw new DocxPackageFidelityError(`Cannot serialize changed ${elementName} paragraphs into ${partName}`);
    }
    return null;
  };
  switch (patch.type) {
    case "patched":
      return patch.xml === originalXml ? null : patch.xml;
    case "refused":
      switch (patch.reason) {
        case "comment-range-balance":
          return replacementXml;
        case "unroutable-paragraph":
          return keepOriginal();
        default: {
          const unreachable = patch.reason;
          return panic("Unhandled note-part patch refusal", {
            reason: unreachable
          });
        }
      }
    default: {
      const unreachable = patch;
      return panic("Unhandled note-part patch", { patch: unreachable });
    }
  }
};
async function patchNotePartIntoZip({
  conventionalLowerPath,
  currentXml,
  fromOriginal,
  elementName,
  changedNoteParaIds,
  originalZip,
  newZip,
  compressionLevel,
  output
}) {
  const file = findNotePartEntry(originalZip, conventionalLowerPath);
  if (!file) {
    return;
  }
  const originalBytes = await file.bytes();
  const originalXml = decodePartText(originalBytes);
  const { baselineXml, replacementXml } = fromOriginal(originalXml);
  const effectiveChangedNoteParaIds = changedNoteParaIds ?? collectChangedNoteParaIds(baselineXml, currentXml);
  const currentParaIds = collectParaIds(currentXml);
  const patchedXml = notePartXmlFor({
    patch: buildPatchedNotePartXml({
      originalXml,
      baselineXml,
      serializedXml: currentXml,
      replacementXml,
      elementName,
      changedParaIds: effectiveChangedNoteParaIds
    }),
    originalXml,
    replacementXml,
    hasDirtyParagraph: [...effectiveChangedNoteParaIds].some((paraId) => currentParaIds.has(paraId)),
    elementName,
    partName: file.path
  });
  if (patchedXml === null || patchedXml === originalXml) {
    if (output === "otherPackage")
      newZip.set(file.path, originalBytes, { level: compressionLevel });
    return;
  }
  newZip.set(file.path, patchedXml, { level: compressionLevel });
}
var withNotePartsFromSource = async ({
  document,
  source,
  saved,
  changedNoteParaIds,
  compressionLevel = 6
}) => {
  const [sourceZip, savedZip] = await Promise.all([
    readPackageForSave(source),
    readPackageForSave(saved)
  ]);
  await serializeNotesToZip({
    doc: document,
    originalZip: sourceZip,
    newZip: savedZip,
    compressionLevel,
    changedNoteParaIds,
    output: "otherPackage"
  });
  return savedZip.generate({ level: compressionLevel }).then((bytes) => bytes.buffer);
};
function notePartRelsPath(partPath) {
  const lastSlash = partPath.lastIndexOf("/");
  return `${partPath.slice(0, lastSlash + 1)}_rels/${partPath.slice(lastSlash + 1)}.rels`;
}
function findNotePartEntry(zip, conventionalLowerPath) {
  const direct = zip.entry(conventionalLowerPath);
  if (direct) {
    return direct;
  }
  for (const file of zip.entries()) {
    const { path } = file;
    if (path.toLowerCase() === conventionalLowerPath) {
      return file;
    }
  }
  return null;
}
function updateCoreProperties(corePropsXml, {
  updateModifiedDate,
  modifiedBy
}) {
  let result = corePropsXml;
  if (updateModifiedDate) {
    const now = new Date().toISOString();
    if (result.includes("<dcterms:modified")) {
      result = result.replace(/<dcterms:modified[^<>]*>[^<]*<\/dcterms:modified>/u, `<dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>`);
    }
  }
  if (modifiedBy) {
    if (result.includes("<cp:lastModifiedBy")) {
      result = result.replace(/<cp:lastModifiedBy>[^<]*<\/cp:lastModifiedBy>/u, `<cp:lastModifiedBy>${escapeXmlText(modifiedBy)}</cp:lastModifiedBy>`);
    }
  }
  return result;
}
function getContentTypeForExtension(extension, mimeType) {
  if (mimeType) {
    return mimeType;
  }
  const contentTypes = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    bmp: "image/bmp",
    tif: "image/tiff",
    tiff: "image/tiff",
    svg: "image/svg+xml",
    webp: "image/webp",
    wmf: "image/x-wmf",
    emf: "image/x-emf"
  };
  return contentTypes[extension] || "application/octet-stream";
}
var validateDocx = async (buffer) => {
  const result = await validateDocxPackage(buffer);
  return result.valid ? { valid: true, errors: [], warnings: [] } : { valid: false, errors: [result.error], warnings: [] };
};
function isDocxBuffer(buffer) {
  if (buffer.byteLength < 4) {
    return false;
  }
  const view = new Uint8Array(buffer);
  return view[0] === 80 && view[1] === 75;
}
var CREATED_APP_VERSION = appVersionInSchemaForm("1");
function createEmptyDocx(properties = {}) {
  return generateDocxZip(createEmptyDocxZip(properties), 6);
}
var createEmptyDocxZip = ({
  creator,
  application
}) => {
  const zip = new ZipArchive;
  zip.set("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`);
  zip.set("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`);
  zip.set("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
  zip.set("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    <w:p>
      <w:r>
        <w:t></w:t>
      </w:r>
    </w:p>
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`);
  zip.set(STYLES_PART_PATH, SEED_STYLES_XML);
  const now = new Date().toISOString();
  const creatorElement = creator === undefined ? "" : `
  <dc:creator>${escapeXmlText(creator)}</dc:creator>`;
  zip.set("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">${creatorElement}
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`);
  const applicationElements = application === undefined ? "" : `
  <Application>${escapeXmlText(application)}</Application>
  <AppVersion>${CREATED_APP_VERSION}</AppVersion>`;
  zip.set("docProps/app.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">${applicationElements}
</Properties>`);
  return zip;
};
async function createDocx(doc, properties = {}) {
  if (doc.originalBuffer) {
    const source = await loadParsedZipSource(doc, doc.originalBuffer);
    return finishRepack({
      document: withoutOrphanCommentRanges(doc),
      originalZip: source.zip,
      outputZip: cloneDocxZip(source.zip),
      originalDocument: source.document,
      originalCorePropertiesXml: source.corePropertiesXml,
      compressionLevel: 6,
      updateModifiedDate: true,
      onDiagnostic: properties.onDiagnostic,
      bodyAuthority: properties.bodyAuthority
    });
  }
  const zip = await createDocumentSeedZip(doc, properties);
  return finishRepack({
    document: withoutOrphanCommentRanges(doc),
    originalZip: zip,
    outputZip: zip,
    originalDocument: undefined,
    originalCorePropertiesXml: await zip.entry("docProps/core.xml")?.text(),
    compressionLevel: 6,
    updateModifiedDate: true,
    onDiagnostic: properties.onDiagnostic,
    bodyAuthority: properties.bodyAuthority
  });
}
var createDocumentSeedZip = async (doc, properties) => {
  const zip = createEmptyDocxZip(properties);
  const relationships = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
  ];
  const overrides = [];
  let nextRelationshipId = 2;
  const styleDefinitions = styleDefinitionsToSerialize(doc);
  if (styleDefinitions) {
    assertStyleNumberingReferences(doc);
    zip.set(STYLES_PART_PATH, serializeStylesXml(styleDefinitions));
  } else {
    zip.set(STYLES_PART_PATH, seedStylesXmlWith(missingNoteReferenceStyles(undefined, noteReferenceNeeds(doc.package))));
  }
  const numbering = doc.package.numbering;
  if (numbering && (numbering.abstractNums.length > 0 || numbering.nums.length > 0)) {
    zip.set("word/numbering.xml", serializeNumberingXml(numbering));
    relationships.push(relationshipXml(nextRelationshipId, "numbering", "numbering.xml"));
    overrides.push(overrideXml("/word/numbering.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"));
    nextRelationshipId += 1;
  }
  if (doc.package.theme) {
    zip.set("word/theme/theme1.xml", serializeThemeXml(doc.package.theme));
    relationships.push(relationshipXml(nextRelationshipId, "theme", "theme/theme1.xml"));
    overrides.push(overrideXml("/word/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"));
    nextRelationshipId += 1;
  }
  if (doc.package.fontTable && doc.package.fontTable.fonts.length > 0) {
    zip.set("word/fontTable.xml", serializeFontTableXml(doc.package.fontTable));
    relationships.push(relationshipXml(nextRelationshipId, "fontTable", "fontTable.xml"));
    overrides.push(overrideXml("/word/fontTable.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"));
    nextRelationshipId += 1;
  }
  if (doc.package.settings) {
    zip.set("word/settings.xml", serializeSettingsXml(doc.package.settings));
    relationships.push(relationshipXml(nextRelationshipId, "settings", "settings.xml"));
    overrides.push(overrideXml("/word/settings.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"));
  }
  zip.set("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships.join("")}</Relationships>`);
  if (overrides.length > 0) {
    const contentTypesFile = zip.entry("[Content_Types].xml");
    if (!contentTypesFile) {
      panic("Fresh DOCX seed is missing [Content_Types].xml");
    }
    const contentTypes = await contentTypesFile.text();
    zip.set("[Content_Types].xml", contentTypes.replace("</Types>", `${overrides.join("")}
</Types>`));
  }
  return zip;
};
var relationshipXml = (id, type, target) => `<Relationship Id="rId${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
var overrideXml = (partName, contentType) => `<Override PartName="${partName}" ContentType="${contentType}"/>`;
var assertStyleNumberingReferences = (doc) => {
  const referenced = new Set;
  for (const style of doc.package.styles?.styles ?? []) {
    const numId = paragraphNumberingReferenceId(style.pPr?.numPr);
    if (numId !== undefined) {
      referenced.add(numId);
    }
  }
  if (referenced.size === 0) {
    return;
  }
  const definitions = doc.package.numbering ?? { abstractNums: [], nums: [] };
  for (const numId of referenced) {
    if (!definitions.nums.some((instance) => instance.numId === numId)) {
      panic(`Style references missing numbering definition ${numId}`);
    }
    if (!numberingInstanceResolves(definitions, numId)) {
      panic(`Numbering definition ${numId} defines no level`);
    }
  }
};
export {
  COMMENTS_CONTENT_TYPE,
  COMMENTS_EXTENDED_CONTENT_TYPE,
  COMMENTS_EXTENDED_PART,
  COMMENTS_EXTENDED_PART_LOWER,
  COMMENTS_RELS_PART,
  CanonicalImageRelationshipRefusalError,
  DocxDuplicateSectionCarrierError,
  DocxPackageFidelityError,
  addMedia,
  addRelationship,
  applyUpdatesToZip,
  assertSectionCarriersMatchModel,
  collectHeaderFooterUpdates,
  collectHyperlinksWithoutRId,
  createDocx,
  createEmptyDocx,
  hasModelDrivenPictureWatermark,
  hasUnmaterializedHeaderFooter,
  hasUnmaterializedHyperlinkBindings,
  hasUnmaterializedInlineResources,
  isDocxBuffer,
  notePartRelsPath,
  patchNotePartXml,
  planStyles,
  publishCanonicalImageResources,
  readOptionalDocPropsXml,
  readRelsOrStub,
  repackDocx,
  repackDocxFromRaw,
  updateCoreProperties,
  updateDocumentXml,
  updateMultipleFiles,
  updateXmlFile,
  validateDocx,
  withCommentPartContentType,
  withCommentPartRelationship,
  withNotePartsFromSource
};
