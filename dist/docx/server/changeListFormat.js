// src/docx/server/changeListFormat.ts
import { panic, Result } from "better-result";
import {
  isNumberingLevel,
  MAX_REVISION_ID,
  NUMBER_FORMATS
} from "@stll/docx-core/model";
import {
  applyDocumentOps,
  compileEditorIntent,
  DOCUMENT_OP_REFUSAL_REASONS,
  DOCUMENT_OP_TYPES,
  DocumentOpRefusal,
  documentStories,
  editorParagraphGroupsThroughTextBoxes,
  findStoryBody,
  idKey,
  OP_STORIES,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
import { effectiveParagraphNumberingReference } from "../../prosemirror/numberingAttr.js";
import { createStyleResolver } from "../../prosemirror/styles/styleResolver.js";
import { cloneListInstanceWithFormat } from "../listNumberingInstances.js";
import { NO_NUMBERING_IDS_IN_USE } from "../numberingIds.js";
var numberFormats = new Set(NUMBER_FORMATS.filter((format) => format !== "custom"));
var refuse = (reason, message) => Result.err(new DocumentOpRefusal({
  reason,
  message,
  opType: DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS
}));
var referencedNumberingIds = (document) => {
  const ids = new Set;
  const add = (formatting) => {
    for (const reference of [formatting?.numPr, formatting?.numPrFromStyle]) {
      if (reference?.kind === "reference")
        ids.add(reference.numId);
    }
  };
  for (const story of documentStories(document)) {
    for (const { paragraph } of paragraphsThroughTextBoxes(document, story)) {
      add(paragraph.formatting);
      for (const change of paragraph.propertyChanges ?? [])
        add(change.previousFormatting);
    }
  }
  for (const comment of document.package.document.comments ?? [])
    for (const paragraph of comment.content)
      add(paragraph.formatting);
  const styles = document.package.styles;
  add(styles?.docDefaults?.pPr);
  for (const style of styles?.styles ?? []) {
    add(style.pPr);
    for (const part of style.tblStylePr ?? [])
      add(part.pPr);
  }
  return ids;
};
var changeListFormat = (document, {
  sourceNumId,
  level,
  numFmt,
  lvlText,
  start,
  story = OP_STORIES.MAIN,
  paragraphIds,
  mode
}) => {
  if (!Number.isSafeInteger(sourceNumId) || sourceNumId < 1 || sourceNumId > MAX_REVISION_ID)
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.INVALID_OPERATION, "The source list id is invalid.");
  if (!isNumberingLevel(level) || !numberFormats.has(numFmt))
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.INVALID_OPERATION, "The list format or level is invalid.");
  if (start !== undefined && (!Number.isSafeInteger(start) || start < 0))
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.INVALID_OPERATION, "The list start must be a non-negative safe integer.");
  const body = findStoryBody(document, story);
  if (body === undefined)
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.BLOCK_NOT_FOUND, "The list story does not exist.");
  const requested = paragraphIds === undefined ? undefined : new Set(paragraphIds.map(idKey));
  const styles = createStyleResolver(document.package.styles);
  const levels = new Map;
  for (const { paragraph } of paragraphsThroughTextBoxes(document, story)) {
    const { paraId, formatting } = paragraph;
    if (requested !== undefined && (paraId === undefined || !requested.has(idKey(paraId)))) {
      continue;
    }
    const reference = effectiveParagraphNumberingReference({
      numPr: formatting?.numPr,
      numPrFromStyle: formatting?.styleId === undefined ? formatting?.numPrFromStyle : styles.resolveParagraphStyle(formatting.styleId).paragraphFormatting?.numPr
    });
    if (reference === undefined || reference.numId !== sourceNumId)
      continue;
    if (paraId === undefined)
      return refuse(DOCUMENT_OP_REFUSAL_REASONS.INVALID_BLOCK_ID, "A paragraph in the list has no paragraph id.");
    levels.set(idKey(paraId), reference.ilvl ?? 0);
  }
  if (levels.size === 0 || requested !== undefined && requested.size !== levels.size) {
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.BLOCK_NOT_FOUND, "Every selected paragraph must belong to the source list in the specified story.");
  }
  for (const { paragraphs } of editorParagraphGroupsThroughTextBoxes(document, story)) {
    for (const { paraId } of paragraphs.slice(0, -1)) {
      if (paraId === undefined || !levels.has(idKey(paraId)))
        continue;
      return refuse(DOCUMENT_OP_REFUSAL_REASONS.PENDING_PARAGRAPH_JOIN, `Resolve the pending paragraph mark deletion of ${paraId} before changing its list format.`);
    }
  }
  const cloned = cloneListInstanceWithFormat(document.package.numbering, { sourceNumId, level, numFmt, lvlText, start }, { ...NO_NUMBERING_IDS_IN_USE, numIds: referencedNumberingIds(document) });
  const num = cloned?.definitions.nums.find(({ numId }) => numId === cloned.numId);
  const abstractNum = cloned?.definitions.abstractNums.find(({ abstractNumId }) => abstractNumId === num?.abstractNumId);
  if (num === undefined || abstractNum === undefined)
    return refuse(DOCUMENT_OP_REFUSAL_REASONS.STRUCTURE_MISMATCH, "The source list instance or its requested level is undefined.");
  const compiled = compileEditorIntent(document, {
    intent: {
      type: "setList",
      items: [...levels].map(([blockId, ilvl]) => ({
        at: { story, blockId, offset: 0 },
        ilvl
      })),
      target: { type: "new", num, abstractNum }
    },
    mode
  });
  if (compiled.isErr())
    return Result.err(compiled.error);
  const addressed = new Set;
  for (const op of compiled.value.ops) {
    if (op.type !== DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS)
      continue;
    const blockId = idKey(op.blockId);
    const reference = op.patch.numPr;
    if (reference?.kind !== "reference" || reference.numId !== num.numId || levels.get(blockId) !== (reference.ilvl ?? 0))
      panic("A list format change addressed a paragraph outside its members.");
    addressed.add(blockId);
  }
  if (addressed.size !== levels.size)
    panic("A list format change left a member unaddressed.");
  return applyDocumentOps(document, compiled.value.ops);
};
export {
  changeListFormat
};
