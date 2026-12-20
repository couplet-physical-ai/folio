// src/prosemirror/findReplaceSelection.ts
import {
  findAllMatches,
  findInDocument,
  isPageDependentSearchField
} from "../utils/findReplace.js";
import { expectFieldAttrs } from "./attrs/index.js";
import {
  getInlineDisplayText,
  getInlineDisplayToken,
  isNoteReferenceText
} from "./inlineDisplayText.js";
import { projectMarkupView } from "./markupViewProjection.js";
function resolveFindMatchRange(doc, match) {
  let resolved = null;
  forEachSearchParagraph(doc, (paragraph, paragraphPos, paragraphIndex) => {
    if (paragraphIndex !== match.paragraphIndex) {
      return true;
    }
    resolved = resolveTextRangeInParagraph({
      paragraph,
      paragraphPos,
      startOffset: match.startOffset,
      endOffset: match.endOffset
    });
    return false;
  });
  return resolved;
}
var resolveFindMatchRanges = (doc, matches) => {
  const paragraphs = new Map;
  forEachSearchParagraph(doc, (paragraph, paragraphPos, paragraphIndex) => {
    paragraphs.set(paragraphIndex, { paragraph, paragraphPos });
    return true;
  });
  return matches.map((match) => {
    const paragraph = paragraphs.get(match.paragraphIndex);
    return paragraph ? resolveTextRangeInParagraph({ ...paragraph, ...match }) : null;
  });
};
function findInProseMirrorDocument(doc, searchText, options) {
  if (!searchText) {
    return [];
  }
  const matches = [];
  forEachSearchParagraph(doc, (paragraph, paragraphPos, paragraphIndex) => {
    const text = getInlineDisplayText(paragraph);
    for (const { start, end } of findAllMatches(text, searchText, options)) {
      const range = resolveTextRangeInParagraph({
        paragraph,
        paragraphPos,
        startOffset: start,
        endOffset: end
      });
      if (range) {
        matches.push({
          paragraphIndex,
          startOffset: start,
          endOffset: end,
          text: text.slice(start, end),
          ...range
        });
      }
    }
    return true;
  });
  return matches;
}
var findInMarkupView = ({
  state,
  markupView,
  searchText,
  options
}) => {
  const projection = projectMarkupView(state, markupView);
  if (projection.type === "authored") {
    return findInProseMirrorDocument(state.doc, searchText, options);
  }
  return findInProseMirrorDocument(projection.doc, searchText, options).map((match) => toAuthoredFindMatch(projection, match));
};
var toAuthoredFindMatch = (projection, match) => {
  const toEditorRange = ({ from, to }) => ({
    from: projection.toEditor(from, 1),
    to: projection.toEditor(to, -1)
  });
  return {
    paragraphIndex: match.paragraphIndex,
    startOffset: match.startOffset,
    endOffset: match.endOffset,
    text: match.text,
    ...toEditorRange(match),
    ...match.excludedRanges && {
      excludedRanges: match.excludedRanges.map(toEditorRange)
    },
    ...match.atomicTextRanges && {
      atomicTextRanges: match.atomicTextRanges.map((atom) => ({
        ...toEditorRange(atom),
        startOffset: atom.startOffset,
        endOffset: atom.endOffset
      }))
    }
  };
};
var projectedReplacement = (state, viewMatch, authored) => {
  const atom = authored.atomicTextRanges?.at(0);
  if (atom) {
    return {
      status: "blocked",
      reason: state.doc.nodeAt(atom.from)?.type.name === "field" ? "field-result" : "atomic-content"
    };
  }
  return authored.to - authored.from === viewMatch.to - viewMatch.from ? { status: "allowed" } : { status: "blocked", reason: "hidden-content" };
};
var findInDisplayedDocument = ({
  document,
  state,
  searchText,
  options,
  context
}) => {
  const displayMode = options.displayMode ?? "all-markup";
  if (displayMode === "all-markup" || state === undefined) {
    return findInDocument(document, searchText, options, context);
  }
  if (state === null)
    return null;
  const packageMatches = findInDocument(document, searchText, options, context);
  const projection = projectMarkupView(state, displayMode);
  if (projection.type === "authored" || !searchText)
    return packageMatches;
  const bodyMatches = findInProseMirrorDocument(projection.doc, searchText, options).map((viewMatch) => {
    const authored = toAuthoredFindMatch(projection, viewMatch);
    const { from, to, excludedRanges, atomicTextRanges } = authored;
    return {
      paragraphIndex: authored.paragraphIndex,
      contentIndex: 0,
      startOffset: authored.startOffset,
      endOffset: authored.endOffset,
      text: authored.text,
      story: "main",
      replacement: projectedReplacement(state, viewMatch, authored),
      authoredRange: {
        from,
        to,
        ...excludedRanges && { excludedRanges },
        ...atomicTextRanges && { atomicTextRanges }
      }
    };
  });
  const anchorEnds = [];
  forEachSearchParagraph(state.doc, (paragraph, paragraphPos, paragraphIndex) => {
    anchorEnds[paragraphIndex] = paragraphPos + paragraph.nodeSize;
    return true;
  });
  const bodyShapeMatches = packageMatches.filter((match) => match.story === "main" && match.textBoxIndex !== undefined);
  const orderedBody = [];
  let shapeIndex = 0;
  const shapeAnchorEnd = (match) => match.anchorParagraphIndex !== undefined && anchorEnds[match.anchorParagraphIndex] || Number.POSITIVE_INFINITY;
  for (const bodyMatch of bodyMatches) {
    const from = bodyMatch.authoredRange?.from ?? 0;
    while (shapeIndex < bodyShapeMatches.length) {
      const shapeMatch = bodyShapeMatches[shapeIndex];
      if (!shapeMatch || shapeAnchorEnd(shapeMatch) > from)
        break;
      orderedBody.push(shapeMatch);
      shapeIndex++;
    }
    orderedBody.push(bodyMatch);
  }
  orderedBody.push(...bodyShapeMatches.slice(shapeIndex));
  return [
    ...orderedBody,
    ...packageMatches.filter((match) => match.story !== "main" || match.textBoxIndex === undefined && match.commentId !== undefined)
  ];
};
function forEachSearchParagraph(doc, visit) {
  let paragraphIndex = 0;
  const walkBlocks = (container, contentStart) => {
    let offset = 0;
    for (let childIndex = 0;childIndex < container.childCount; childIndex++) {
      const child = container.child(childIndex);
      const childPos = contentStart + offset;
      if (child.type.name === "paragraph") {
        if (!visit(child, childPos, paragraphIndex)) {
          return false;
        }
        paragraphIndex++;
      } else if (child.type.name === "table" && !walkTable(child, childPos)) {
        return false;
      } else if ((child.type.name === "blockSdt" || child.type.name === "blockCustomXml") && !walkBlocks(child, childPos + 1)) {
        return false;
      }
      offset += child.nodeSize;
    }
    return true;
  };
  const walkTable = (table, tablePos) => {
    let rowOffset = 0;
    for (let rowIndex = 0;rowIndex < table.childCount; rowIndex++) {
      const row = table.child(rowIndex);
      if (row.type.name !== "tableRow") {
        rowOffset += row.nodeSize;
        continue;
      }
      const rowPos = tablePos + 1 + rowOffset;
      let cellOffset = 0;
      for (let cellIndex = 0;cellIndex < row.childCount; cellIndex++) {
        const cell = row.child(cellIndex);
        if (cell.type.name !== "tableCell" && cell.type.name !== "tableHeader") {
          cellOffset += cell.nodeSize;
          continue;
        }
        const cellPos = rowPos + 1 + cellOffset;
        if (!walkBlocks(cell, cellPos + 1)) {
          return false;
        }
        cellOffset += cell.nodeSize;
      }
      rowOffset += row.nodeSize;
    }
    return true;
  };
  walkBlocks(doc, 0);
}
function resolveTextRangeInParagraph({
  paragraph,
  paragraphPos,
  startOffset,
  endOffset
}) {
  let textOffset = 0;
  const range = { from: null, to: null };
  const pageBreakOffsets = [];
  const excludedTextRanges = [];
  const excludedRanges = [];
  const atomicTextRanges = [];
  paragraph.descendants((node, pos) => {
    if ((node.type.name === "field" || node.type.name === "structuredField") && isPageDependentSearchField(expectFieldAttrs(node).instruction)) {
      const length = node.type.name === "field" ? expectFieldAttrs(node).displayText.length : getInlineDisplayText(node).length;
      excludedTextRanges.push({ start: textOffset, end: textOffset + length });
    }
    if (node.type.name === "pageBreakRun") {
      pageBreakOffsets.push(textOffset);
      return false;
    }
    if (isNoteReferenceText(node)) {
      const from = paragraphPos + 1 + pos;
      excludedRanges.push({ from, to: from + node.nodeSize });
    }
    const tokenLength = getSearchTextTokenLength(node);
    if (tokenLength === 0) {
      return true;
    }
    const textStart = textOffset;
    const textEnd = textStart + tokenLength;
    const nodeStart = paragraphPos + 1 + pos;
    const atomic = node.type.name === "field" || node.type.name === "preservedXml";
    if (atomic && textStart < endOffset && textEnd > startOffset) {
      atomicTextRanges.push({
        from: nodeStart,
        to: nodeStart + node.nodeSize,
        startOffset: Math.max(0, startOffset - textStart),
        endOffset: Math.min(tokenLength, endOffset - textStart)
      });
    }
    if (range.from === null && startOffset >= textStart && startOffset < textEnd) {
      range.from = atomic ? nodeStart : nodeStart + Math.min(startOffset - textStart, node.nodeSize);
    }
    if (range.to === null && endOffset > textStart && endOffset <= textEnd) {
      range.to = atomic ? nodeStart + node.nodeSize : nodeStart + Math.min(endOffset - textStart, node.nodeSize);
    }
    textOffset = textEnd;
    return range.to === null;
  });
  if (range.from === null || range.to === null || range.from >= range.to || pageBreakOffsets.some((offset) => offset > startOffset && offset < endOffset) || excludedTextRanges.some(({ start, end }) => start < endOffset && end > startOffset)) {
    return null;
  }
  const from = range.from;
  const to = range.to;
  const visibleExcludedRanges = excludedRanges.filter((anchor) => anchor.from < to && anchor.to > from);
  return {
    from,
    to,
    ...atomicTextRanges.length > 0 && { atomicTextRanges },
    ...visibleExcludedRanges.length > 0 && {
      excludedRanges: visibleExcludedRanges
    }
  };
}
var getSearchTextTokenLength = (node) => getInlineDisplayToken(node)?.length ?? 0;
export {
  findInDisplayedDocument,
  findInMarkupView,
  findInProseMirrorDocument,
  resolveFindMatchRange,
  resolveFindMatchRanges
};
