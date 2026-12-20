// src/docx/selectiveSave.ts
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { recordSelectiveSaveAttempt } from "../layout-engine/layoutInstrumentation.js";
import {
  parseCommentsExtended
} from "./commentParser.js";
import {
  withoutExhaustedComments,
  withoutOrphanCommentRanges
} from "./commentRangeIntegrity.js";
import { hasUnsynthesizedReplyRanges } from "./commentReplyMarkers.js";
import { detectDocxConformanceClass } from "./conformance.js";
import { publishCopiedPackageParts } from "./copiedPackageParts.js";
import { readPackageForSave } from "./mainDocumentPart.js";
import { validateFolioDocumentModel } from "./modelValidation.js";
import { parseNumbering } from "./numberingParser.js";
import { normalizeImportedNumericIds } from "./numericIdNormalization.js";
import { isUnsafePackagePath } from "./packageParts.js";
import { visitDocxParagraphs } from "./paragraphTraversal.js";
import { RELATIONSHIP_TYPES, resolveRelativePath } from "./relsParser.js";
import {
  applyUpdatesToZip,
  collectHeaderFooterUpdates,
  COMMENTS_EXTENDED_PART,
  COMMENTS_EXTENDED_PART_LOWER,
  COMMENTS_RELS_PART,
  hasModelDrivenPictureWatermark,
  hasUnmaterializedHeaderFooter,
  hasUnmaterializedHyperlinkBindings,
  hasUnmaterializedInlineResources,
  patchNotePartXml,
  planStyles,
  publishCanonicalImageResources,
  readOptionalDocPropsXml,
  readRelsOrStub,
  updateCoreProperties,
  withCommentPartContentType,
  withCommentPartRelationship
} from "./rezip.js";
import { DEFAULT_SELECTIVE_SAVE_MAX_BYTES } from "./selectiveSaveFlags.js";
import {
  buildPatchedDocumentXml,
  buildPatchedNoteXml,
  collectAddedNumberingDefs,
  collectParaIds,
  patchNumberingDefinitions
} from "./selectiveXmlPatch.js";
import {
  canReplayCommentsPart,
  hasOwnedCommentsPart,
  planCommentParts,
  serializeComments,
  serializeCommentsExtended
} from "./serializer/commentSerializer.js";
import {
  serializeDocumentPart
} from "./serializer/documentSerializer.js";
import {
  serializeEndnotes,
  serializeFootnotes
} from "./serializer/noteSerializer.js";
import { serializeNumberingXml } from "./serializer/numberingSerializer.js";
import { readRootNamespaceBindings } from "./serializer/partNamespaces.js";
import { createReplayFragmentValidation } from "./storyBlockReplay.js";
import { buildStructuralDocumentPatch } from "./structuralXmlPatch.js";
async function patchNoteParts({
  zip,
  doc,
  candidateIds,
  updates,
  splice
}) {
  const { footnotes, endnotes } = doc.package;
  const remainingIds = new Set(candidateIds);
  if (footnotes === undefined && endnotes === undefined) {
    return remainingIds;
  }
  const findPart = (conventionalLowerPath) => {
    const direct = zip.entry(conventionalLowerPath);
    if (direct) {
      return direct;
    }
    for (const [path, file] of zip.entries().map((archiveEntry) => [archiveEntry.path, archiveEntry])) {
      if (path.toLowerCase() === conventionalLowerPath) {
        return file;
      }
    }
    return null;
  };
  const patchPart = async (elementName, serialize) => {
    const file = findPart(`word/${elementName}s.xml`);
    if (!file) {
      return true;
    }
    const originalXml = await file.text();
    const originalIds = collectParaIds(originalXml);
    switch (splice) {
      case "paragraphs": {
        const partIds = new Set;
        for (const id of remainingIds) {
          if (originalIds.has(id)) {
            partIds.add(id);
          }
        }
        if (partIds.size === 0) {
          return true;
        }
        const patched = buildPatchedNoteXml(originalXml, serialize(), partIds);
        if (patched === null) {
          return false;
        }
        updates.set(file.path, patched);
        for (const id of partIds) {
          remainingIds.delete(id);
        }
        return true;
      }
      case "notes": {
        const serializedIds = collectParaIds(serialize());
        const partIds = new Set([...remainingIds].filter((id) => originalIds.has(id) || serializedIds.has(id)));
        const patch = patchNotePartXml({
          doc,
          elementName,
          originalXml,
          changedParaIds: partIds
        });
        if (patch.type === "refused") {
          return false;
        }
        if (patch.xml !== originalXml) {
          updates.set(file.path, patch.xml);
        }
        for (const id of partIds) {
          remainingIds.delete(id);
        }
        return true;
      }
      default: {
        const unreachable = splice;
        return unreachable;
      }
    }
  };
  if (footnotes !== undefined && !await patchPart("footnote", () => serializeFootnotes(footnotes))) {
    return null;
  }
  if (endnotes !== undefined && !await patchPart("endnote", () => serializeEndnotes(endnotes))) {
    return null;
  }
  return remainingIds;
}
var findZipEntryCaseInsensitive = (zip, lowerPath) => {
  const direct = zip.entry(lowerPath);
  if (direct) {
    return direct;
  }
  for (const [path, file] of zip.entries().map((archiveEntry) => [archiveEntry.path, archiveEntry])) {
    if (path.toLowerCase() === lowerPath) {
      return file;
    }
  }
  return null;
};
var commentsExtendedInfoEqual = (a, b) => {
  if (a.size !== b.size) {
    return false;
  }
  for (const [paraId, infoA] of a) {
    const infoB = b.get(paraId);
    if (!infoB || infoA.parentParaId !== infoB.parentParaId || (infoA.done ?? false) !== (infoB.done ?? false)) {
      return false;
    }
  }
  return true;
};
async function patchCommentsExtended(zip, plan, updates) {
  const desiredXml = serializeCommentsExtended(plan);
  const existing = findZipEntryCaseInsensitive(zip, COMMENTS_EXTENDED_PART_LOWER);
  if (!desiredXml) {
    return existing === null;
  }
  const baselineInfo = existing ? parseCommentsExtended(await existing.text()) : new Map;
  if (commentsExtendedInfoEqual(parseCommentsExtended(desiredXml), baselineInfo)) {
    return true;
  }
  const path = existing?.path ?? COMMENTS_EXTENDED_PART;
  updates.set(path, desiredXml);
  return registerCommentPart({ kind: "commentsExtended", path }, { zip, updates });
}
async function registerCommentPart(part, { zip, updates }) {
  const ctPath = "[Content_Types].xml";
  const ctXml = updates.get(ctPath) ?? await zip.entry(ctPath)?.text();
  if (ctXml === undefined) {
    return false;
  }
  const nextCt = withCommentPartContentType(ctXml, part);
  if (nextCt !== ctXml) {
    updates.set(ctPath, nextCt);
  }
  const relsXml = updates.get(COMMENTS_RELS_PART) ?? await readRelsOrStub(zip, COMMENTS_RELS_PART);
  const nextRels = withCommentPartRelationship(relsXml, part);
  if (nextRels !== relsXml) {
    updates.set(COMMENTS_RELS_PART, nextRels);
  }
  return true;
}
async function patchNumberingPart(zip, doc, updates) {
  const numbering = doc.package.numbering;
  if (!numbering || numbering.abstractNums.length === 0 && numbering.nums.length === 0) {
    return true;
  }
  const conventionalLowerPath = "word/numbering.xml";
  let file = zip.entry(conventionalLowerPath);
  if (!file) {
    for (const [path, entry] of zip.entries().map((archiveEntry) => [archiveEntry.path, archiveEntry])) {
      if (path.toLowerCase() === conventionalLowerPath) {
        file = entry;
        break;
      }
    }
  }
  if (!file) {
    return false;
  }
  const originalXml = await file.text();
  const baselineXml = serializeNumberingXml(parseNumbering(originalXml).definitions);
  const currentXml = serializeNumberingXml(numbering);
  if (currentXml === baselineXml) {
    return true;
  }
  const patched = patchNumberingDefinitions({
    originalXml,
    baselineXml,
    currentXml
  });
  if (patched === null) {
    return false;
  }
  if (patched !== originalXml) {
    updates.set(file.path, patched);
  }
  return true;
}
async function attemptSelectiveSave(doc, originalBuffer, options) {
  const { onDiagnostic, onSelectiveDecline, ...writeOptions } = options;
  const diagnostics = [];
  const result = await writeChangedParts({
    doc,
    originalBuffer,
    options: writeOptions,
    collectDiagnostic: (diagnostic) => diagnostics.push(diagnostic)
  });
  recordSelectiveSaveAttempt(result.type === "written" ? { written: true, structural: options.structuralChange } : {
    written: false,
    structural: options.structuralChange,
    decline: result.decline
  });
  for (const diagnostic of diagnostics)
    onDiagnostic?.(diagnostic);
  switch (result.type) {
    case "written":
      return result.buffer;
    case "declined":
      onSelectiveDecline?.(result.decline);
      return null;
    default: {
      const unreachable = result;
      return unreachable;
    }
  }
}
async function writeChangedParts({
  doc,
  originalBuffer,
  options,
  collectDiagnostic
}) {
  const decline = (details) => ({
    type: "declined",
    decline: details
  });
  doc = withoutExhaustedComments(doc);
  const { changedParaIds, structuralChange, hasUntrackedChanges } = options;
  const maxBytes = options.maxBytes ?? DEFAULT_SELECTIVE_SAVE_MAX_BYTES;
  if (hasUntrackedChanges) {
    return decline({ scope: "package", reason: "untrackedChanges" });
  }
  if (originalBuffer.byteLength > maxBytes) {
    return decline({ scope: "package", reason: "tooLarge" });
  }
  const content = doc.package.document.content;
  if (hasUnmaterializedInlineResources(content)) {
    return decline({
      scope: "part",
      part: "word/document.xml",
      reason: "unmaterializedBodyResource"
    });
  }
  for (const { kind, parts, relationshipType } of [
    {
      kind: "header",
      parts: doc.package.headers,
      relationshipType: RELATIONSHIP_TYPES.header
    },
    {
      kind: "footer",
      parts: doc.package.footers,
      relationshipType: RELATIONSHIP_TYPES.footer
    }
  ]) {
    for (const [rId, part] of parts ?? []) {
      if (!hasUnmaterializedInlineResources(part.content))
        continue;
      const relationship = doc.package.relationships?.get(rId);
      if (relationship?.type === relationshipType && relationship.targetMode !== "External" && relationship.target.length > 0)
        return decline({
          scope: "part",
          part: resolveRelativePath("word/_rels/document.xml.rels", relationship.target),
          reason: "unmaterializedStoryResource"
        });
      return decline({
        scope: "story",
        story: { kind, rId },
        reason: "unmaterializedStoryResource"
      });
    }
  }
  for (const { notes, part } of [
    { notes: doc.package.footnotes, part: "word/footnotes.xml" },
    { notes: doc.package.endnotes, part: "word/endnotes.xml" },
    { notes: doc.package.document.comments, part: "word/comments.xml" }
  ]) {
    if (notes?.some((note) => hasUnmaterializedInlineResources(note.content)))
      return decline({
        scope: "part",
        part,
        reason: "unmaterializedStoryResource"
      });
  }
  if (hasUnmaterializedHeaderFooter(doc)) {
    return decline({ scope: "package", reason: "unmaterializedHeaderFooter" });
  }
  if (hasModelDrivenPictureWatermark(doc)) {
    return decline({ scope: "package", reason: "pictureWatermark" });
  }
  if (withoutOrphanCommentRanges(doc) !== doc) {
    return decline({ scope: "package", reason: "orphanCommentRanges" });
  }
  if (hasUnsynthesizedReplyRanges(doc)) {
    return decline({ scope: "package", reason: "unsynthesizedReplyRanges" });
  }
  if (!validateFolioDocumentModel(doc).valid) {
    return decline({ scope: "package", reason: "invalidModel" });
  }
  const comments = doc.package.document.comments ?? [];
  const hasComments = comments.length > 0;
  const ownsCommentsPart = hasOwnedCommentsPart(doc);
  const commentPlan = planCommentParts(comments);
  try {
    const zip = await readPackageForSave(originalBuffer);
    if (await hasUnmaterializedHyperlinkBindings(doc, zip))
      return decline({ scope: "package", reason: "unmaterializedHyperlink" });
    for (const path of zip.paths()) {
      if (isUnsafePackagePath(path)) {
        return decline({ scope: "package", reason: "unsafePackagePath" });
      }
    }
    if (originalBuffer !== doc.originalBuffer) {
      const sourceParts = new Map;
      for (const [path, file] of zip.entries().map((archiveEntry) => [archiveEntry.path, archiveEntry])) {
        const lowerPath = path.toLowerCase();
        if (!lowerPath.startsWith("word/") || !lowerPath.endsWith(".xml"))
          continue;
        sourceParts.set(path, await file.text());
      }
      for (const [path, xml] of normalizeImportedNumericIds(sourceParts)) {
        if (xml !== sourceParts.get(path))
          zip.set(path, xml);
      }
    }
    await publishCopiedPackageParts({
      document: doc,
      zip,
      compressionLevel: 6
    });
    if (options.bodyAuthority === "canonical") {
      const rebinding = await publishCanonicalImageResources({
        document: doc,
        zip,
        compressionLevel: 6,
        rebind: false
      });
      const part = rebinding.at(0);
      if (part !== undefined)
        return decline({
          scope: "part",
          part,
          reason: "unmaterializedStoryResource"
        });
    }
    const updates = new Map;
    if (changedParaIds.size > 0 || structuralChange) {
      const docXmlFile = zip.entry("word/document.xml");
      if (!docXmlFile) {
        return decline({
          scope: "part",
          part: "word/document.xml",
          reason: "missingDocumentPart"
        });
      }
      const originalDocXml = await docXmlFile.text();
      const fragmentValidation = structuralChange && options.bodyAuthority === "canonical" ? createReplayFragmentValidation() : undefined;
      const serializedDocument = serializeDocumentPart(doc, readRootNamespaceBindings(originalDocXml), {
        xml: originalDocXml,
        bodyAuthority: options.bodyAuthority,
        onDiagnostic: collectDiagnostic,
        fragmentValidation,
        structuralReplay: structuralChange ? "empty-source" : undefined
      });
      const serializedDocXml = serializedDocument.xml;
      const bodyParaIds = collectParaIds(serializedDocXml);
      const originalBodyParaIds = structuralChange ? collectParaIds(originalDocXml) : undefined;
      if (structuralChange && doc.package.numbering) {
        const numberingFile = findZipEntryCaseInsensitive(zip, "word/numbering.xml");
        const baselineNumbering = numberingFile ? serializeNumberingXml(parseNumbering(await numberingFile.text()).definitions) : "";
        const added = collectAddedNumberingDefs(baselineNumbering, serializeNumberingXml(doc.package.numbering));
        if (added.abstractNums.size > 0 || added.nums.size > 0)
          return decline({
            scope: "part",
            part: "word/numbering.xml",
            reason: "addedNumbering"
          });
      }
      const headerFooterParaIds = new Set;
      visitDocxParagraphs({
        documentBody: { content: [] },
        headers: doc.package.headers,
        footers: doc.package.footers
      }, ({ paraId }) => {
        if (paraId !== undefined)
          headerFooterParaIds.add(paraId);
      });
      const bodyChangedIds = new Set;
      const noteCandidateIds = new Set;
      for (const id of changedParaIds) {
        if (bodyParaIds.has(id) || originalBodyParaIds?.has(id)) {
          bodyChangedIds.add(id);
        } else if (!headerFooterParaIds.has(id)) {
          noteCandidateIds.add(id);
        }
      }
      if (noteCandidateIds.size > 0 || structuralChange && options.bodyAuthority === "canonical") {
        const unrouted = await patchNoteParts({
          zip,
          doc,
          candidateIds: noteCandidateIds,
          updates,
          splice: structuralChange ? "notes" : "paragraphs"
        });
        if (unrouted === null || unrouted.size > 0) {
          return decline({ scope: "package", reason: "unroutedParagraphs" });
        }
      }
      if (bodyChangedIds.size > 0 || structuralChange) {
        let patchedDocXml;
        if (structuralChange) {
          const structural = serializedDocument.structuralPatch ?? buildStructuralDocumentPatch({
            originalXml: originalDocXml,
            serializedXml: serializedDocXml,
            changedIds: bodyChangedIds,
            fragmentValidation
          });
          if (structural.type === "declined")
            return decline({
              scope: "part",
              part: "word/document.xml",
              reason: structural.reason
            });
          patchedDocXml = structural.xml;
        } else {
          patchedDocXml = buildPatchedDocumentXml(originalDocXml, serializedDocument, bodyChangedIds);
        }
        if (!patchedDocXml) {
          return decline({
            scope: "part",
            part: "word/document.xml",
            reason: "paragraphPatch"
          });
        }
        updates.set("word/document.xml", patchedDocXml);
      }
    }
    const sourceCommentsFile = findZipEntryCaseInsensitive(zip, "word/comments.xml");
    const commentsPartPath = sourceCommentsFile?.path ?? "word/comments.xml";
    const sourceCommentsXml = sourceCommentsFile ? await sourceCommentsFile.text() : undefined;
    const commentsUnchanged = sourceCommentsXml !== undefined && canReplayCommentsPart(doc, sourceCommentsXml);
    if (!commentsUnchanged && (hasComments || ownsCommentsPart || sourceCommentsFile)) {
      const commentsXml = serializeComments(commentPlan, sourceCommentsXml === undefined ? undefined : readRootNamespaceBindings(sourceCommentsXml));
      if (commentsXml !== sourceCommentsXml) {
        updates.set(commentsPartPath, commentsXml);
      }
    }
    if ((hasComments || ownsCommentsPart) && !await registerCommentPart({ kind: "comments", path: commentsPartPath }, { zip, updates })) {
      return decline({ scope: "package", reason: "packageError" });
    }
    if (!commentsUnchanged && !await patchCommentsExtended(zip, commentPlan, updates)) {
      return decline({
        scope: "part",
        part: COMMENTS_EXTENDED_PART,
        reason: "commentsExtended"
      });
    }
    if (!await patchNumberingPart(zip, doc, updates)) {
      return decline({
        scope: "part",
        part: "word/numbering.xml",
        reason: "numberingPart"
      });
    }
    const styles = await planStyles(doc, zip, options.bodyAuthority);
    switch (styles.type) {
      case "unchanged":
        break;
      case "patch":
        updates.set(styles.path, styles.xml);
        break;
      case "materialize":
        collectDiagnostic({
          type: "selectiveSaveRefused",
          part: "word/styles.xml"
        });
        return decline({
          scope: "part",
          reason: "styleMaterialization",
          part: "word/styles.xml"
        });
      default: {
        const exhaustive = styles;
        return exhaustive;
      }
    }
    for (const [path, xml] of await collectHeaderFooterUpdates(doc, {
      sourceZip: zip,
      onDiagnostic: collectDiagnostic
    })) {
      updates.set(path, xml);
    }
    const corePropsXml = await readOptionalDocPropsXml(zip, "docProps/core.xml");
    if (corePropsXml !== undefined) {
      const updatedCoreProps = updateCoreProperties(corePropsXml, {
        updateModifiedDate: true
      });
      if (updatedCoreProps !== corePropsXml) {
        updates.set("docProps/core.xml", updatedCoreProps);
      }
    }
    if ([...updates.keys()].some((path) => {
      const lowerPath = path.toLowerCase();
      return lowerPath.startsWith("word/") && (lowerPath.endsWith(".xml") || lowerPath.endsWith(".rels"));
    })) {
      const sourceDocumentXml = await findZipEntryCaseInsensitive(zip, "word/document.xml")?.text();
      if (detectDocxConformanceClass(sourceDocumentXml ?? null) === DOCX_CONFORMANCE_CLASSES.STRICT) {
        return decline({
          scope: "part",
          part: "word/document.xml",
          reason: "strictConformance"
        });
      }
    }
    return { type: "written", buffer: await applyUpdatesToZip(zip, updates) };
  } catch {
    return decline({ scope: "package", reason: "packageError" });
  }
}
export {
  attemptSelectiveSave
};
