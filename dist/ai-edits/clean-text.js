// src/ai-edits/clean-text.ts
import { panic } from "better-result";
import {
  expectPageBreakRunAttrs,
  expectTrackedChangeMarkAttrs
} from "../prosemirror/attrs/index.js";
import {
  runFormattingInlineAtomCleanText,
  runFormattingInlineControlCharacter,
  runFormattingInlineControlNodeName
} from "../prosemirror/runFormattingInlineCarriers.js";
import {
  createNoteReferenceNumbering,
  noteReferenceMarker
} from "../utils/noteReferenceLabels.js";
import { noteReferenceOf } from "./note-references.js";
var EMPTY_CLEAN_TEXT_STRUCTURAL_BOUNDARIES = Object.freeze([]);
var cutsIntoSpan = ({ offset, length }, boundaryOffset) => boundaryOffset > offset && boundaryOffset < offset + length;
var resolveCleanTextRange = ({
  cleanBlock,
  startOffset,
  endOffset
}) => {
  if (!Number.isInteger(startOffset) || !Number.isInteger(endOffset) || startOffset < 0 || endOffset < startOffset || endOffset > cleanBlock.text.length) {
    return null;
  }
  const baseFrom = cleanBlock.offsets[startOffset];
  const baseTo = cleanBlock.offsets[endOffset];
  if (baseFrom === undefined || baseTo === undefined) {
    return null;
  }
  const { structuralBoundaries } = cleanBlock;
  if (structuralBoundaries.length === 0) {
    return baseFrom <= baseTo ? { from: baseFrom, to: baseTo } : null;
  }
  let from = baseFrom;
  let to = baseTo;
  for (const boundary of structuralBoundaries) {
    if (boundary.type === "field" || boundary.type === "noteReference") {
      if (cutsIntoSpan(boundary, startOffset) || cutsIntoSpan(boundary, endOffset)) {
        return null;
      }
      continue;
    }
    if (boundary.offset > startOffset && boundary.offset < endOffset) {
      return null;
    }
    if (boundary.offset === startOffset) {
      from = Math.max(from, boundary.to);
    }
    if (startOffset !== endOffset && boundary.offset === endOffset) {
      to = Math.min(to, boundary.from);
    }
  }
  if (startOffset === endOffset) {
    return { from, to: from };
  }
  return from <= to ? { from, to } : null;
};
var DELETION_MARK = "deletion";
var INSERTION_MARK = "insertion";
var COMMENT_MARK = "comment";
var HIDDEN_MARK = "hidden";
var isOmittedFromCleanView = (node) => node.marks.some((mark) => mark.type.name === DELETION_MARK || mark.type.name === HIDDEN_MARK);
var isOmittedFromSavedSuggestionText = (node) => node.marks.some((mark) => {
  const name = mark.type.name;
  if (name === HIDDEN_MARK)
    return true;
  if (name !== INSERTION_MARK && name !== DELETION_MARK)
    return false;
  const attrs = expectTrackedChangeMarkAttrs(mark);
  const ancestors = attrs._docxRevisionAncestors ?? [];
  if (ancestors.some(({ type, suggestionId }) => suggestionId !== undefined && (type === "insertion" || type === "moveTo")))
    return true;
  if (attrs.suggestionId === undefined)
    return name === DELETION_MARK;
  if (name === INSERTION_MARK)
    return true;
  const kept = ancestors.findLast(({ suggestionId }) => suggestionId === undefined);
  return kept?.type === "deletion" || kept?.type === "moveFrom";
});
var DEFAULT_BUILD_CLEAN_BLOCK_TEXT_OPTIONS = {
  fieldResults: "text"
};
var noteReferenceLabelFor = (node, labels, local) => {
  const reference = noteReferenceOf(node);
  if (reference === null) {
    return null;
  }
  const known = labels?.labelOf(reference);
  if (known !== undefined) {
    return known;
  }
  const { displayNumber } = local().next(reference.noteType, reference.noteId);
  return noteReferenceMarker(reference.noteType, displayNumber);
};
var buildCleanBlockText = (blockNode, blockFrom, {
  fieldResults,
  noteReferences,
  view
} = DEFAULT_BUILD_CLEAN_BLOCK_TEXT_OPTIONS) => {
  const omitted = view === "saved-without-suggestions" ? isOmittedFromSavedSuggestionText : isOmittedFromCleanView;
  let text = "";
  const offsets = [];
  let structuralBoundaries;
  let lastEnd = blockFrom + 1;
  const labels = noteReferences === "sourceText" ? undefined : noteReferences;
  let localNumbering;
  const local = () => localNumbering ??= createNoteReferenceNumbering();
  blockNode.descendants((node, pos) => {
    if (noteReferences !== "sourceText" && node.isText && !omitted(node)) {
      const reference = noteReferenceOf(node);
      const label = reference === null ? null : noteReferenceLabelFor(node, labels, local);
      if (reference !== null && label !== null) {
        const from = blockFrom + 1 + pos;
        const to = from + node.nodeSize;
        (structuralBoundaries ??= []).push({
          type: "noteReference",
          offset: text.length,
          length: label.length,
          from,
          to,
          noteType: reference.noteType,
          noteId: reference.noteId
        });
        for (let index = 0;index < label.length; index++) {
          offsets.push(from);
        }
        text += label;
        lastEnd = to;
        return false;
      }
    }
    if (node.type.name === "pageBreakRun") {
      const from = blockFrom + 1 + pos;
      const { clear } = expectPageBreakRunAttrs(node);
      (structuralBoundaries ??= []).push({
        type: "pageBreakRun",
        offset: text.length,
        from,
        to: from + node.nodeSize,
        ...clear !== undefined ? { clear } : {},
        presentInCleanView: view === "saved-without-suggestions" ? !omitted(node) : !node.marks.some(({ type }) => type.name === DELETION_MARK)
      });
      return false;
    }
    let atomText;
    if (fieldResults === "omitted") {
      atomText = runFormattingInlineControlCharacter(node);
    } else if (node.type.name === "structuredField") {
      atomText = node.textContent;
    } else {
      atomText = runFormattingInlineAtomCleanText(node);
    }
    if (atomText !== null) {
      if (omitted(node)) {
        return false;
      }
      const startPos = blockFrom + 1 + pos;
      if (atomText.length > 1) {
        (structuralBoundaries ??= []).push({
          type: "field",
          offset: text.length,
          length: atomText.length,
          from: startPos,
          to: startPos + node.nodeSize
        });
      }
      for (let index = 0;index < atomText.length; index++) {
        offsets.push(startPos);
      }
      text += atomText;
      lastEnd = startPos + node.nodeSize;
      return false;
    }
    if (!node.isText || node.text === undefined) {
      return true;
    }
    if (omitted(node)) {
      return false;
    }
    const startPos = blockFrom + 1 + pos;
    for (let i = 0;i < node.text.length; i++) {
      offsets.push(startPos + i);
    }
    text += node.text;
    lastEnd = startPos + node.text.length;
    return true;
  });
  offsets.push(lastEnd);
  return {
    text,
    offsets,
    structuralBoundaries: structuralBoundaries ?? EMPTY_CLEAN_TEXT_STRUCTURAL_BOUNDARIES
  };
};
var buildAnnotatedBlockText = (blockNode) => buildAnnotatedBlockTextWithNoteReferences(blockNode, undefined);
var buildAnnotatedBlockTextWithNoteReferences = (blockNode, noteReferences) => {
  const segments = [];
  let localNumbering;
  const local = () => localNumbering ??= createNoteReferenceNumbering();
  blockNode.descendants((node) => {
    const text = node.isText ? noteReferenceLabelFor(node, noteReferences, local) ?? node.text : runFormattingInlineAtomCleanText(node);
    if (text === undefined || text === null) {
      return true;
    }
    const annotation = annotationOf(node.marks);
    const previous = segments.at(-1);
    if (previous && sameAnnotation(previous.annotation, annotation)) {
      previous.text += text;
      return false;
    }
    segments.push({ annotation, text });
    return false;
  });
  return segments.map(renderAnnotatedSegment).join("");
};
var authorOf = (attrs) => {
  const author = attrs["author"];
  return typeof author === "string" ? author : "";
};
var annotationOf = (marks) => {
  let commentId = null;
  let insertionAuthor = null;
  let deletionAuthor = null;
  for (const mark of marks) {
    if (mark.type.name === COMMENT_MARK) {
      const id = mark.attrs["commentId"];
      if (typeof id === "number") {
        commentId = id;
      }
    } else if (mark.type.name === INSERTION_MARK) {
      insertionAuthor = authorOf(mark.attrs);
    } else if (mark.type.name === DELETION_MARK) {
      deletionAuthor = authorOf(mark.attrs);
    }
  }
  return { commentId, insertionAuthor, deletionAuthor };
};
var sameAnnotation = (a, b) => a.commentId === b.commentId && a.insertionAuthor === b.insertionAuthor && a.deletionAuthor === b.deletionAuthor;
var escapeText = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
var escapeAttr = (value) => escapeText(value).replaceAll('"', "&quot;");
var renderAnnotatedSegment = ({
  annotation,
  text
}) => {
  let inner = escapeText(text);
  if (annotation.deletionAuthor !== null) {
    inner = `<del author="${escapeAttr(annotation.deletionAuthor)}">${inner}</del>`;
  }
  if (annotation.insertionAuthor !== null) {
    inner = `<ins author="${escapeAttr(annotation.insertionAuthor)}">${inner}</ins>`;
  }
  if (annotation.commentId !== null) {
    inner = `<comment id="${annotation.commentId}">${inner}</comment>`;
  }
  return inner;
};
var CLEAN_TEXT_CONTROL_PATTERN = /[\t\n]/gu;
var cleanTextInlineNodes = ({
  schema,
  text,
  marks = []
}) => {
  const nodes = [];
  let offset = 0;
  for (const match of text.matchAll(CLEAN_TEXT_CONTROL_PATTERN)) {
    const index = match.index;
    const preceding = text.slice(offset, index);
    if (preceding.length > 0) {
      nodes.push(schema.text(preceding, marks));
    }
    const control = match[0];
    const nodeName = runFormattingInlineControlNodeName(control);
    if (nodeName === null) {
      panic("A clean-text control pattern matched an unrepresentable character", { control });
    }
    const type = schema.nodes[nodeName];
    if (!type) {
      panic("The editor schema cannot represent a clean-text control character", { control });
    }
    nodes.push(type.create(null, null, marks));
    offset = index + control.length;
  }
  const trailing = text.slice(offset);
  if (trailing.length > 0) {
    nodes.push(schema.text(trailing, marks));
  }
  return nodes;
};
export {
  buildAnnotatedBlockText,
  buildAnnotatedBlockTextWithNoteReferences,
  buildCleanBlockText,
  cleanTextInlineNodes,
  isOmittedFromCleanView,
  isOmittedFromSavedSuggestionText,
  resolveCleanTextRange
};
