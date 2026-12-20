// src/compare/inserted-paragraph-content.ts
import {
  applyDocumentOp,
  DOCUMENT_OP_TYPES
} from "@stll/docx-core/ops";
import {
  readModel,
  writableCopy
} from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  RANGE_BOUNDARY_TYPES,
  readStoryOf,
  RELATIONSHIP_ATTRIBUTE
} from "./inline-atoms-model.js";
var PACKAGE_BOUND_TYPES = new Set([
  "footnoteRef",
  "endnoteRef",
  "noteMarker",
  "drawing",
  "shape",
  "inlineSdt",
  "commentReference",
  "insertion",
  "deletion",
  "moveFrom",
  "moveTo"
]);
var isSelfContained = (value, topLevel) => {
  if (Array.isArray(value))
    return value.every((item) => isSelfContained(item, false));
  if (typeof value !== "object" || value === null)
    return true;
  const record = value;
  const type = record["type"];
  if (typeof type === "string") {
    if (PACKAGE_BOUND_TYPES.has(type))
      return false;
    if (!topLevel && RANGE_BOUNDARY_TYPES.has(type))
      return false;
    if ("propertyChanges" in record && record["propertyChanges"] !== undefined)
      return false;
    if ("foldedListNumber" in record && record["foldedListNumber"] !== undefined)
      return false;
    if (type === "hyperlink" && record["rId"] !== undefined) {
      if (typeof record["href"] !== "string")
        return false;
    }
  } else if (record["rId"] !== undefined) {
    return false;
  }
  for (const [key, child] of Object.entries(record)) {
    if (typeof child === "string") {
      if (key === "xml" && RELATIONSHIP_ATTRIBUTE.test(child))
        return false;
      continue;
    }
    if (!isSelfContained(child, false))
      return false;
  }
  return true;
};
var withoutRelationships = (item) => {
  const copy = writableCopy(item);
  const strip = (node) => {
    if (node.type === "hyperlink") {
      delete node.rId;
      node.children.forEach(strip);
      return;
    }
    if (node.type === "inlineWrapper")
      node.content.forEach(strip);
  };
  strip(copy);
  return copy;
};
var restyled = (value, references) => {
  if (Array.isArray(value))
    return value.every((item) => restyled(item, references));
  if (typeof value !== "object" || value === null)
    return true;
  const record = value;
  if (record["type"] === "run") {
    const formatting = record["formatting"];
    const styleId = formatting?.styleId;
    if (formatting !== undefined && styleId !== undefined) {
      if (references?.clearedStyleIds?.has(styleId) === true)
        return false;
      formatting.styleId = references?.styleIdMap.get(styleId) ?? styleId;
    }
  }
  return Object.values(record).every((child) => restyled(child, references));
};
var isTrackedRunContent = (item) => item.type !== "insertion" && item.type !== "deletion" && item.type !== "moveFrom" && item.type !== "moveTo";
var copiedContentOf = (paragraph, styleReferences) => {
  const content = [];
  for (const item of paragraph.paragraph.content) {
    if (RANGE_BOUNDARY_TYPES.has(item.type))
      continue;
    if (!isSelfContained(item, true))
      return null;
    const copy = withoutRelationships(item);
    if (!isTrackedRunContent(copy) || !restyled(copy, styleReferences))
      return null;
    content.push(copy);
  }
  return content.length > 0 ? content : null;
};
var contentInsertedWhole = ({ paragraph }, originalRevisionIdSeed) => paragraph.content.length > 0 && paragraph.content.every((item) => item.type === "insertion" && item.info.id >= originalRevisionIdSeed);
var markInserted = ({ paragraph }, originalRevisionIdSeed) => paragraph.pPrMark?.kind === "ins" && paragraph.pPrMark.info.id >= originalRevisionIdSeed;
var writtenText = ({ leaves }) => leaves.map(({ node }) => {
  switch (node.type) {
    case "text":
      return node.text;
    case "tab":
      return "\t";
    case "break":
      return node.breakType === "page" ? "" : `
`;
    default:
      return "";
  }
}).join("");
var insertedParagraphContentOperations = ({
  document,
  story,
  target,
  revisionStamp,
  originalRevisionIdSeed,
  author,
  styleReferences
}) => {
  const unchanged = {
    operations: [],
    nextRevisionId: revisionStamp.idSeed
  };
  const live = readStoryOf({ document, story });
  const revised = readStoryOf(target);
  if (live.chains.length !== revised.chains.length)
    return unchanged;
  const targetBlocks = new Map(target.snapshot.blocks.map((block) => [block.id, block]));
  const copies = [];
  for (const [index, chain] of live.chains.entries()) {
    const targetChain = revised.chains[index];
    const paragraph = chain.length === 1 ? chain[0] : undefined;
    const targetParagraph = targetChain?.length === 1 ? targetChain[0] : undefined;
    if (paragraph === undefined || targetParagraph === undefined)
      continue;
    if (!contentInsertedWhole(paragraph, originalRevisionIdSeed))
      continue;
    const targetBlock = targetBlocks.get(targetParagraph.paraId);
    if (targetBlock?.text !== writtenText(paragraph))
      continue;
    copies.push({
      paragraph,
      targetParagraph,
      content: copiedContentOf(targetParagraph, styleReferences)
    });
  }
  if (copies.length === 0)
    return unchanged;
  const operations = [];
  let current = readModel(document);
  let nextRevisionId = revisionStamp.idSeed;
  const emit = (op) => {
    const applied = applyDocumentOp(current, op);
    if (applied.isErr())
      return;
    current = applied.value.document;
    operations.push(op);
  };
  for (const { paragraph, targetParagraph, content } of copies) {
    const blockId = paragraph.paraId;
    const revisedMark = targetParagraph.paragraph.formatting?.runProperties;
    const markProperties = revisedMark === undefined ? null : writableCopy(revisedMark);
    if (markInserted(paragraph, originalRevisionIdSeed) && restyled({ type: "run", formatting: markProperties }, styleReferences) && canonicalJson(markProperties) !== canonicalJson(paragraph.paragraph.formatting?.runProperties ?? null))
      emit({
        type: DOCUMENT_OP_TYPES.SET_PARAGRAPH_PROPS,
        story,
        blockId,
        patch: { runProperties: markProperties }
      });
    if (content === null)
      continue;
    const insertionId = nextRevisionId++;
    const before = operations.length;
    emit({
      type: DOCUMENT_OP_TYPES.REPLACE_INLINE,
      story,
      blockId,
      expected: writableCopy(paragraph.paragraph.content),
      content: [
        {
          type: "insertion",
          info: { id: insertionId, author, date: revisionStamp.date },
          content
        }
      ]
    });
    if (operations.length === before)
      nextRevisionId = insertionId;
  }
  return { operations, nextRevisionId };
};
export {
  insertedParagraphContentOperations
};
