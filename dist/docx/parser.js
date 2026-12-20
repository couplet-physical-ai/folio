// src/docx/parser.ts
import { panic, TaggedError } from "better-result";
import {
  PARSE_WARNING_CODES,
  setDocumentBodyComments
} from "@stll/docx-core/model";
import { orphanRootCommentIds } from "@stll/docx-core/ops";
import {
  MalformedXmlReferenceError,
  malformedXmlReferenceError
} from "@stll/docx-core/xml";
import { FOLIO_XML_RESOURCE_LIMITS } from "@stll/docx-core/xml/limits";
import { toArrayBuffer } from "../utils/docxInput.js";
import { loadFontsWithMapping } from "../utils/fontLoader.js";
import { decodeText, encodeUtf8 } from "../utils/textEncoding.js";
import {
  convertTiffToPngDataUrl,
  MAX_PACKAGE_TIFF_PIXELS
} from "../utils/tiffConverter.js";
import { isMetafileMimeType, isTiffMimeType } from "../utils/unpaintableImages.js";
import {
  ALT_CHUNK_PLAIN_TEXT_LIMIT_BYTES,
  getAltChunkRelationshipId,
  isAltChunkMarkup
} from "./altChunk.js";
import { normalizeBookmarkIdsInXmlParts } from "./bookmarkIdNormalization.js";
import { coveredRoots } from "./commentAnchorHistory.js";
import {
  DUPLICATE_COMMENT_ID_WARNING,
  normalizeCommentIds
} from "./commentIdNormalization.js";
import {
  remintRepeatedCommentParagraphIds,
  REPEATED_COMMENT_PARAGRAPH_ID_WARNING
} from "./commentParagraphIds.js";
import { parseComments } from "./commentParser.js";
import {
  DANGLING_COMMENT_REFERENCE_WARNING,
  DROPPED_COMMENT_RANGE_WARNING,
  DUPLICATE_COMMENT_REFERENCE_WARNING,
  MISSING_COMMENT_REFERENCE_WARNING,
  normalizeCommentReferences,
  UNBALANCED_COMMENT_RANGE_WARNING,
  UNPAIRED_COMMENT_RANGE_BOUNDARY_WARNING
} from "./commentReferenceNormalization.js";
import { detectDocxConformanceClass } from "./conformance.js";
import { headerFooterRelationshipsKey } from "./copiedPackageParts.js";
import {
  parseCoreProperties,
  parseCustomProperties,
  parseExtendedProperties
} from "./corePropertiesParser.js";
import { countDanglingRelationshipReferences } from "./danglingRelationshipReferences.js";
import {
  extractAllTemplateVariables,
  parseDocumentBody,
  parseDocumentBodyTree
} from "./documentParser.js";
import { normalizeDrawingIds } from "./drawingIdNormalization.js";
import { DocxEncryptionError } from "./encryption/errors.js";
import { collectExistingParaIds } from "./ensureParaIds.js";
import { parseFontTable } from "./fontTableParser.js";
import { parseEndnotes, parseFootnotes } from "./footnoteParser.js";
import { parseFooter, parseHeader } from "./headerFooterParser.js";
import {
  assignHeaderFooterRoles,
  DANGLING_FOOTER_REFERENCE_WARNING,
  DANGLING_HEADER_REFERENCE_WARNING,
  normalizeHeaderFooterReferences
} from "./headerFooterReferenceNormalization.js";
import {
  assignHeaderFooterVerbatimXml,
  canReplayHeaderFooterVerbatim,
  captureDocumentSourceBaseline,
  captureHeaderFooterPackageBaselines,
  getHeaderFooterVerbatimXml,
  refreshHeaderFooterVerbatimFingerprint
} from "./headerFooterVerbatim.js";
import { diagnoseImportedIdCollisions } from "./importedIdCollisions.js";
import { extractMetafileRaster } from "./metafileRaster.js";
import { renderEmfSvg } from "./metafileSvg.js";
import {
  DocxModelValidationError,
  formatDocumentModelIssues,
  validateFolioDocumentModel
} from "./modelValidation.js";
import { parseNumbering } from "./numberingParser.js";
import {
  normalizeNumberingReferences,
  normalizeStyleNumberingReferences,
  UNNUMBERED_PARAGRAPH_WARNING,
  UNNUMBERED_STYLE_WARNING
} from "./numberingReferenceNormalization.js";
import { normalizeRawDocxNumericIds } from "./numericIdNormalization.js";
import { countOpaqueRevisionWrappers } from "./opaqueCarrier.js";
import {
  MalformedPackageRelationshipsError,
  PACKAGE_RELATIONSHIPS_PART,
  packageRelationshipsRoot
} from "./packageRelationshipsRoot.js";
import {
  markUnnamedParagraphIds,
  unnamedPackageParagraphIds,
  unnamedPartParagraphIds
} from "./packageUnnamedParagraphIds.js";
import { assignDocumentParagraphPropertySourceContract } from "./paragraphPropertySource.js";
import {
  visitDocxParagraphs
} from "./paragraphTraversal.js";
import { createParseWarningCollector } from "./parseContext.js";
import { formatParseWarnings } from "./parseWarningMessage.js";
import {
  createPackagePreviewBudget
} from "./previewBudget.js";
import { detectRasterMimeType } from "./rasterMime.js";
import {
  parseRelationships,
  RELATIONSHIP_TYPES,
  resolveRelativePath
} from "./relsParser.js";
import { normalizeRenderedPageBreakHints } from "./renderedPageBreakNormalization.js";
import { diagnoseReviewProvenance } from "./reviewProvenanceDiagnostics.js";
import { parseSettings } from "./settingsParser.js";
import { parseStylesPackage } from "./styleParser.js";
import { applyThemeFontLang, parseTheme } from "./themeParser.js";
import {
  DROPPED_MOVE_RANGE_WARNING,
  normalizeTrackedMoveRanges,
  UNBALANCED_MOVE_RANGE_WARNING
} from "./trackedMoveRangeNormalization.js";
import {
  getMediaMimeType,
  mediaToDataUrl,
  replaceRawDocxXmlParts,
  unzipDocx
} from "./unzip.js";
import { renderWmfSvg } from "./wmfSvg.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  parseXml,
  parseXmlDocument
} from "./xmlParser.js";
var DocxParseErrorBase = TaggedError("DocxParseError");
var COMMENTS_PART = "word/comments.xml";
var EMF_MIME_TYPE = "image/x-emf";
var WMF_MIME_TYPES = new Set(["image/x-wmf", "image/wmf"]);
var SVG_MIME_TYPE = "image/svg+xml";
var MAX_PACKAGE_EMF_PREVIEW_BYTES = 8 * 1024 * 1024;
var sha256Hex = async (buffer) => {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  let digest = "";
  for (const byte of bytes) {
    digest += byte.toString(16).padStart(2, "0");
  }
  return digest;
};
var countAltChunks = (blocks) => {
  let count = 0;
  for (const block of blocks) {
    switch (block.type) {
      case "preservedBlock":
        count += isAltChunkMarkup(block.xml) ? 1 : 0;
        break;
      case "table":
        for (const row of block.rows) {
          for (const cell of row.cells)
            count += countAltChunks(cell.content);
        }
        break;
      case "blockSdt":
      case "blockCustomXml":
        count += countAltChunks(block.content);
        break;
      case "paragraph":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        break;
      default: {
        const unsupported = block;
        panic(`Unsupported block while counting altChunks: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  return count;
};
var ALT_CHUNK_RELATIONSHIP_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk";
var ALT_CHUNK_STRICT_RELATIONSHIP_TYPE = "http://purl.oclc.org/ooxml/officeDocument/relationships/aFChunk";
var CONTENT_TYPES_NAMESPACE_URI = "http://schemas.openxmlformats.org/package/2006/content-types";
var contentTypeOf = (contentTypesXml, partPath) => {
  if (!contentTypesXml) {
    return;
  }
  const root = parseXmlDocument(contentTypesXml);
  if (!root || root.namespaceUri !== CONTENT_TYPES_NAMESPACE_URI) {
    return;
  }
  const extension = partPath.slice(partPath.lastIndexOf(".") + 1).toLowerCase();
  let defaultContentType;
  for (const child of getChildElements(root)) {
    if (child.namespaceUri !== CONTENT_TYPES_NAMESPACE_URI) {
      continue;
    }
    const name = getLocalName(child.name);
    const contentType = getAttribute(child, null, "ContentType");
    if (name === "Override" && getAttribute(child, null, "PartName") === `/${partPath}`) {
      return contentType ?? undefined;
    }
    if (name === "Default" && getAttribute(child, null, "Extension")?.toLowerCase() === extension) {
      defaultContentType = contentType ?? undefined;
    }
  }
  return defaultContentType;
};
var extractAltChunkPlainText = async (xml, context) => {
  const relationshipId = getAltChunkRelationshipId(xml);
  const relationship = relationshipId === undefined ? undefined : context.relationships.get(relationshipId);
  if (!relationship || relationship.targetMode === "External" || relationship.type !== ALT_CHUNK_RELATIONSHIP_TYPE && relationship.type !== ALT_CHUNK_STRICT_RELATIONSHIP_TYPE) {
    return;
  }
  const partPath = resolveRelativePath(context.relationshipsPath, relationship.target);
  if (contentTypeOf(context.raw.contentTypesXml, partPath)?.split(";")[0]?.trim().toLowerCase() !== "text/plain") {
    return;
  }
  const file = context.raw.originalZip.entry(partPath);
  if (!file) {
    return;
  }
  if (file.size > context.budget.remainingBytes)
    return;
  const bytes = await file.bytes();
  if (bytes.byteLength > context.budget.remainingBytes) {
    return;
  }
  context.budget.remainingBytes -= bytes.byteLength;
  try {
    return decodeText(bytes, { fatal: true });
  } catch {
    return;
  }
};
var attachAltChunkPlainText = async (blocks, context) => {
  for (const block of blocks) {
    if (block.type === "preservedBlock" && isAltChunkMarkup(block.xml)) {
      const readerText = await extractAltChunkPlainText(block.xml, context);
      if (readerText !== undefined)
        block.readerText = readerText;
      continue;
    }
    if (block.type === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          await attachAltChunkPlainText(cell.content, context);
        }
      }
      continue;
    }
    if (block.type === "blockSdt" || block.type === "blockCustomXml") {
      await attachAltChunkPlainText(block.content, context);
    }
  }
};
var countOpaqueRevisionCarriers = (blocks) => {
  let count = 0;
  for (const block of blocks) {
    switch (block.type) {
      case "preservedBlock":
        count += countOpaqueRevisionWrappers(block.xml);
        break;
      case "table":
        count += block.preserved?.children?.reduce((total, child) => total + countOpaqueRevisionWrappers(child.xml), 0) ?? 0;
        for (const row of block.rows) {
          count += row.preserved?.children?.reduce((total, child) => total + countOpaqueRevisionWrappers(child.xml), 0) ?? 0;
          for (const cell of row.cells) {
            count += countOpaqueRevisionCarriers(cell.content);
          }
        }
        break;
      case "blockSdt":
      case "blockCustomXml":
        count += countOpaqueRevisionCarriers(block.content);
        break;
      case "paragraph":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        break;
      default: {
        const unsupported = block;
        panic(`Unsupported block while counting opaque revisions: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  return count;
};
function parseDocx(input, options = {}) {
  return parseDocxWithPreviewBudget(input, options, {});
}
async function parseDocxWithPreviewBudget(input, options, previewBudget, sourceBody = "copy") {
  const buffer = input instanceof ArrayBuffer ? input : await toArrayBuffer(input);
  const {
    onProgress = () => {},
    preloadFonts = true,
    parseHeadersFooters = true,
    parseNotes = true,
    detectVariables = true,
    password,
    unzipLimits,
    mediaResolver
  } = options;
  const { context: parseContext, warnings: collectedWarnings } = createParseWarningCollector();
  const previews = createPackagePreviewBudget();
  try {
    const timeStage = (_name, fn) => fn();
    const timeStageAsync = async (_name, fn) => await fn();
    onProgress("Extracting DOCX...", 0);
    const raw = await timeStageAsync("unzip", () => unzipDocx(buffer, {
      ...unzipLimits,
      password,
      extractAllXml: false,
      extractCustomXml: true
    }));
    const customXml = new Map;
    for (const [part, xml] of raw.allXml) {
      const malformed = malformedXmlReferenceError(part, xml);
      if (malformed !== null)
        throw malformed;
      const path = part.toLowerCase();
      if (path.startsWith("customxml/")) {
        customXml.set(path, xml);
        raw.allXml.delete(part);
        continue;
      }
      if (path !== PACKAGE_RELATIONSHIPS_PART)
        continue;
      const relationships = packageRelationshipsRoot(part, xml);
      if (relationships.isErr())
        throw relationships.error;
    }
    diagnoseImportedIdCollisions(raw.allXml, parseContext);
    diagnoseReviewProvenance(raw.allXml, parseContext);
    const unnamedIds = unnamedPackageParagraphIds(raw.allXml, raw.documentRels);
    await replaceRawDocxXmlParts(raw, normalizeBookmarkIdsInXmlParts(raw.allXml));
    const repairedDocumentTree = await normalizeRawDocxNumericIds(raw);
    const paragraphPropertySourceDigest = sha256Hex(raw.originalBuffer);
    if (raw.wasEncrypted) {
      parseContext.warn({ code: PARSE_WARNING_CODES.packageDecrypted });
    }
    for (const message of raw.warnings) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.packageArchive,
        detail: message
      });
    }
    onProgress("Extracted DOCX", 10);
    onProgress("Parsing relationships...", 10);
    const rels = timeStage("relationships", () => raw.documentRels ? parseRelationships(raw.documentRels) : new Map);
    onProgress("Parsed relationships", 15);
    onProgress("Parsing theme...", 15);
    const theme = timeStage("theme", () => parseTheme(raw.themeXml));
    const settings = timeStage("settings", () => parseSettings(raw.settingsXml));
    applyThemeFontLang(theme, settings.themeFontLang);
    onProgress("Parsed theme", 20);
    onProgress("Parsing styles...", 20);
    let styles = null;
    let styleDefinitions;
    timeStage("styles", () => {
      if (raw.stylesXml) {
        const parsedStyles = parseStylesPackage(raw.stylesXml, theme);
        styles = parsedStyles.styles;
        styleDefinitions = parsedStyles.styleDefinitions;
      }
    });
    onProgress("Parsed styles", 30);
    onProgress("Parsing numbering...", 30);
    const numbering = timeStage("numbering", () => parseNumbering(raw.numberingXml));
    const fontTable = timeStage("fontTable", () => parseFontTable(raw.fontTableXml));
    onProgress("Parsed numbering", 35);
    onProgress("Processing media files...", 35);
    const media = await timeStageAsync("media", () => buildMediaMap(raw, rels));
    if (mediaResolver) {
      await timeStageAsync("mediaResolver", () => applyMediaResolver(media, mediaResolver));
    }
    onProgress("Processed media", 40);
    onProgress("Parsing document body...", 40);
    let documentBody = { content: [] };
    const refreshBoundControls = [...rels.values()].some((rel) => rel.type === RELATIONSHIP_TYPES.customXml && rel.targetMode !== "External") ? (await import("./boundControlValues.js")).refreshBoundControls : undefined;
    timeStage("documentBody", () => {
      if (raw.documentXml) {
        const doc = repairedDocumentTree ?? parseXml(raw.documentXml);
        refreshBoundControls?.(doc, customXml, rels);
        markUnnamedParagraphIds(doc, unnamedPartParagraphIds(unnamedIds, "word/document.xml"));
        documentBody = parseDocumentBodyTree({
          doc,
          styles,
          theme,
          numbering,
          rels,
          media,
          context: parseContext.scoped({ part: "word/document.xml" }),
          previews: previews.ledger
        });
      } else {
        parseContext.warn({ code: PARSE_WARNING_CODES.documentPartMissing });
      }
    });
    onProgress("Parsed document body", 55);
    let headers;
    let footers;
    if (parseHeadersFooters) {
      onProgress("Parsing headers/footers...", 55);
      const hf = timeStage("headersFooters", () => parseHeadersAndFooters(raw, styles, theme, numbering, rels, media, previews.ledger, unnamedIds, parseContext));
      headers = hf.headers;
      footers = hf.footers;
      onProgress("Parsed headers/footers", 65);
    } else {
      onProgress("Skipping headers/footers", 65);
    }
    let footnotes;
    let noteSeparators = {};
    let endnotes;
    if (parseNotes) {
      onProgress("Parsing footnotes/endnotes...", 65);
      const notes = timeStage("footnotesEndnotes", () => parseNotesContent(raw, styles, theme, numbering, rels, media, parseContext, previews.ledger, unnamedIds));
      footnotes = notes.footnotes;
      noteSeparators = notes.separators;
      endnotes = notes.endnotes;
      onProgress("Parsed footnotes/endnotes", 75);
    } else {
      onProgress("Skipping footnotes/endnotes", 75);
    }
    onProgress("Parsing comments...", 75);
    const commentsContext = parseContext.scoped({ part: COMMENTS_PART });
    const commentsRelsXml = getMapCaseInsensitive(raw.allXml, getRelationshipsPathForPart(COMMENTS_PART));
    const commentsRels = commentsRelsXml ? parseRelationships(commentsRelsXml) : rels;
    const comments = timeStage("comments", () => parseComments(raw.commentsXml, styles, theme, commentsRels, media, raw.commentsExtensibleXml, raw.commentsExtendedXml, commentsContext, previews.ledger));
    const parsedComments = [...comments];
    const commentIdNormalization = normalizeCommentIds(comments);
    if (commentIdNormalization.droppedDuplicateComments > 0) {
      const kept = new Set(comments);
      previews.ledger.release(parsedComments.filter((comment) => !kept.has(comment)));
    }
    if (commentIdNormalization.droppedDuplicateComments > 0) {
      commentsContext.warn({
        code: DUPLICATE_COMMENT_ID_WARNING,
        count: commentIdNormalization.droppedDuplicateComments
      });
    }
    if (raw.commentsXml !== null && comments.length > 0) {
      const taken = new Set;
      for (const xml of raw.allXml.values())
        collectExistingParaIds(xml, taken);
      for (const part of unnamedIds.values())
        for (const id of part.byOrdinal.values())
          taken.add(id);
      const reminted = remintRepeatedCommentParagraphIds({
        comments,
        commentsXml: raw.commentsXml,
        partPath: COMMENTS_PART,
        taken
      });
      if (reminted > 0)
        commentsContext.warn({
          code: REPEATED_COMMENT_PARAGRAPH_ID_WARNING,
          count: reminted
        });
    }
    if (comments.length > 0) {
      setDocumentBodyComments(documentBody, comments);
    }
    normalizeDrawingIds({
      documentBody,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...endnotes !== undefined ? { endnotes } : {}
    });
    for (const header of headers?.values() ?? []) {
      refreshHeaderFooterVerbatimFingerprint(header);
    }
    for (const footer of footers?.values() ?? []) {
      refreshHeaderFooterVerbatimFingerprint(footer);
    }
    normalizeRenderedPageBreakHints({
      documentBody,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...endnotes !== undefined ? { endnotes } : {}
    });
    const replayedCommentParts = [
      ...headers?.values() ?? [],
      ...footers?.values() ?? []
    ].filter((part) => getHeaderFooterVerbatimXml(part)?.includes("comment") === true && canReplayHeaderFooterVerbatim(part));
    const commentReferenceNormalization = normalizeCommentReferences({
      documentBody,
      comments,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...endnotes !== undefined ? { endnotes } : {}
    });
    for (const part of replayedCommentParts) {
      refreshHeaderFooterVerbatimFingerprint(part);
    }
    if (commentReferenceNormalization.removedDanglingReferences > 0) {
      parseContext.warn({
        code: DANGLING_COMMENT_REFERENCE_WARNING,
        count: commentReferenceNormalization.removedDanglingReferences
      });
    }
    if (commentReferenceNormalization.reanchoredUnbalancedRanges > 0) {
      parseContext.warn({
        code: UNBALANCED_COMMENT_RANGE_WARNING,
        count: commentReferenceNormalization.reanchoredUnbalancedRanges
      });
    }
    if (commentReferenceNormalization.droppedUnpairedBoundaries > 0) {
      parseContext.warn({
        code: UNPAIRED_COMMENT_RANGE_BOUNDARY_WARNING,
        count: commentReferenceNormalization.droppedUnpairedBoundaries
      });
    }
    if (commentReferenceNormalization.droppedDuplicateReferences > 0) {
      parseContext.warn({
        code: DUPLICATE_COMMENT_REFERENCE_WARNING,
        count: commentReferenceNormalization.droppedDuplicateReferences
      });
    }
    for (const { id, text } of commentReferenceNormalization.droppedRanges) {
      parseContext.warn({
        code: DROPPED_COMMENT_RANGE_WARNING,
        at: `comment w:id ${String(id)}`,
        value: text
      });
    }
    if (commentReferenceNormalization.completedReferences > 0) {
      parseContext.warn({
        code: MISSING_COMMENT_REFERENCE_WARNING,
        count: commentReferenceNormalization.completedReferences
      });
    }
    const headerFooterReferenceNormalization = normalizeHeaderFooterReferences({
      documentBody,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {}
    });
    if (headerFooterReferenceNormalization.removedDanglingHeaderReferences > 0) {
      parseContext.warn({
        code: DANGLING_HEADER_REFERENCE_WARNING,
        count: headerFooterReferenceNormalization.removedDanglingHeaderReferences
      });
    }
    if (headerFooterReferenceNormalization.removedDanglingFooterReferences > 0) {
      parseContext.warn({
        code: DANGLING_FOOTER_REFERENCE_WARNING,
        count: headerFooterReferenceNormalization.removedDanglingFooterReferences
      });
    }
    assignHeaderFooterRoles({
      documentBody,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {}
    });
    const numberingReferenceNormalization = normalizeNumberingReferences({
      documentBody,
      numbering,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...endnotes !== undefined ? { endnotes } : {}
    });
    if (numberingReferenceNormalization.unnumberedDanglingReferences > 0) {
      parseContext.warn({
        code: UNNUMBERED_PARAGRAPH_WARNING,
        count: numberingReferenceNormalization.unnumberedDanglingReferences
      });
    }
    const styleNumberingNormalization = normalizeStyleNumberingReferences({
      styles: styleDefinitions?.styles ?? [],
      numbering
    });
    const danglingNumIds = [
      ...new Set([
        ...numberingReferenceNormalization.danglingNumIds,
        ...styleNumberingNormalization.danglingNumIds
      ])
    ].sort((left, right) => left - right);
    if (danglingNumIds.length > 0)
      numbering.definitions.danglingNumIds = danglingNumIds;
    for (const styleId of styleNumberingNormalization.unnumberedStyleIds) {
      parseContext.warn({
        code: UNNUMBERED_STYLE_WARNING,
        value: styleId,
        at: `style "${styleId}"`
      });
    }
    const danglingReferences = countDanglingRelationshipReferences({
      content: documentBody.content,
      relationships: rels
    });
    if (danglingReferences.drawings > 0) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.danglingRelationshipId,
        element: "w:drawing",
        count: danglingReferences.drawings
      });
    }
    if (danglingReferences.hyperlinks > 0) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.danglingRelationshipId,
        element: "w:hyperlink",
        count: danglingReferences.hyperlinks
      });
    }
    const replayedMoveParts = [
      ...headers?.values() ?? [],
      ...footers?.values() ?? []
    ].filter((part) => getHeaderFooterVerbatimXml(part)?.includes("move") === true && canReplayHeaderFooterVerbatim(part));
    const trackedMoveRangeNormalization = normalizeTrackedMoveRanges({
      documentBody,
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...endnotes !== undefined ? { endnotes } : {}
    });
    for (const part of replayedMoveParts) {
      refreshHeaderFooterVerbatimFingerprint(part);
    }
    for (const {
      kind,
      id
    } of trackedMoveRangeNormalization.droppedMoveRanges ?? []) {
      parseContext.warn({
        code: DROPPED_MOVE_RANGE_WARNING,
        at: `${kind} range w:id ${String(id)}`
      });
    }
    if (trackedMoveRangeNormalization.removedUnbalancedMoveRangeMarkers > 0) {
      parseContext.warn({
        code: UNBALANCED_MOVE_RANGE_WARNING,
        count: trackedMoveRangeNormalization.removedUnbalancedMoveRangeMarkers
      });
    }
    let templateVariables;
    if (detectVariables) {
      onProgress("Detecting template variables...", 75);
      templateVariables = timeStage("variables", () => extractAllTemplateVariables(documentBody.content));
      onProgress("Detected variables", 80);
    } else {
      onProgress("Skipping variable detection", 80);
    }
    onProgress("Extracting fonts...", 80);
    const requiredFonts = timeStage("fontExtract", () => extractDocumentFontNames({
      theme,
      styleDefinitions,
      surfaces: { documentBody, headers, footers, footnotes, endnotes }
    }));
    onProgress("Extracted fonts", 90);
    if (preloadFonts) {
      onProgress("Loading fonts...", 90);
      await timeStageAsync("fonts", () => loadFontsWithMapping(requiredFonts));
      onProgress("Loaded fonts", 95);
    } else {
      onProgress("Skipping font loading", 95);
    }
    onProgress("Assembling document...", 95);
    const properties = timeStage("coreProperties", () => {
      const core = parseCoreProperties(raw.corePropsXml);
      const extended = parseExtendedProperties(raw.appPropsXml);
      const custom = parseCustomProperties(raw.customPropsXml);
      if (core === undefined && extended === undefined && custom === undefined)
        return;
      return {
        ...core,
        ...extended,
        ...custom !== undefined ? { custom } : {}
      };
    });
    const annotationRelationships = new Map;
    for (const part of ["footnotes", "endnotes", "comments"]) {
      const xml = getMapCaseInsensitive(raw.allXml, getRelationshipsPathForPart(`word/${part}.xml`));
      if (xml)
        annotationRelationships.set(part, parseRelationships(xml));
    }
    for (const [kind, stories] of [
      ["header", headers],
      ["footer", footers]
    ])
      for (const rId of stories?.keys() ?? []) {
        const relationship = rels.get(rId);
        if (!relationship?.target || relationship.targetMode === "External")
          continue;
        const xml = getMapCaseInsensitive(raw.allXml, getRelationshipsPathForPart(getRelationshipPartPath(relationship.target)));
        if (xml)
          annotationRelationships.set(headerFooterRelationshipsKey(kind, rId), parseRelationships(xml));
      }
    const pkg = {
      conformanceClass: detectDocxConformanceClass(raw.documentXml),
      document: documentBody,
      settings,
      ...styleDefinitions !== undefined ? { styles: styleDefinitions } : {},
      theme,
      numbering: numbering.definitions,
      ...fontTable ? { fontTable } : {},
      ...headers !== undefined ? { headers } : {},
      ...footers !== undefined ? { footers } : {},
      ...footnotes !== undefined ? { footnotes } : {},
      ...noteSeparators,
      ...endnotes !== undefined ? { endnotes } : {},
      relationships: rels,
      media,
      ...annotationRelationships.size > 0 ? { annotationRelationships } : {},
      ...properties !== undefined ? { properties } : {}
    };
    const document = {
      package: pkg,
      originalBuffer: raw.originalBuffer,
      ...templateVariables !== undefined ? { templateVariables } : {},
      ...requiredFonts.length > 0 ? { requiredFonts } : {}
    };
    const orphanedComments = orphanRootCommentIds(document);
    const anchoredRoots = (document.package.document.comments ?? []).filter(({ id, parentId }) => parentId === undefined && !orphanedComments.has(id));
    const inferred = anchoredRoots.filter((comment) => comment.anchorKind !== "point");
    if (inferred.length) {
      const covered = coveredRoots(document);
      for (const comment of inferred)
        comment.anchorKind = covered.has(comment.id) ? "range" : "point";
    }
    const altChunkBudget = { remainingBytes: ALT_CHUNK_PLAIN_TEXT_LIMIT_BYTES };
    await attachAltChunkPlainText(pkg.document.content, {
      relationships: rels,
      relationshipsPath: DOCUMENT_RELATIONSHIPS_PATH,
      raw,
      budget: altChunkBudget
    });
    const altChunkContextForPart = (partPath) => {
      const relationshipsPath = getRelationshipsPathForPart(partPath);
      const relationshipsXml = getMapCaseInsensitive(raw.allXml, relationshipsPath);
      return {
        relationships: relationshipsXml ? parseRelationships(relationshipsXml) : new Map,
        relationshipsPath,
        raw,
        budget: altChunkBudget
      };
    };
    for (const [rId, header] of pkg.headers ?? []) {
      const relationship = rels.get(rId);
      if (relationship?.target) {
        const replayable = canReplayHeaderFooterVerbatim(header);
        await attachAltChunkPlainText(header.content, altChunkContextForPart(getRelationshipPartPath(relationship.target)));
        if (replayable)
          refreshHeaderFooterVerbatimFingerprint(header);
      }
    }
    for (const [rId, footer] of pkg.footers ?? []) {
      const relationship = rels.get(rId);
      if (relationship?.target) {
        const replayable = canReplayHeaderFooterVerbatim(footer);
        await attachAltChunkPlainText(footer.content, altChunkContextForPart(getRelationshipPartPath(relationship.target)));
        if (replayable)
          refreshHeaderFooterVerbatimFingerprint(footer);
      }
    }
    const footnoteContext = altChunkContextForPart("word/footnotes.xml");
    for (const footnote of pkg.footnotes ?? []) {
      await attachAltChunkPlainText(footnote.content, footnoteContext);
    }
    const endnoteContext = altChunkContextForPart("word/endnotes.xml");
    for (const endnote of pkg.endnotes ?? []) {
      await attachAltChunkPlainText(endnote.content, endnoteContext);
    }
    const altChunkCount = countAltChunks(pkg.document.content) + [...pkg.headers?.values() ?? []].reduce((total, part) => total + countAltChunks(part.content), 0) + [...pkg.footers?.values() ?? []].reduce((total, part) => total + countAltChunks(part.content), 0) + (pkg.footnotes ?? []).reduce((total, part) => total + countAltChunks(part.content), 0) + (pkg.endnotes ?? []).reduce((total, part) => total + countAltChunks(part.content), 0);
    if (altChunkCount > 0) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.altChunkUnsupported,
        element: "w:altChunk",
        count: altChunkCount
      });
    }
    const opaqueRevisionCount = countOpaqueRevisionCarriers(pkg.document.content) + [...pkg.headers?.values() ?? []].reduce((total, part) => total + countOpaqueRevisionCarriers(part.content), 0) + [...pkg.footers?.values() ?? []].reduce((total, part) => total + countOpaqueRevisionCarriers(part.content), 0) + (pkg.footnotes ?? []).reduce((total, part) => total + countOpaqueRevisionCarriers(part.content), 0) + (pkg.endnotes ?? []).reduce((total, part) => total + countOpaqueRevisionCarriers(part.content), 0);
    if (opaqueRevisionCount > 0) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.revisionCarrierOpaque,
        element: "w:ins/w:del/w:moveFrom/w:moveTo",
        count: opaqueRevisionCount
      });
    }
    assignDocumentParagraphPropertySourceContract(document, await paragraphPropertySourceDigest);
    previews.enforce(previewBudget);
    const validation = validateFolioDocumentModel(document);
    const parsedCompleteModel = parseHeadersFooters && parseNotes;
    if (!validation.valid && parsedCompleteModel) {
      throw new DocxModelValidationError("Parsed DOCX produced an invalid document model", validation.issues);
    }
    for (const issue of formatDocumentModelIssues(validation.issues)) {
      parseContext.warn({
        code: PARSE_WARNING_CODES.documentModelIssue,
        detail: issue
      });
    }
    const parseWarnings = collectedWarnings();
    if (parseWarnings.length > 0) {
      document.parseWarnings = parseWarnings;
      document.warnings = formatParseWarnings(parseWarnings);
    }
    onProgress("Complete", 100);
    captureHeaderFooterPackageBaselines(document);
    captureDocumentSourceBaseline(document, raw.documentXml ?? undefined, sourceBody);
    return document;
  } catch (error) {
    if (error instanceof DocxEncryptionError || error instanceof MalformedXmlReferenceError || error instanceof MalformedPackageRelationshipsError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new DocxParseError({
      message: `Failed to parse DOCX: ${message}`,
      cause: error
    });
  }
}

class DocxParseError extends DocxParseErrorBase {
}
function copyBytesToArrayBuffer(bytes) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}
function collectReferencedMediaPaths(raw, rels) {
  const referenced = new Set;
  const addTargets = (map, relsPath) => {
    for (const relationship of map.values()) {
      if (!relationship.target || relationship.targetMode === "External") {
        continue;
      }
      const partPath = resolveRelativePath(relsPath, relationship.target);
      referenced.add(partPath.toLowerCase());
      referenced.add(partPath.replace(/^word\//u, "").toLowerCase());
    }
  };
  addTargets(rels, DOCUMENT_RELATIONSHIPS_PATH);
  for (const [path, xml] of raw.allXml.entries()) {
    if (path.toLowerCase().endsWith(".rels")) {
      addTargets(parseRelationships(xml), path);
    }
  }
  return referenced;
}
async function buildMediaMap(raw, rels) {
  const media = new Map;
  const referenced = collectReferencedMediaPaths(raw, rels);
  let remainingTiffPixels = MAX_PACKAGE_TIFF_PIXELS;
  let remainingEmfPreviewBytes = MAX_PACKAGE_EMF_PREVIEW_BYTES;
  for (const [path, data] of raw.media.entries()) {
    const filename = path.split("/").pop() || path;
    const mimeType = detectRasterMimeType(data) ?? getMediaMimeType(path);
    const isReferenced = referenced.has(path.toLowerCase());
    if (isReferenced && isTiffMimeType(mimeType) && remainingTiffPixels > 0) {
      const converted = await convertTiffToPngDataUrl(data, remainingTiffPixels);
      if (converted) {
        remainingTiffPixels -= converted.pixels;
        const mediaFile = {
          path,
          filename: filename.replace(/\.tiff?$/iu, ".png"),
          mimeType: "image/png",
          data: converted.data,
          dataUrl: converted.dataUrl
        };
        media.set(path, mediaFile);
        const normalizedPath = path.replace(/^word\//u, "");
        if (normalizedPath !== path) {
          media.set(normalizedPath, mediaFile);
        }
        continue;
      }
    }
    const raster = isReferenced && isMetafileMimeType(mimeType) ? extractMetafileRaster(data) : null;
    if (raster) {
      const mediaFile = {
        path,
        filename,
        mimeType,
        data,
        dataUrl: mediaToDataUrl(copyBytesToArrayBuffer(raster.bytes), raster.mimeType)
      };
      media.set(path, mediaFile);
      const normalizedPath = path.replace(/^word\//u, "");
      if (normalizedPath !== path) {
        media.set(normalizedPath, mediaFile);
      }
      continue;
    }
    let metafileSvg = null;
    if (isReferenced && remainingEmfPreviewBytes > 0) {
      if (mimeType === EMF_MIME_TYPE) {
        metafileSvg = renderEmfSvg(data);
      } else if (WMF_MIME_TYPES.has(mimeType)) {
        metafileSvg = renderWmfSvg(data);
      }
    }
    if (metafileSvg) {
      const svgBytes = encodeUtf8(metafileSvg);
      if (svgBytes.byteLength <= remainingEmfPreviewBytes) {
        remainingEmfPreviewBytes -= svgBytes.byteLength;
        const mediaFile = {
          path,
          filename,
          mimeType,
          data,
          dataUrl: mediaToDataUrl(copyBytesToArrayBuffer(svgBytes), SVG_MIME_TYPE)
        };
        media.set(path, mediaFile);
        const normalizedPath = path.replace(/^word\//u, "");
        if (normalizedPath !== path) {
          media.set(normalizedPath, mediaFile);
        }
        continue;
      }
      remainingEmfPreviewBytes = 0;
    }
    const mediaFile = {
      path,
      filename,
      mimeType,
      data
    };
    attachLazyDataUrl(mediaFile);
    media.set(path, mediaFile);
    const normalizedPath = path.replace(/^word\//u, "");
    if (normalizedPath !== path) {
      media.set(normalizedPath, mediaFile);
    }
  }
  for (const [path, xml] of raw.allXml.entries()) {
    if (!/^word\/(?:diagrams\/[^/]+\.xml|charts\/(?:[^/]+\.xml|_rels\/[^/]+\.xml\.rels))$/iu.test(path) || encodeUtf8(xml).byteLength > FOLIO_XML_RESOURCE_LIMITS.maxBytes) {
      continue;
    }
    const data = encodeUtf8(xml).buffer;
    const file = {
      path,
      filename: path.split("/").pop() ?? path,
      mimeType: "application/xml",
      data
    };
    media.set(path, file);
    media.set(path.replace(/^word\//u, ""), file);
  }
  return media;
}
async function applyMediaResolver(media, resolver) {
  const files = [...new Set(media.values())];
  await Promise.all(files.map(async (file) => {
    try {
      const url = await resolver(file);
      if (url) {
        file.dataUrl = url;
      }
    } catch {}
  }));
}
function attachLazyDataUrl(mediaFile) {
  let cachedDataUrl;
  Object.defineProperty(mediaFile, "dataUrl", {
    configurable: true,
    enumerable: false,
    get() {
      cachedDataUrl ??= mediaToDataUrl(mediaFile.data, mediaFile.mimeType);
      return cachedDataUrl;
    }
  });
}
function getMapCaseInsensitive(map, targetKey) {
  const lowerTarget = targetKey.toLowerCase();
  for (const [key, value] of map.entries()) {
    if (key.toLowerCase() === lowerTarget) {
      return value;
    }
  }
  return;
}
var DOCUMENT_RELATIONSHIPS_PATH = "word/_rels/document.xml.rels";
function getRelationshipPartPath(target) {
  return resolveRelativePath(DOCUMENT_RELATIONSHIPS_PATH, target);
}
function getRelationshipsPathForPart(partPath) {
  const lastSlash = partPath.lastIndexOf("/");
  const directory = lastSlash === -1 ? "" : partPath.slice(0, lastSlash);
  const filename = lastSlash === -1 ? partPath : partPath.slice(lastSlash + 1);
  return `${directory ? `${directory}/` : ""}_rels/${filename}.rels`;
}
function getHeaderFooterXml(raw, partPath, indexedParts) {
  const filename = partPath.split("/").pop() ?? partPath;
  return getMapCaseInsensitive(raw.allXml, partPath) ?? getMapCaseInsensitive(indexedParts, filename);
}
function parseHeadersAndFooters(raw, styles, theme, numbering, rels, media, previews, unnamedIds, context) {
  const headers = new Map;
  const footers = new Map;
  for (const [rId, rel] of rels.entries()) {
    if (rel.type === RELATIONSHIP_TYPES.header && rel.target) {
      const partPath = getRelationshipPartPath(rel.target);
      const headerXml = getHeaderFooterXml(raw, partPath, raw.headers);
      if (headerXml) {
        const headerRelsPath = getRelationshipsPathForPart(partPath);
        const headerRelsXml = getMapCaseInsensitive(raw.allXml, headerRelsPath);
        const headerRels = headerRelsXml ? parseRelationships(headerRelsXml) : new Map;
        const header = parseHeader(headerXml, "default", styles, theme, numbering, headerRels, media, previews, unnamedPartParagraphIds(unnamedIds, partPath), context.scoped({ part: partPath }));
        const watermark = header.watermark;
        if (watermark?.kind === "picture") {
          const imageRel = headerRels.get(watermark.imageRId);
          if (imageRel?.type === RELATIONSHIP_TYPES.image && imageRel.target) {
            if (imageRel.targetMode === "External") {
              watermark.imageTarget = imageRel.target;
              watermark.imageTargetExternal = true;
            } else {
              watermark.imageTarget = resolveRelativePath(headerRelsPath, imageRel.target);
            }
          }
          assignHeaderFooterVerbatimXml(header, headerXml);
        }
        headers.set(rId, header);
      }
    } else if (rel.type === RELATIONSHIP_TYPES.footer && rel.target) {
      const partPath = getRelationshipPartPath(rel.target);
      const footerXml = getHeaderFooterXml(raw, partPath, raw.footers);
      if (footerXml) {
        const footerRelsPath = getRelationshipsPathForPart(partPath);
        const footerRelsXml = getMapCaseInsensitive(raw.allXml, footerRelsPath);
        const footerRels = footerRelsXml ? parseRelationships(footerRelsXml) : new Map;
        const footer = parseFooter(footerXml, "default", styles, theme, numbering, footerRels, media, previews, unnamedPartParagraphIds(unnamedIds, partPath), context.scoped({ part: partPath }));
        footers.set(rId, footer);
      }
    }
  }
  return { headers, footers };
}
function parseNotesContent(raw, styles, theme, numbering, rels, media, context, previews, unnamedIds) {
  const relsForNotePart = (partPath) => {
    const xml = getMapCaseInsensitive(raw.allXml, getRelationshipsPathForPart(partPath));
    return xml ? parseRelationships(xml) : rels;
  };
  const footnoteMap = parseFootnotes(raw.footnotesXml, styles, theme, numbering, relsForNotePart("word/footnotes.xml"), media, context.scoped({ part: "word/footnotes.xml" }), previews, unnamedPartParagraphIds(unnamedIds, "word/footnotes.xml"));
  const endnoteMap = parseEndnotes(raw.endnotesXml, styles, theme, numbering, relsForNotePart("word/endnotes.xml"), media, context.scoped({ part: "word/endnotes.xml" }), previews, unnamedPartParagraphIds(unnamedIds, "word/endnotes.xml"));
  const footnotes = footnoteMap.getNormalFootnotes();
  const endnotes = endnoteMap.getNormalEndnotes();
  const footnoteSeparator = footnoteMap.getSeparator();
  const footnoteContinuationSeparator = footnoteMap.getContinuationSeparator();
  const endnoteSeparator = endnoteMap.getSeparator();
  const endnoteContinuationSeparator = endnoteMap.getContinuationSeparator();
  const separators = {
    ...footnoteSeparator === undefined ? {} : { footnoteSeparator },
    ...footnoteContinuationSeparator === undefined ? {} : { footnoteContinuationSeparator },
    ...endnoteSeparator === undefined ? {} : { endnoteSeparator },
    ...endnoteContinuationSeparator === undefined ? {} : { endnoteContinuationSeparator }
  };
  const kept = new Set([
    ...footnotes,
    ...endnotes,
    ...Object.values(separators)
  ]);
  previews.release(footnoteMap.footnotes.filter((note) => !kept.has(note)));
  previews.release(endnoteMap.endnotes.filter((note) => !kept.has(note)));
  return { footnotes, separators, endnotes };
}
function extractDocumentFontNames({
  theme,
  styleDefinitions,
  surfaces
}) {
  const docxFonts = new Set;
  if (theme?.fontScheme) {
    const { majorFont, minorFont } = theme.fontScheme;
    if (majorFont?.latin) {
      docxFonts.add(majorFont.latin);
    }
    if (minorFont?.latin) {
      docxFonts.add(minorFont.latin);
    }
  }
  if (styleDefinitions?.docDefaults?.rPr?.fontFamily?.ascii) {
    docxFonts.add(styleDefinitions.docDefaults.rPr.fontFamily.ascii);
  }
  if (styleDefinitions?.styles) {
    for (const style of styleDefinitions.styles) {
      if (style.rPr?.fontFamily?.ascii) {
        docxFonts.add(style.rPr.fontFamily.ascii);
      }
      if (style.rPr?.fontFamily?.hAnsi) {
        docxFonts.add(style.rPr.fontFamily.hAnsi);
      }
    }
  }
  for (const block of surfaces.documentBody.content) {
    if (block.type === "paragraph") {
      for (const item of block.content) {
        if (item.type === "run" && item.formatting?.fontFamily) {
          if (item.formatting.fontFamily.ascii) {
            docxFonts.add(item.formatting.fontFamily.ascii);
          }
          if (item.formatting.fontFamily.hAnsi) {
            docxFonts.add(item.formatting.fontFamily.hAnsi);
          }
        }
      }
    }
  }
  visitDocxParagraphs(surfaces, (paragraph) => {
    const markFonts = paragraph.formatting?.runProperties?.fontFamily;
    const family = markFonts?.ascii ?? markFonts?.hAnsi;
    if (family) {
      docxFonts.add(family);
    }
  });
  return Array.from(docxFonts);
}
function quickParseDocx(buffer) {
  return parseDocx(buffer, {
    preloadFonts: false,
    parseHeadersFooters: false,
    parseNotes: false,
    detectVariables: true
  });
}
function fullParseDocx(buffer, onProgress) {
  return parseDocx(buffer, {
    ...onProgress !== undefined ? { onProgress } : {},
    preloadFonts: true,
    parseHeadersFooters: true,
    parseNotes: true,
    detectVariables: true
  });
}
async function getDocxVariables(buffer) {
  const raw = await unzipDocx(buffer, {}, { verifyUnreadEntries: false });
  if (!raw.documentXml) {
    return [];
  }
  const documentBody = parseDocumentBody(raw.documentXml);
  return extractAllTemplateVariables(documentBody.content);
}
async function getDocxSummary(buffer) {
  const raw = await unzipDocx(buffer, {}, { verifyUnreadEntries: false });
  const variables = raw.documentXml ? extractAllTemplateVariables(parseDocumentBody(raw.documentXml).content) : [];
  return {
    hasDocument: raw.documentXml !== null,
    hasStyles: raw.stylesXml !== null,
    hasTheme: raw.themeXml !== null,
    hasNumbering: raw.numberingXml !== null,
    headerCount: raw.headers.size,
    footerCount: raw.footers.size,
    mediaCount: raw.media.size,
    variableCount: variables.length
  };
}
export {
  DocxParseError,
  fullParseDocx,
  getDocxSummary,
  getDocxVariables,
  parseDocx,
  parseDocxWithPreviewBudget,
  quickParseDocx
};
