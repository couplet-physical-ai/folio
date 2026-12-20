// src/compare/inline-atoms.ts
import {
  buildCleanBlockText
} from "../ai-edits/clean-text.js";
import { drawingXmlWithoutIdentity } from "../docx/drawingIdNormalization.js";
import { expectPreservedXmlAttrs } from "../prosemirror/attrs/index.js";
import { runFormattingInlineAtomResultText } from "../prosemirror/runFormattingInlineCarriers.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  fieldCharacterKey,
  isUnrevisableAnnotationXml
} from "./field-characters.js";
import {
  sameSupportedAtoms
} from "./inline-atom-alignment.js";
import { MISSING_NOTE_DETAIL } from "./inline-atom-alignment.js";
import { prepareTargetInlineAtom } from "./inline-atom-resources.js";
var isSupportedAtom = (node) => node.isInline && node.isAtom && (node.type.name === "field" || node.type.name === "image" || node.type.name === "pageBreakRun");
var hasSupportedAtom = (doc) => {
  let found = false;
  doc.descendants((node) => {
    if (isSupportedAtom(node)) {
      found = true;
      return false;
    }
    return !found;
  });
  return found;
};
var textBlocksOf = (doc) => {
  const blocks = [];
  doc.descendants((node, from) => {
    if (!node.isTextblock)
      return true;
    blocks.push({ node, from });
    return false;
  });
  return blocks;
};
var offsetAt = ({
  offsets,
  position
}) => {
  let low = 0;
  let high = offsets.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const candidate = offsets[middle];
    if (candidate === undefined || candidate < position)
      low = middle + 1;
    else
      high = middle;
  }
  return Math.min(low, offsets.length - 1);
};
var CONVERSION_LOCAL_ATTRS = {
  textBoxAnchor: ["anchorId"]
};
var documentFactAttrs = (node) => {
  if (node.type.name === "field" || node.type.name === "structuredField") {
    const equivalentFieldForms = node.type.name === "field" && (node.attrs["fieldKind"] === "simple" || node.attrs["fieldKind"] === "complex") && node.attrs["fieldResultIsFallback"] == null;
    return Object.fromEntries(Object.entries(node.attrs).filter(([name]) => name !== "_docxFieldCode" && (!equivalentFieldForms || name !== "fieldKind")));
  }
  if (node.type.name === "image") {
    return Object.fromEntries(Object.entries(node.attrs).filter(([name]) => name !== "docPrId").map(([name, value]) => [
      name,
      name === "_docxRawXml" && typeof value === "string" ? drawingXmlWithoutIdentity(value) : value
    ]));
  }
  const local = CONVERSION_LOCAL_ATTRS[node.type.name];
  if (!local)
    return node.attrs;
  return Object.fromEntries(Object.entries(node.attrs).filter(([name]) => !local.includes(name)));
};
var atomKey = (node) => canonicalJson({
  type: node.type.name,
  attrs: documentFactAttrs(node),
  content: node.content.toJSON()
});
var atomBlockOf = ({ node, from }, fieldResults, noteReferences) => {
  const clean = buildCleanBlockText(node, from, {
    fieldResults,
    noteReferences
  });
  const references = [];
  for (const boundary of clean.structuralBoundaries) {
    if (boundary.type !== "noteReference")
      continue;
    references.push({
      noteType: boundary.noteType,
      noteId: boundary.noteId,
      offset: boundary.offset,
      length: boundary.length,
      from: boundary.from
    });
  }
  const supported = [];
  const unsupportedTopology = [];
  node.descendants((child, relativePosition) => {
    if (child.isText)
      return false;
    if (!child.isInline || !child.isAtom)
      return true;
    const position = from + 1 + relativePosition;
    const offset = offsetAt({ offsets: clean.offsets, position });
    if (!isSupportedAtom(child)) {
      if (child.type.name === "renderedPageBreak")
        return false;
      if (child.type.name === "preservedXml" && isUnrevisableAnnotationXml(expectPreservedXmlAttrs(child).xml))
        return false;
      unsupportedTopology.push({
        offset,
        key: `${child.type.name}:${canonicalJson(documentFactAttrs(child))}`
      });
      return false;
    }
    const prepared = prepareTargetInlineAtom(child);
    if (!prepared) {
      unsupportedTopology.push({
        offset,
        key: `${child.type.name}:${canonicalJson(documentFactAttrs(child))}`
      });
      return false;
    }
    supported.push({
      node: prepared,
      from: position,
      offset,
      key: atomKey(prepared),
      resultText: runFormattingInlineAtomResultText(prepared)
    });
    return false;
  });
  return {
    node,
    from,
    blockType: node.type.name,
    cleanText: clean.text,
    offsets: clean.offsets,
    supported,
    unsupportedTopology,
    noteReferences: references
  };
};
var atomBlocksOf = (doc, fieldResults, noteReferences = "sourceText") => textBlocksOf(doc).map((block) => atomBlockOf(block, fieldResults, noteReferences));
var fieldCharactersOf = (doc) => {
  const blocks = [];
  let found = false;
  for (const block of textBlocksOf(doc)) {
    const characters = [];
    let clean;
    block.node.descendants((child, relativePosition) => {
      if (child.type.name !== "preservedXml")
        return true;
      const key = fieldCharacterKey(expectPreservedXmlAttrs(child).xml);
      if (key === null)
        return false;
      clean ??= buildCleanBlockText(block.node, block.from, {
        fieldResults: "omitted"
      });
      characters.push({
        offset: offsetAt({
          offsets: clean.offsets,
          position: block.from + 1 + relativePosition
        }),
        key
      });
      return false;
    });
    found ||= characters.length > 0;
    blocks.push(characters);
  }
  return found ? canonicalJson(blocks) : "";
};
var sameInlineAtoms = (leftDocument, rightDocument) => {
  if (fieldCharactersOf(leftDocument) !== fieldCharactersOf(rightDocument))
    return false;
  if (!hasSupportedAtom(leftDocument) && !hasSupportedAtom(rightDocument))
    return true;
  const leftBlocks = atomBlocksOf(leftDocument, "omitted");
  const rightBlocks = atomBlocksOf(rightDocument, "omitted");
  if (leftBlocks.length !== rightBlocks.length)
    return false;
  return leftBlocks.every((left, index) => {
    const right = rightBlocks[index];
    if (left.supported.length === 0 && right?.supported.length === 0)
      return true;
    return right !== undefined && left.cleanText === right.cleanText && sameSupportedAtoms(left, right);
  });
};
export {
  MISSING_NOTE_DETAIL,
  atomBlocksOf,
  hasSupportedAtom,
  isSupportedAtom,
  sameInlineAtoms,
  textBlocksOf
};
