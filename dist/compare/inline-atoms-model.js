// src/compare/inline-atoms-model.ts
import { panic } from "better-result";
import { DRAWING_RAW_XML_MODES, relationshipIdOf } from "@stll/docx-core/model";
import {
  applyDocumentOp,
  DOCUMENT_OP_TYPES,
  findStoryBody,
  isCommentAnchorCarrierType,
  packageResourcesOpOf,
  revisionIdDemand
} from "@stll/docx-core/ops";
import {
  drawingXmlWithoutIdentity,
  takeDrawingId,
  usedDrawingIds,
  withDrawingId
} from "../docx/drawingIdNormalization.js";
import { rebindDrawingImageRelationship } from "../docx/drawingRelationships.js";
import { imageExtensionOf } from "../docx/imageExtensions.js";
import { RELATIONSHIP_TYPES } from "../docx/relsParser.js";
import {
  readModel,
  writableCopy
} from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  createNoteReferenceNumbering,
  noteReferenceMarker
} from "../utils/noteReferenceLabels.js";
import { base64ToBytes } from "../utils/textEncoding.js";
import {
  fieldCharacterKey,
  isUnrevisableAnnotationXml
} from "./field-characters.js";
import {
  atomActionRangeCount,
  atomActionTieRank,
  fieldResultOwnershipOf,
  insertionAnchors,
  matchingAtoms,
  MISSING_NOTE_DETAIL,
  ownsFieldResult,
  sameBlockTopology,
  sameSupportedAtoms
} from "./inline-atom-alignment.js";
var describeInlineAtomRefusal = (refusal) => {
  const prefix = "supported inline atoms could not be aligned";
  switch (refusal.reason) {
    case "block-count":
      return `${prefix}: ${String(refusal.live)} reviewed blocks against ${String(refusal.target)} revised blocks`;
    case "note-missing":
      return MISSING_NOTE_DETAIL;
    case "note-reference-differs":
      return `${prefix} at block ${String(refusal.block)}: a kept note reference names another note`;
    case "note-marker-unplaced":
      return `${prefix} at block ${String(refusal.block)}: a note reference marker has no story position`;
    case "note-marker-not-inserted":
      return `${prefix} at block ${String(refusal.block)}: a note reference marker is not inserted text`;
    case "note-reference-unmatched":
      return `${prefix} at block ${String(refusal.block)}: the reviewed block keeps a note reference the revised block lacks`;
    case "block-topology":
      return `${prefix} at block ${String(refusal.block)}: unsupported inline structure differs`;
    case "atom-not-removable":
      return `${prefix} at block ${String(refusal.block)}: an atom to remove is ${refusal.atom === "deleted" ? "already deleted" : "inside a revision the base carries"}`;
    case "insertion-point-missing":
      return `${prefix} at block ${String(refusal.block)}: a revised atom has no position in the reviewed block`;
    case "field-result-unplaced":
      return `${prefix} at block ${String(refusal.block)}: a revised field result runs past the reviewed text`;
    case "field-result-not-replaceable":
      return `${prefix} at block ${String(refusal.block)}: a revised field result is not replaceable text`;
    case "range-collapsed":
      return `${prefix}: a planned ${refusal.action} range collapsed under earlier edits`;
    case "operation-refused":
      return `inline atoms cannot be restored as document operations: ${refusal.refusal ?? "an operation was refused"}`;
    default: {
      const unreachable = refusal;
      return unreachable;
    }
  }
};
var comparePoints = (left, right) => left.order - right.order || left.offset - right.offset || left.zeroWidthBefore - right.zeroWidthBefore;
var childNodesOf = (node) => {
  switch (node.type) {
    case "run":
      return node.content;
    case "hyperlink":
      return node.children;
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
    case "inlineSdt":
    case "inlineWrapper":
      return node.content;
    default:
      return;
  }
};
var leafWidthOf = (node) => {
  switch (node.type) {
    case "text":
      return node.text === "" ? "zeroWidth" : "characters";
    case "noteMarker":
    case "renderedPageBreak":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return "zeroWidth";
    case "preservedInline":
      return node.text === "" ? "zeroWidth" : "unit";
    default:
      return childNodesOf(node) === undefined ? "unit" : "zeroWidth";
  }
};
var offsetWidthOf = (node) => {
  const children = childNodesOf(node);
  if (children !== undefined && children.length > 0)
    return children.reduce((width, child) => width + offsetWidthOf(child), 0);
  if (leafWidthOf(node) === "zeroWidth")
    return 0;
  return node.type === "text" ? node.text.length : 1;
};
var paragraphLeaves = (paragraph) => {
  const leaves = [];
  let position = 0;
  let zeroWidthSeen = 0;
  const walk = (items, { run, link, removed, insertion }) => {
    for (const node of items) {
      const children = childNodesOf(node);
      if (children !== undefined && children.length > 0) {
        walk(children, {
          run: node.type === "run" ? node : run,
          link: node.type === "hyperlink" ? node : link,
          removed: removed || node.type === "deletion" || node.type === "moveFrom",
          insertion: node.type === "insertion" || node.type === "moveTo" ? node.info : insertion
        });
        continue;
      }
      const width = leafWidthOf(node);
      const before = { offset: position, zeroWidthBefore: zeroWidthSeen };
      if (width === "zeroWidth")
        zeroWidthSeen += 1;
      else {
        position += node.type === "text" ? node.text.length : 1;
        zeroWidthSeen = 0;
      }
      leaves.push({
        node,
        width,
        run,
        link,
        removed,
        insertion,
        before,
        after: { offset: position, zeroWidthBefore: zeroWidthSeen }
      });
    }
  };
  walk(paragraph.content, {
    run: undefined,
    link: undefined,
    removed: false,
    insertion: undefined
  });
  return leaves;
};
var NO_TEXT_BOXES = new Set;
var isShapeWithText = (node) => node.type === "shape" && node.shape.textBody !== undefined;
var textBoxesOf = (leaves) => leaves.flatMap(({ node, removed }) => node.type === "shape" && node.shape.textBody !== undefined ? [{ shape: node, blocks: node.shape.textBody.content, removed }] : []);
var standsAsItsTextBoxes = ({
  paragraph,
  leaves,
  removedTextBoxes
}) => paragraph.sectionProperties === undefined && leaves.some(({ node }) => isShapeWithText(node) && !removedTextBoxes.has(node)) && leaves.every(({ node }) => isShapeWithText(node));
var RANGE_BOUNDARY_TYPES = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var removesMark = (paragraph) => paragraph.pPrMark?.kind === "del" || paragraph.pPrMark?.kind === "moveFrom";
var BLOCK_ROLES = {
  paragraph: "content",
  table: "content",
  blockSdt: "content",
  blockCustomXml: "content",
  preservedBlock: "content",
  bookmarkStart: "boundary",
  bookmarkEnd: "boundary",
  commentRangeStart: "boundary",
  commentRangeEnd: "boundary",
  moveFromRangeStart: "boundary",
  moveFromRangeEnd: "boundary",
  moveToRangeStart: "boundary",
  moveToRangeEnd: "boundary"
};
var holdsWordsOnAcceptance = ({
  leaves
}) => leaves.some(({ node, removed }) => !removed && node.type !== "run" && !RANGE_BOUNDARY_TYPES.has(node.type) && !isCommentAnchorCarrierType(node.type));
var runInCellReceives = (table) => {
  let block = table;
  while (block?.type === "table") {
    const row = block.rows.at(0);
    const cell = row?.cells.at(0);
    if (row === undefined || cell === undefined || row.structuralChange !== undefined || cell.structuralChange !== undefined)
      return false;
    block = cell.content.find((entry) => BLOCK_ROLES[entry.type] === "content");
  }
  return block?.type === "paragraph";
};
var tableGoesOnAcceptance = (block) => block.type === "table" && block.rows.length > 0 && block.rows.every((row) => row.structuralChange?.type === "tableRowDeletion");
var blockJoinedAfter = (list, index) => {
  for (let at = index + 1;at < list.length; at += 1) {
    const block = list[at];
    if (block && BLOCK_ROLES[block.type] === "content" && !tableGoesOnAcceptance(block))
      return block;
  }
  return;
};
var readStory = (blocks, removedTextBoxes) => {
  const chains = [];
  const paragraphs = [];
  let pending = [];
  let standingTextBoxes = 0;
  const visit = (list, removed) => {
    for (const [index, block] of list.entries()) {
      switch (block.type) {
        case "paragraph": {
          const paraId = block.paraId ?? panic("A canonical paragraph has no paragraph id", { index });
          const leaves = paragraphLeaves(block);
          const read = {
            paragraph: block,
            paraId,
            order: paragraphs.length,
            leaves
          };
          paragraphs.push(read);
          if (removed)
            break;
          const textBoxes = textBoxesOf(leaves);
          if (!standsAsItsTextBoxes({
            paragraph: block,
            leaves,
            removedTextBoxes
          })) {
            pending.push(read);
            const next = blockJoinedAfter(list, index);
            const joins = removesMark(block) && next?.type === "paragraph";
            const besideTable = !joins && removesMark(block) && block.sectionProperties === undefined && next?.type === "table";
            const holdsWords = besideTable && pending.some(holdsWordsOnAcceptance);
            if (besideTable && !holdsWords)
              pending = [];
            else if (!joins && !(besideTable && runInCellReceives(next))) {
              chains.push(pending);
              pending = [];
            }
          }
          for (const textBox of textBoxes) {
            const gone = textBox.removed || removedTextBoxes.has(textBox.shape);
            if (!gone)
              standingTextBoxes += 1;
            visit(textBox.blocks, gone);
          }
          break;
        }
        case "table":
          for (const row of block.rows) {
            const rowRemoved = removed || row.structuralChange?.type === "tableRowDeletion";
            for (const cell of row.cells)
              visit(cell.content, rowRemoved || cell.structuralChange?.type === "tableCellDeletion");
          }
          break;
        case "blockSdt":
        case "blockCustomXml":
          visit(block.content, removed);
          break;
        case "preservedBlock":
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
          const unreachable = block;
          return unreachable;
        }
      }
    }
  };
  visit(blocks, false);
  if (pending.length > 0)
    chains.push(pending);
  return {
    chains,
    paragraphs,
    removedTextBoxes,
    standingTextBoxes
  };
};
var readStoryOf = ({ document, story }, removedTextBoxes = NO_TEXT_BOXES) => {
  const body = findStoryBody(readModel(document), story);
  return readStory(body?.content ?? [], removedTextBoxes);
};
var fieldResultRuns = (field) => field.type === "simpleField" ? field.content.filter((item) => item.type === "run") : field.fieldResult;
var fieldFormattingOf = (field) => {
  const results = fieldResultRuns(field);
  const first = results.find((run) => run.formatting !== undefined);
  if (first?.formatting !== undefined)
    return first.formatting;
  return field.type === "complexField" && results.length === 0 ? field.formatting : undefined;
};
var CONTROL_TEXT_BY_RUN_CONTENT = {
  tab: "\t",
  softHyphen: "­",
  noBreakHyphen: "‑"
};
var fieldResultText = (field) => {
  let text = "";
  for (const run of fieldResultRuns(field)) {
    for (const content of run.content) {
      if (content.type === "text")
        text += content.text;
      else if (content.type === "break" && content.breakType !== "page")
        text += `
`;
      else if (content.type === "tab" || content.type === "softHyphen" || content.type === "noBreakHyphen")
        text += CONTROL_TEXT_BY_RUN_CONTENT[content.type];
    }
  }
  return text;
};
var runCarriesIdentity = (run) => run.preservedAttributes !== undefined || run.formatting?.preserved !== undefined || run.formatting !== undefined && Object.keys(run.formatting).length === 0 || run.content.some((content) => content.type === "break" && content.breakType === "page") || run.content.length > 1 && run.content.some((content) => content.type !== "text");
var isPlainField = (field) => {
  if (field.type === "simpleField" && field.content.some((item) => item.type !== "run"))
    return false;
  let formatting;
  for (const run of fieldResultRuns(field)) {
    if (runCarriesIdentity(run))
      return false;
    for (const content of run.content) {
      if (content.type !== "text")
        return false;
      if (content.text === "")
        continue;
      const own = canonicalJson(run.formatting);
      formatting ??= own;
      if (formatting !== own)
        return false;
    }
  }
  return true;
};
var fieldFacts = (field) => {
  const displayText = fieldResultText(field);
  const results = fieldResultRuns(field);
  const emptyResultRuns = displayText === "" && results.length > 0 && (field.type === "complexField" || field.content.length === results.length) && results.every((run) => run.content.every((item) => item.type === "text" && item.text === "")) ? results : undefined;
  const fieldResultIsFallback = field.type === "complexField" ? field.fieldResultIsFallback : undefined;
  return {
    fieldType: field.fieldType,
    instruction: field.instruction,
    displayText,
    fldLock: field.fldLock,
    dirty: field.dirty,
    fieldResultIsFallback,
    formFieldDataXml: field.type === "complexField" ? field.formFieldDataXml : undefined,
    emptyResultRuns,
    ...fieldResultIsFallback === undefined ? {} : { fieldKind: field.type === "simpleField" ? "simple" : "complex" }
  };
};
var COMPARISON_IMAGE_RELATIONSHIP = relationshipIdOf("rId_img_compare") ?? panic("The comparison's picture relationship names nothing.");
var detachedDrawing = (drawing) => {
  const { image } = drawing;
  if (image.src?.startsWith("data:") !== true || image.hlinkRId !== undefined || image.hlinkHref !== undefined)
    return null;
  const rawXml = drawing.rawXml === undefined ? undefined : rebindDrawingImageRelationship({
    xml: drawing.rawXml,
    previousId: image.rId === undefined ? "" : String(image.rId),
    nextId: COMPARISON_IMAGE_RELATIONSHIP
  });
  if (rawXml === null)
    return null;
  return {
    ...drawing,
    image: { ...image, rId: COMPARISON_IMAGE_RELATIONSHIP },
    ...rawXml === undefined ? {} : { rawXml }
  };
};
var ownFormatting = (run) => run?.formatting !== undefined && Object.keys(run.formatting).length > 0 ? run.formatting : undefined;
var drawingKey = (drawing, run) => canonicalJson({
  type: "image",
  image: { ...drawing.image, id: undefined, filename: undefined },
  rawXml: drawing.rawXml === undefined ? undefined : drawingXmlWithoutIdentity(drawing.rawXml),
  rawXmlMode: drawing.rawXmlMode,
  rawImageFingerprint: drawing.rawXmlMode === DRAWING_RAW_XML_MODES.PRESERVE_ONLY ? undefined : drawing.rawImageFingerprint,
  runFormatting: ownFormatting(run)
});
var runWith = (run, content) => ({
  type: "run",
  ...run?.formatting === undefined ? {} : { formatting: run.formatting },
  content: [content]
});
var RELATIONSHIP_ATTRIBUTE = /\br:[A-Za-z]+\s*=/u;
var isRestorablePreservedRun = (xml) => !RELATIONSHIP_ATTRIBUTE.test(xml);
var inLinkOf = (link, content) => {
  if (link === undefined || content.type === "simpleField")
    return content;
  const { children: _children, ...attributes } = link;
  return { ...attributes, children: [content] };
};
var supportedAtomOf = (leaf) => {
  const { node, run, link } = leaf;
  switch (node.type) {
    case "text":
      if (node.text === "" || run?.formatting?.hidden !== true)
        return null;
      return {
        key: canonicalJson({
          type: "hiddenText",
          text: node.text,
          runFormatting: ownFormatting(run)
        }),
        resultText: null,
        content: inLinkOf(link, runWith(run, node))
      };
    case "preservedInline": {
      if (node.text !== "" || node.foldedListNumber !== undefined)
        return null;
      const key = fieldCharacterKey(node.xml);
      return key === null ? null : { key, resultText: null, content: node };
    }
    case "preservedXml": {
      if (node.text !== "")
        return null;
      const key = fieldCharacterKey(node.xml);
      if (key !== null)
        return { key, resultText: null, content: runWith(run, node) };
      if (!isRestorablePreservedRun(node.xml))
        return null;
      return {
        key: canonicalJson({
          type: "preservedRun",
          xml: node.xml,
          runFormatting: ownFormatting(run)
        }),
        resultText: null,
        content: inLinkOf(link, runWith(run, node))
      };
    }
    case "simpleField":
    case "complexField":
      if (!isPlainField(node))
        return null;
      return {
        key: canonicalJson({ type: "field", ...fieldFacts(node) }),
        resultText: fieldResultText(node),
        content: inLinkOf(link, node)
      };
    case "break": {
      if (node.breakType !== "page")
        return null;
      return {
        key: canonicalJson({ type: "pageBreakRun", clear: node.clear }),
        resultText: null,
        content: runWith(run, node)
      };
    }
    case "symbol":
      return {
        key: canonicalJson({
          type: "symbol",
          font: node.font,
          char: node.char,
          runFormatting: ownFormatting(run)
        }),
        resultText: null,
        content: inLinkOf(link, runWith(run, node))
      };
    case "drawing": {
      const detached = detachedDrawing(node);
      if (detached === null)
        return null;
      return {
        key: drawingKey(detached, run),
        resultText: null,
        content: runWith(run, detached)
      };
    }
    default:
      return null;
  }
};
var unsupportedTopologyKeyOf = (leaf) => {
  const { node, run } = leaf;
  if (RANGE_BOUNDARY_TYPES.has(node.type))
    return null;
  if (node.type === "preservedInline" && node.text === "" && isUnrevisableAnnotationXml(node.xml))
    return null;
  switch (node.type) {
    case "text":
    case "renderedPageBreak":
    case "footnoteRef":
    case "endnoteRef":
    case "softHyphen":
    case "noBreakHyphen":
      return null;
    case "simpleField":
    case "complexField":
      return `structuredField:${canonicalJson(fieldFacts(node))}`;
    case "drawing":
      return `image:${drawingKey(node, run)}`;
    case "shape":
      return node.shape.textBody === undefined ? `shape:${canonicalJson({ shape: node, runFormatting: ownFormatting(run) })}` : `textBoxAnchor:${canonicalJson(ownFormatting(run))}`;
    case "break":
      return `hardBreak:${canonicalJson(node)}`;
    default:
      return childNodesOf(node) === undefined ? `${node.type}:${canonicalJson(node)}` : null;
  }
};
var isHidden = (leaf) => {
  switch (leaf.node.type) {
    case "simpleField":
    case "complexField":
      return fieldFormattingOf(leaf.node)?.hidden === true;
    default:
      return leaf.run?.formatting?.hidden === true;
  }
};
var pointBefore = ({
  leaf,
  paragraph
}) => ({
  paraId: paragraph.paraId,
  order: paragraph.order,
  ...leaf.before
});
var pointAfter = ({
  leaf,
  paragraph
}) => ({
  paraId: paragraph.paraId,
  order: paragraph.order,
  ...leaf.after
});
var paragraphStart = (paragraph) => ({
  paraId: paragraph.paraId,
  order: paragraph.order,
  offset: 0,
  zeroWidthBefore: 0
});
var pastRemoved = ({
  chain,
  paragraphIndex,
  leafIndex,
  point
}) => {
  let current = point;
  let paragraphAt = paragraphIndex;
  let leafAt = leafIndex;
  for (;; ) {
    const paragraph = chain[paragraphAt];
    if (paragraph === undefined)
      return current;
    const leaf = paragraph.leaves[leafAt];
    if (leaf === undefined) {
      const next = chain[paragraphAt + 1];
      if (next === undefined)
        return current;
      paragraphAt += 1;
      leafAt = 0;
      current = paragraphStart(next);
      continue;
    }
    if (!leaf.removed)
      return current;
    current = pointAfter({ leaf, paragraph });
    leafAt += 1;
  }
};
var pastLeaf = (chain, at) => pastRemoved({
  chain,
  paragraphIndex: at.paragraphIndex,
  leafIndex: at.leafIndex + 1,
  point: pointAfter(at)
});
var pastCharacter = (block, index) => {
  const character = block.characters[index];
  const before = block.offsets[index];
  if (character === undefined || before === undefined)
    return;
  return character.last ? pointAfter(character.at) : { ...before, offset: before.offset + 1, zeroWidthBefore: 0 };
};
var readBlock = ({
  chain,
  removedTextBoxes,
  fieldResults,
  noteReferences
}) => {
  const survivor = chain.at(-1) ?? panic("An accepted block has a paragraph");
  let text = "";
  const offsets = [];
  const characters = [];
  const supported = [];
  const unsupportedTopology = [];
  const references = [];
  const labels = noteReferences === "sourceText" ? undefined : noteReferences;
  let localNumbering;
  let lastContributing;
  const append = (shown, at) => {
    if (shown === "")
      return;
    const before = pointBefore(at);
    for (let index = 0;index < shown.length; index++) {
      offsets.push(before);
      characters.push({ at, last: index === shown.length - 1 });
    }
    text += shown;
    lastContributing = at;
  };
  for (const [paragraphIndex, paragraph] of chain.entries()) {
    for (const [leafIndex, leaf] of paragraph.leaves.entries()) {
      if (leaf.removed)
        continue;
      const at = { leaf, paragraph, paragraphIndex, leafIndex };
      const { node } = leaf;
      if (removedTextBoxes.has(node))
        continue;
      const atom = supportedAtomOf(leaf);
      if (atom !== null)
        supported.push({ ...atom, offset: text.length, at });
      else {
        const key = unsupportedTopologyKeyOf(leaf);
        if (key !== null)
          unsupportedTopology.push({ offset: text.length, key });
      }
      if (isHidden(leaf))
        continue;
      switch (node.type) {
        case "text": {
          const before = pointBefore(at);
          for (let index = 0;index < node.text.length; index++) {
            offsets.push(index === 0 ? before : {
              ...before,
              offset: before.offset + index,
              zeroWidthBefore: 0
            });
            characters.push({ at, last: index === node.text.length - 1 });
          }
          text += node.text;
          lastContributing = at;
          break;
        }
        case "footnoteRef":
        case "endnoteRef": {
          const reference = {
            noteType: node.type === "endnoteRef" ? "endnote" : "footnote",
            noteId: String(node.id)
          };
          if (labels === undefined) {
            append(reference.noteId, at);
            break;
          }
          const label = labels.labelOf(reference) ?? noteReferenceMarker(reference.noteType, (localNumbering ??= createNoteReferenceNumbering()).next(reference.noteType, reference.noteId).displayNumber);
          references.push({
            ...reference,
            offset: text.length,
            length: label.length,
            reference: node
          });
          append(label, at);
          break;
        }
        case "tab":
        case "softHyphen":
        case "noBreakHyphen":
          append(CONTROL_TEXT_BY_RUN_CONTENT[node.type], at);
          break;
        case "break":
          if (node.breakType !== "page")
            append(`
`, at);
          break;
        case "simpleField":
        case "complexField":
          if (atom === null || fieldResults === "text")
            append(fieldResultText(node), at);
          break;
        default:
          break;
      }
    }
  }
  const first = chain.at(0) ?? survivor;
  offsets.push(lastContributing === undefined ? pastRemoved({
    chain,
    paragraphIndex: 0,
    leafIndex: 0,
    point: paragraphStart(first)
  }) : pastLeaf(chain, lastContributing));
  return {
    blockType: "paragraph",
    chain,
    cleanText: text,
    offsets,
    characters,
    supported,
    unsupportedTopology,
    noteReferences: references,
    survivor
  };
};
var readBlocks = (reading, fieldResults, noteReferences) => reading.chains.map((chain) => readBlock({
  chain,
  removedTextBoxes: reading.removedTextBoxes,
  fieldResults,
  noteReferences
}));
var noteReferenceKey = ({
  noteType,
  noteId
}) => `${noteType}:${noteId}`;
var allLeaves = (reading) => reading.paragraphs.flatMap(({ leaves }) => leaves);
var referencedNotesOf = (reading) => {
  const notes = new Set;
  for (const { node } of allLeaves(reading))
    if (node.type === "footnoteRef" || node.type === "endnoteRef")
      notes.add(noteReferenceKey({
        noteType: node.type === "endnoteRef" ? "endnote" : "footnote",
        noteId: String(node.id)
      }));
  return notes;
};
var hasNoteReference = (reading) => allLeaves(reading).some(({ node }) => node.type === "footnoteRef" || node.type === "endnoteRef");
var hasSupportedAtom = (reading) => allLeaves(reading).some(({ node, run }) => {
  switch (node.type) {
    case "text":
      return node.text !== "" && run?.formatting?.hidden === true;
    case "simpleField":
    case "complexField":
      return isPlainField(node);
    case "break":
      return node.breakType === "page";
    case "drawing":
    case "symbol":
      return true;
    case "preservedInline":
      return node.text === "" && node.foldedListNumber === undefined && fieldCharacterKey(node.xml) !== null;
    case "preservedXml":
      return node.text === "" && (fieldCharacterKey(node.xml) !== null || isRestorablePreservedRun(node.xml));
    default:
      return false;
  }
});
var wroteNoteReferenceMarker = (reading, originalRevisionIdSeed) => allLeaves(reading).some(({ node, insertion }) => node.type === "text" && node.text.includes("[^") && insertion !== undefined && insertion.id >= originalRevisionIdSeed);
var leavesBetween = (paragraph, from, to) => paragraph.leaves.filter(({ before, after, width }) => width === "zeroWidth" && before.offset > from && before.offset < to || width !== "zeroWidth" && before.offset < to && after.offset > from);
var textRangeDisposition = ({
  paragraphs,
  from,
  to,
  expectedText,
  originalRevisionIdSeed
}) => {
  if (from.paraId !== to.paraId || from.offset >= to.offset)
    return null;
  const paragraph = paragraphs.get(from.paraId);
  if (paragraph === undefined)
    return null;
  let text = "";
  let disposition;
  for (const leaf of leavesBetween(paragraph, from.offset, to.offset)) {
    if (leaf.node.type !== "text" || leaf.removed)
      return null;
    const start = Math.max(from.offset, leaf.before.offset);
    const end = Math.min(to.offset, leaf.after.offset);
    text += leaf.node.text.slice(start - leaf.before.offset, end - leaf.before.offset);
    let current = "retained";
    if (leaf.insertion !== undefined) {
      if (leaf.insertion.id < originalRevisionIdSeed)
        return null;
      current = "inserted";
    }
    if (disposition !== undefined && disposition !== current)
      return null;
    disposition = current;
  }
  return text === expectedText ? disposition ?? null : null;
};
var atomDisposition = (leaf, originalRevisionIdSeed) => {
  if (leaf.removed)
    return "deleted";
  if (leaf.insertion === undefined)
    return "retained";
  return leaf.insertion.id >= originalRevisionIdSeed ? "inserted" : "inserted-in-base";
};
var isRemovable = (disposition) => disposition !== "deleted" && disposition !== "inserted-in-base";
var emptyTextBoxesOf = (reading, originalRevisionIdSeed) => new Set(allLeaves(reading).flatMap((leaf) => {
  const { node } = leaf;
  if (node.type !== "shape" || !node.shape.textBody || !isRemovable(atomDisposition(leaf, originalRevisionIdSeed)))
    return [];
  const empty = node.shape.textBody.content.every((block) => BLOCK_ROLES[block.type] === "boundary" || block.type === "paragraph" && !holdsWordsOnAcceptance({ leaves: paragraphLeaves(block) }));
  return empty ? [node] : [];
}));
var actionRangeCount = (action) => {
  switch (action.kind) {
    case "replace-text":
      return atomActionRangeCount(action.textDisposition);
    case "replace-atom":
      return atomActionRangeCount(action.atomDisposition);
    case "insert":
    case "delete":
    case "note-reference":
      return atomActionRangeCount(null);
    default: {
      const unreachable = action;
      return unreachable;
    }
  }
};
var targetBlockIdOf = (snapshot, block) => Object.hasOwn(snapshot.anchors, block.survivor.paraId) ? block.survivor.paraId : undefined;
var mapPoint = (edits, point, assoc) => {
  let { offset, zeroWidthBefore } = point;
  for (const edit of edits.get(point.paraId) ?? []) {
    if (edit.zeroWidthBefore !== undefined) {
      if (offset === edit.offset && (zeroWidthBefore > edit.zeroWidthBefore || zeroWidthBefore === edit.zeroWidthBefore && assoc > 0))
        zeroWidthBefore += 1;
      continue;
    }
    const end = edit.offset + edit.deleted;
    if (offset < edit.offset)
      continue;
    if (offset > end) {
      offset += edit.inserted - edit.deleted;
      continue;
    }
    let side = assoc;
    if (edit.deleted > 0 && offset === edit.offset)
      side = -1;
    else if (edit.deleted > 0 && offset === end)
      side = 1;
    const mapped = side < 0 ? edit.offset : edit.offset + edit.inserted;
    if (mapped !== offset)
      zeroWidthBefore = 0;
    offset = mapped;
  }
  return { ...point, offset, zeroWidthBefore };
};
var matchInlineAtomsOnModel = ({
  document,
  story,
  target,
  revisionStamp,
  originalRevisionIdSeed,
  author,
  maxRanges,
  noteReferenceLabels,
  baseNotes
}) => {
  if (!Number.isSafeInteger(maxRanges) || maxRanges < 0)
    return { status: "budget-exceeded" };
  const read = readStoryOf({ document, story });
  const revised = readStoryOf(target);
  const emptyTextBoxes = emptyTextBoxesOf(read, originalRevisionIdSeed);
  const removesTextBoxes = emptyTextBoxes.size > 0 && read.standingTextBoxes - emptyTextBoxes.size === revised.standingTextBoxes;
  const live = removesTextBoxes ? readStoryOf({ document, story }, emptyTextBoxes) : read;
  const restoresNoteReferences = wroteNoteReferenceMarker(live, originalRevisionIdSeed) && hasNoteReference(revised);
  const noteReferences = restoresNoteReferences ? noteReferenceLabels : "sourceText";
  const unchanged = {
    status: "matched",
    operations: [],
    nextRevisionId: revisionStamp.idSeed,
    changedTargetBlockIds: [],
    rangeCount: 0
  };
  if (!restoresNoteReferences && !removesTextBoxes && !hasSupportedAtom(live) && !hasSupportedAtom(revised))
    return unchanged;
  const liveBlocks = readBlocks(live, "text", noteReferences);
  const targetBlocks = readBlocks(revised, "text", noteReferences);
  if (liveBlocks.length !== targetBlocks.length)
    return {
      status: "unalignable",
      refusal: {
        reason: "block-count",
        live: liveBlocks.length,
        target: targetBlocks.length
      }
    };
  const paragraphs = new Map(live.paragraphs.map((paragraph) => [paragraph.paraId, paragraph]));
  const actions = [];
  let rangeCount = 0;
  const planAction = (action) => {
    const nextRangeCount = rangeCount + actionRangeCount(action);
    if (nextRangeCount > maxRanges)
      return false;
    rangeCount = nextRangeCount;
    actions.push(action);
    return true;
  };
  for (const paragraph of live.paragraphs)
    for (const leaf of paragraph.leaves) {
      if (!live.removedTextBoxes.has(leaf.node))
        continue;
      const disposition = atomDisposition(leaf, originalRevisionIdSeed);
      if (!isRemovable(disposition))
        return panic("A text box read as gone is one no removal carries", {
          disposition
        });
      const at = { leaf, paragraph };
      if (!planAction({
        kind: "delete",
        from: pointBefore(at),
        to: pointAfter(at),
        disposition,
        targetBlockId: undefined
      }))
        return { status: "budget-exceeded" };
    }
  let referencedNotes;
  let omittedLiveBlocks;
  let omittedTargetBlocks;
  for (const [index, fullLive] of liveBlocks.entries()) {
    const fullTarget = targetBlocks[index];
    if (!fullTarget)
      return {
        status: "unalignable",
        refusal: {
          reason: "block-count",
          live: liveBlocks.length,
          target: targetBlocks.length
        }
      };
    const refuse = (reason) => ({
      status: "unalignable",
      refusal: { reason, block: index }
    });
    const targetBlockId = targetBlockIdOf(target.snapshot, fullTarget);
    if ((fullLive.noteReferences.length > 0 || fullTarget.noteReferences.length > 0) && fullLive.cleanText === fullTarget.cleanText) {
      const kept = new Map(fullLive.noteReferences.map((reference) => [
        reference.offset,
        reference
      ]));
      for (const reference of fullTarget.noteReferences) {
        const liveReference = kept.get(reference.offset);
        if (liveReference) {
          kept.delete(reference.offset);
          if (noteReferenceKey(liveReference) !== noteReferenceKey(reference) || liveReference.length !== reference.length)
            return refuse("note-reference-differs");
          continue;
        }
        referencedNotes ??= baseNotes ?? referencedNotesOf(live);
        if (!referencedNotes.has(noteReferenceKey(reference)))
          return refuse("note-missing");
        const from = fullLive.offsets[reference.offset];
        const to = pastCharacter(fullLive, reference.offset + reference.length - 1);
        const written = fullLive.characters[reference.offset]?.at.leaf;
        if (from === undefined || to === undefined || written === undefined)
          return refuse("note-marker-unplaced");
        const disposition = textRangeDisposition({
          paragraphs,
          from,
          to,
          expectedText: fullTarget.cleanText.slice(reference.offset, reference.offset + reference.length),
          originalRevisionIdSeed
        });
        if (disposition !== "inserted" || written.insertion === undefined)
          return refuse("note-marker-not-inserted");
        if (!planAction({
          kind: "note-reference",
          from,
          to,
          content: runWith(written.run, reference.reference),
          insertion: written.insertion,
          targetBlockId
        }))
          return { status: "budget-exceeded" };
      }
      if (kept.size > 0)
        return refuse("note-reference-unmatched");
    }
    if (fullLive.supported.length === 0 && fullTarget.supported.length === 0)
      continue;
    if (sameSupportedAtoms(fullLive, fullTarget))
      continue;
    let liveBlock = fullLive;
    let targetBlock = fullTarget;
    let fieldResults = "text";
    if (!sameBlockTopology(liveBlock, targetBlock)) {
      omittedLiveBlocks ??= readBlocks(live, "omitted", noteReferences);
      omittedTargetBlocks ??= readBlocks(revised, "omitted", noteReferences);
      const omittedLive = omittedLiveBlocks[index];
      const omittedTarget = omittedTargetBlocks[index];
      if (!omittedLive || !omittedTarget || !sameBlockTopology(omittedLive, omittedTarget))
        return refuse("block-topology");
      liveBlock = omittedLive;
      targetBlock = omittedTarget;
      fieldResults = "omitted";
    }
    const matches = matchingAtoms({
      live: liveBlock.supported,
      target: targetBlock.supported
    });
    const matchedLive = new Set(matches.map(([liveIndex]) => liveIndex));
    const matchedTarget = new Set(matches.map(([, targetIndex]) => targetIndex));
    const anchors = insertionAnchors({
      live: liveBlock.supported,
      target: targetBlock.supported,
      matches
    });
    const liveFieldResultOwnership = fieldResultOwnershipOf(liveBlock.supported);
    const targetFieldResultOwnership = fieldResultOwnershipOf(targetBlock.supported);
    for (const [liveIndex, atom] of liveBlock.supported.entries()) {
      if (matchedLive.has(liveIndex))
        continue;
      const from = pointBefore(atom.at);
      const to = pointAfter(atom.at);
      const { resultText } = atom;
      if (fieldResults === "text" && resultText && !ownsFieldResult({
        ownership: targetFieldResultOwnership,
        offset: atom.offset,
        resultText
      })) {
        const disposition = atomDisposition(atom.at.leaf, originalRevisionIdSeed);
        if (!isRemovable(disposition))
          return {
            status: "unalignable",
            refusal: {
              reason: "atom-not-removable",
              block: index,
              atom: disposition
            }
          };
        const field = atom.at.leaf.node;
        if (!planAction({
          kind: "replace-atom",
          from,
          to,
          text: resultText,
          atomDisposition: disposition,
          formatting: field.type === "simpleField" || field.type === "complexField" ? fieldFormattingOf(field) : undefined,
          targetBlockId
        }))
          return { status: "budget-exceeded" };
        continue;
      }
      const disposition = atomDisposition(atom.at.leaf, originalRevisionIdSeed);
      if (!isRemovable(disposition))
        return {
          status: "unalignable",
          refusal: {
            reason: "atom-not-removable",
            block: index,
            atom: disposition
          }
        };
      if (!planAction({ kind: "delete", from, to, disposition, targetBlockId }))
        return { status: "budget-exceeded" };
    }
    for (const [targetIndex, atom] of targetBlock.supported.entries()) {
      if (matchedTarget.has(targetIndex))
        continue;
      const anchor = anchors.get(targetIndex);
      const anchorAtom = anchor === undefined ? undefined : liveBlock.supported[anchor.liveIndex];
      let from;
      if (anchor === undefined || anchorAtom === undefined)
        from = liveBlock.offsets[atom.offset];
      else
        from = anchor.side === "before" ? pointBefore(anchorAtom.at) : pastLeaf(liveBlock.chain, anchorAtom.at);
      if (from === undefined)
        return refuse("insertion-point-missing");
      const { resultText } = atom;
      if (fieldResults === "text" && resultText && !ownsFieldResult({
        ownership: liveFieldResultOwnership,
        offset: atom.offset,
        resultText
      })) {
        const to = pastCharacter(liveBlock, atom.offset + resultText.length - 1);
        if (to === undefined)
          return refuse("field-result-unplaced");
        const textDisposition = textRangeDisposition({
          paragraphs,
          from,
          to,
          expectedText: resultText,
          originalRevisionIdSeed
        });
        if (textDisposition === null)
          return refuse("field-result-not-replaceable");
        if (!planAction({
          kind: "replace-text",
          from,
          to,
          content: atom.content,
          textDisposition,
          targetBlockId
        }))
          return { status: "budget-exceeded" };
        continue;
      }
      if (!planAction({
        kind: "insert",
        from,
        content: atom.content,
        targetBlockId
      }))
        return { status: "budget-exceeded" };
    }
  }
  return writeActions({
    document,
    actions,
    story,
    author,
    revisionStamp,
    rangeCount
  });
};
var PICTURE_DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/iu;
var insertedPictureOf = (content) => {
  if (content.type !== "run")
    return;
  const drawing = content.content.at(0);
  return drawing?.type === "drawing" && drawing.image.rId === COMPARISON_IMAGE_RELATIONSHIP ? drawing : undefined;
};
var writeActions = ({
  document,
  actions,
  story,
  author,
  revisionStamp,
  rangeCount
}) => {
  const operations = [];
  let current = readModel(document);
  const edits = new Map;
  const changedTargetBlockIds = new Set;
  let nextRevisionId = revisionStamp.idSeed;
  let refusal;
  let drawingIds;
  const stamp = () => ({
    id: nextRevisionId++,
    author,
    date: revisionStamp.date
  });
  const position = (point) => ({
    story,
    blockId: point.paraId,
    offset: point.offset,
    zeroWidthBefore: point.zeroWidthBefore
  });
  const record = (point, edit) => {
    const list = edits.get(point.paraId);
    if (list === undefined)
      edits.set(point.paraId, [edit]);
    else
      list.push(edit);
  };
  const emit = (op) => {
    if (refusal !== undefined)
      return false;
    const applied = applyDocumentOp(current, op);
    if (applied.isErr()) {
      refusal = applied.error.message;
      return false;
    }
    current = applied.value.document;
    operations.push(op);
    return true;
  };
  const freshIds = (op) => {
    const demand = revisionIdDemand(current, op);
    if (demand.isErr()) {
      refusal ??= demand.error.message;
      return;
    }
    if (demand.value === 0)
      return;
    return {
      revision: Array.from({ length: demand.value }, () => nextRevisionId++)
    };
  };
  const withPictureResources = (picture) => {
    const { src } = picture.image;
    const data = src === undefined ? null : PICTURE_DATA_URL.exec(src);
    const mimeType = data?.at(1);
    const payload = data?.at(2);
    if (src === undefined || mimeType === undefined || payload === undefined) {
      refusal ??= "A restored picture has no embedded image bytes.";
      return;
    }
    const relationships = new Map(current.package.relationships);
    let relationshipIndex = relationships.size + 1;
    while (relationships.has(`rId${String(relationshipIndex)}`))
      relationshipIndex += 1;
    const id = relationshipIdOf(`rId${String(relationshipIndex)}`);
    const media = new Map(current.package.media);
    const extension = imageExtensionOf(mimeType);
    if (extension === undefined) {
      refusal ??= "A restored picture's image type has no package extension.";
      return;
    }
    let mediaIndex = media.size + 1;
    while (media.has(`word/media/compare${String(mediaIndex)}.${extension}`))
      mediaIndex += 1;
    const path = `word/media/compare${String(mediaIndex)}.${extension}`;
    if (id === undefined) {
      refusal ??= "A restored picture's relationship id names nothing.";
      return;
    }
    media.set(path, {
      path,
      mimeType,
      data: base64ToBytes(payload).slice().buffer,
      dataUrl: src
    });
    relationships.set(id, {
      id,
      type: RELATIONSHIP_TYPES.image,
      target: path.slice("word/".length)
    });
    const rawXml = picture.rawXml === undefined ? undefined : rebindDrawingImageRelationship({
      xml: picture.rawXml,
      previousId: COMPARISON_IMAGE_RELATIONSHIP,
      nextId: id
    });
    if (rawXml === null) {
      refusal ??= "A restored picture's markup names no single image.";
      return;
    }
    if (!emit(packageResourcesOpOf({
      before: current,
      after: {
        ...current,
        package: { ...current.package, relationships, media }
      }
    })))
      return;
    drawingIds ??= usedDrawingIds({
      documentBody: current.package.document,
      headers: current.package.headers,
      footers: current.package.footers,
      footnotes: current.package.footnotes,
      endnotes: current.package.endnotes
    });
    return withDrawingId({
      ...picture,
      image: { ...picture.image, rId: id },
      ...rawXml === undefined ? {} : { rawXml }
    }, takeDrawingId(drawingIds));
  };
  const insert = (at, content, revision, recordsEdit = true) => {
    const picture = insertedPictureOf(content);
    let inserted = content;
    if (picture !== undefined && content.type === "run") {
      const placed = withPictureResources(picture);
      if (placed === undefined)
        return false;
      inserted = { ...content, content: [placed] };
    }
    const op = {
      type: DOCUMENT_OP_TYPES.INSERT_CONTENT,
      at: position(at),
      slice: {
        content: [writableCopy(inserted)],
        openStart: 0,
        openEnd: 0
      },
      revision
    };
    const newIds = freshIds(op);
    if (refusal !== undefined)
      return false;
    if (!emit(newIds === undefined ? op : { ...op, newIds }))
      return false;
    if (recordsEdit) {
      const width = offsetWidthOf(inserted);
      record(at, width === 0 ? {
        offset: at.offset,
        deleted: 0,
        inserted: 0,
        zeroWidthBefore: at.zeroWidthBefore
      } : { offset: at.offset, deleted: 0, inserted: width });
    }
    return true;
  };
  const remove = (from, to, disposition, recordsEdit = true) => {
    switch (disposition) {
      case "inserted": {
        const op = {
          type: DOCUMENT_OP_TYPES.DELETE_RANGE,
          from: position(from),
          to: position(to)
        };
        if (!emit(op))
          return false;
        if (recordsEdit)
          record(from, {
            offset: from.offset,
            deleted: to.offset - from.offset,
            inserted: 0
          });
        return true;
      }
      case "retained": {
        const op = {
          type: DOCUMENT_OP_TYPES.DELETE_RANGE,
          from: position(from),
          to: position(to),
          revision: stamp()
        };
        const newIds = freshIds(op);
        if (refusal !== undefined)
          return false;
        return emit(newIds === undefined ? op : { ...op, newIds });
      }
      default: {
        const unreachable = disposition;
        return unreachable;
      }
    }
  };
  const ordered = actions.toSorted((left, right) => comparePoints(right.from, left.from) || atomActionTieRank(left.kind) - atomActionTieRank(right.kind));
  for (const action of ordered) {
    let written;
    switch (action.kind) {
      case "insert":
        written = insert(mapPoint(edits, action.from, 1), action.content, stamp());
        break;
      case "replace-text":
      case "replace-atom": {
        const from = mapPoint(edits, action.from, 1);
        const to = mapPoint(edits, action.to, -1);
        if (from.paraId !== to.paraId || from.offset >= to.offset)
          return {
            status: "unalignable",
            refusal: { reason: "range-collapsed", action: action.kind }
          };
        written = remove(from, to, action.kind === "replace-text" ? action.textDisposition : action.atomDisposition) && insert(mapPoint(edits, action.from, 1), action.kind === "replace-text" ? action.content : {
          type: "run",
          ...action.formatting === undefined ? {} : { formatting: action.formatting },
          content: [{ type: "text", text: action.text }]
        }, stamp());
        break;
      }
      case "note-reference": {
        const from = mapPoint(edits, action.from, 1);
        const to = mapPoint(edits, action.to, -1);
        if (from.paraId !== to.paraId || from.offset >= to.offset)
          return {
            status: "unalignable",
            refusal: { reason: "range-collapsed", action: action.kind }
          };
        written = insert(from, action.content, {
          id: nextRevisionId++,
          author: action.insertion.author,
          date: action.insertion.date ?? revisionStamp.date
        }, false) && remove({ ...from, offset: from.offset + 1, zeroWidthBefore: 0 }, { ...to, offset: to.offset + 1 }, "inserted", false);
        if (written)
          record(from, {
            offset: from.offset,
            deleted: to.offset - from.offset,
            inserted: 1
          });
        break;
      }
      case "delete": {
        const from = mapPoint(edits, action.from, 1);
        const to = mapPoint(edits, action.to, -1);
        const units = action.to.offset - action.from.offset;
        if (from.paraId !== to.paraId || (units === 0 || to.offset - from.offset !== units) && !(to.offset === from.offset && to.zeroWidthBefore === from.zeroWidthBefore + 1))
          return {
            status: "unalignable",
            refusal: { reason: "range-collapsed", action: action.kind }
          };
        written = remove(from, to, action.disposition);
        break;
      }
      default: {
        const unreachable = action;
        return unreachable;
      }
    }
    if (!written)
      return {
        status: "unalignable",
        refusal: { reason: "operation-refused", refusal }
      };
    if (action.targetBlockId)
      changedTargetBlockIds.add(action.targetBlockId);
  }
  return {
    status: "matched",
    operations,
    nextRevisionId,
    changedTargetBlockIds: [...changedTargetBlockIds],
    rangeCount
  };
};
export {
  RANGE_BOUNDARY_TYPES,
  RELATIONSHIP_ATTRIBUTE,
  describeInlineAtomRefusal,
  matchInlineAtomsOnModel,
  readStoryOf
};
