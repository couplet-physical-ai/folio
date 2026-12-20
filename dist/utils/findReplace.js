// src/utils/findReplace.ts
import { panic } from "better-result";
import {
  documentStories,
  sameStory,
  storyBody
} from "@stll/docx-core/ops";
import { parseFieldType } from "../docx/fieldParser.js";
import { HYPHEN_TEXT_CARRIERS } from "../prosemirror/conversion/hyphenTextCarriers.js";
import { isTableCellRetainedInReviewView } from "../prosemirror/tableCellRevisionVisibility.js";
import { itemBefore } from "./listItems.js";
import { decodeOoxmlSymbolCharacter } from "./ooxmlSymbol.js";
var replaceEligibility = (match) => {
  if (match.story !== undefined && match.story !== "main" || match.textBoxIndex !== undefined || match.commentId !== undefined)
    return { status: "blocked", reason: "non-body-story" };
  return match.replacement;
};
var createDefaultFindOptions = () => ({
  matchCase: false,
  matchWholeWord: false,
  useRegex: false
});
var escapeRegexString = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
var createSearchPattern = (searchText, options) => {
  if (!searchText) {
    return null;
  }
  try {
    const source = options.useRegex ? searchText : escapeRegexString(searchText);
    const pattern = options.matchWholeWord ? `\\b(?:${source})\\b` : source;
    return new RegExp(pattern, options.matchCase ? "gu" : "giu");
  } catch {
    return null;
  }
};
var findAllMatches = (content, searchText, options) => {
  if (!content || !searchText) {
    return [];
  }
  const pattern = createSearchPattern(searchText, options);
  if (!pattern)
    return [];
  const matches = [];
  let match;
  while ((match = pattern.exec(content)) !== null) {
    if (match[0].length === 0) {
      const codePoint = content.codePointAt(pattern.lastIndex);
      pattern.lastIndex += codePoint !== undefined && codePoint > 65535 ? 2 : 1;
      continue;
    }
    matches.push({ start: match.index, end: match.index + match[0].length });
  }
  return matches;
};
var findInDocument = (document, searchText, options, context) => {
  if (!document || !searchText) {
    return [];
  }
  const body = document.package.document;
  if (!isRecord(body) || !Array.isArray(body.content)) {
    return [];
  }
  const matches = [];
  for (const story of orderedSearchStories(document)) {
    if (story !== "main" && (story.kind === "header" || story.kind === "footer") && context?.renderedStories && !context.renderedStories.some((rendered) => sameStory(rendered, story)))
      continue;
    const blocks = storyBody(document, story).content;
    if (story !== "main" && (story.kind === "footnote" || story.kind === "endnote")) {
      const notes = story.kind === "footnote" ? document.package.footnotes : document.package.endnotes;
      const noteType = notes?.find(({ id }) => id === story.id)?.noteType;
      if (noteType && noteType !== "normal")
        continue;
    }
    let textBoxIndex = 0;
    const searchBlocks = (items, shapeAddress, visible = true) => {
      forEachParagraph(items, (paragraph, paragraphIndex, structureVisible) => {
        const paragraphVisible = visible && structureVisible;
        if (paragraphVisible) {
          for (const match of findInParagraph(paragraph, searchText, options, paragraphIndex)) {
            if (shapeAddress) {
              matches.push({
                ...match,
                story,
                textBoxIndex: shapeAddress.textBoxIndex,
                anchorParagraphIndex: shapeAddress.anchorParagraphIndex
              });
            } else {
              matches.push({ ...match, story });
            }
          }
        }
        for (const { shape, visible: shapeVisible } of paragraphShapes(paragraph.content, options.displayMode)) {
          if (!shape.textBody)
            continue;
          searchBlocks(shape.textBody.content, {
            textBoxIndex: textBoxIndex++,
            anchorParagraphIndex: shapeAddress?.anchorParagraphIndex ?? paragraphIndex
          }, paragraphVisible && shapeVisible);
        }
      }, options.displayMode);
    };
    searchBlocks(blocks);
  }
  if (options.includeComments) {
    for (const comment of document.package.document.comments ?? []) {
      forEachParagraph(comment.content, (paragraph, paragraphIndex, visible) => {
        if (!visible)
          return;
        for (const match of findInParagraph(paragraph, searchText, { ...options, displayMode: "all-markup" }, paragraphIndex)) {
          matches.push({ ...match, story: "main", commentId: comment.id });
        }
      });
    }
  }
  for (const match of matches)
    match.replacement = replaceEligibility(match);
  return matches;
};
var orderedSearchStories = (document) => {
  const stories = documentStories(document);
  const ordered = ["main"];
  const seen = new Set;
  for (const kind of ["header", "footer"]) {
    const add = (rId) => {
      const key = `${kind}:${rId}`;
      const parts = kind === "header" ? document.package.headers : document.package.footers;
      if (seen.has(key) || !parts?.has(rId))
        return;
      seen.add(key);
      ordered.push({ kind, rId });
    };
    for (const section of document.package.document.sections ?? []) {
      const refs = kind === "header" ? section.properties.headerReferences : section.properties.footerReferences;
      for (const variant of ["default", "first", "even"]) {
        for (const ref of refs ?? []) {
          if (ref.type === variant)
            add(ref.rId);
        }
      }
    }
    for (const story of stories) {
      if (story !== "main" && story.kind === kind)
        add(story.rId);
    }
  }
  for (const story of stories) {
    if (story !== "main" && (story.kind === "footnote" || story.kind === "endnote"))
      ordered.push(story);
  }
  return ordered;
};
var isHiddenRevision = (type, mode) => {
  if (mode === "original")
    return type === "insertion" || type === "moveTo";
  if (mode === "no-markup" || mode === "simple-markup")
    return type === "deletion" || type === "moveFrom";
  return false;
};
var paragraphShapes = (content, mode) => {
  const shapes = [];
  const visit = (items, visible = true) => {
    for (const item of items) {
      const itemVisible = visible && !isHiddenRevision(item.type, mode);
      if (item.type === "run") {
        for (const child of item.content) {
          if (child.type === "shape")
            shapes.push({ shape: child.shape, visible: itemVisible });
        }
      } else if (item.type === "hyperlink") {
        visit(item.children, itemVisible);
      } else if (item.type === "complexField") {
        visit(item.fieldResult, itemVisible);
      } else if ("content" in item) {
        visit(item.content, itemVisible);
      }
    }
  };
  visit(content);
  return shapes;
};
var getVisibleParagraphProjection = (paragraph, mode) => {
  if (mode === undefined || mode === "all-markup") {
    const projection = joinSearchProjections(paragraph.content.map(getParagraphContentSearchProjection));
    return { ...projection, offsets: [], hiddenContentBarriers: [] };
  }
  let text = "";
  let authoredOffset = 0;
  const offsets = [];
  const hiddenContentBarriers = [];
  const replacementBarriers = [];
  const atomicContentRanges = [];
  const fieldTextRanges = [];
  const excludedTextRanges = [];
  const pageBreakOffsets = [];
  const visit = (items) => {
    for (const item of items) {
      if (isHiddenRevision(item.type, mode)) {
        hiddenContentBarriers.push(text.length);
        authoredOffset += getParagraphContentSearchProjection(item).text.length;
        continue;
      }
      if (item.type === "hyperlink") {
        visit(item.children);
        continue;
      }
      if (item.type === "complexField" || item.type === "simpleField") {
        const start = text.length;
        visit(item.type === "complexField" ? item.fieldResult : item.content);
        fieldTextRanges.push({ start, end: text.length });
        if (isPageDependentSearchField(item.instruction))
          excludedTextRanges.push({ start, end: text.length });
        continue;
      }
      if (item.type !== "run" && "content" in item) {
        visit(item.content);
        continue;
      }
      const part = getParagraphContentSearchProjection(item);
      for (const offset of part.replacementBarriers ?? [])
        replacementBarriers.push(text.length + offset);
      for (const range of part.atomicContentRanges ?? [])
        atomicContentRanges.push({
          start: text.length + range.start,
          end: text.length + range.end
        });
      for (const range of part.fieldTextRanges ?? [])
        fieldTextRanges.push({
          start: text.length + range.start,
          end: text.length + range.end
        });
      for (const range of part.excludedTextRanges ?? [])
        excludedTextRanges.push({
          start: text.length + range.start,
          end: text.length + range.end
        });
      for (const offset of part.pageBreakOffsets)
        pageBreakOffsets.push(text.length + offset);
      for (let index = 0;index < part.text.length; index++)
        offsets.push(authoredOffset + index);
      text += part.text;
      authoredOffset += part.text.length;
    }
  };
  visit(paragraph.content);
  return {
    text,
    offsets,
    hiddenContentBarriers,
    pageBreakOffsets,
    excludedTextRanges,
    fieldTextRanges,
    atomicContentRanges,
    replacementBarriers
  };
};
var getFindParagraphText = (paragraph) => getVisibleParagraphProjection(paragraph, undefined).text;
var findInParagraph = (paragraph, searchText, options, paragraphIndex) => {
  const projection = getVisibleParagraphProjection(paragraph, options.displayMode);
  if (!projection.text) {
    return [];
  }
  return findAllMatches(projection.text, searchText, options).filter(({ start, end }) => !projection.pageBreakOffsets.some((offset) => offset > start && offset < end) && !(projection.excludedTextRanges ?? []).some((range) => range.start < end && range.end > start)).map(({ start, end }) => ({
    paragraphIndex,
    replacement: replacementForProjection({ projection, start, end }),
    contentIndex: findContentIndexAtOffset(paragraph, projection.offsets.at(start) ?? start),
    startOffset: projection.offsets.at(start) ?? start,
    endOffset: (itemBefore(projection.offsets, end) ?? end - 1) + 1,
    text: projection.text.slice(start, end)
  }));
};
var replacementForProjection = ({
  projection,
  start,
  end
}) => {
  if (projection.hiddenContentBarriers.some((offset) => offset > start && offset < end))
    return { status: "blocked", reason: "hidden-content" };
  if ((projection.fieldTextRanges ?? []).some((range) => range.start < end && range.end > start))
    return { status: "blocked", reason: "field-result" };
  if ((projection.atomicContentRanges ?? []).some((range) => range.start < end && range.end > start))
    return { status: "blocked", reason: "atomic-content" };
  if ((projection.replacementBarriers ?? []).some((offset) => offset > start && offset < end))
    return { status: "blocked", reason: "atomic-content" };
  for (let offset = start + 1;offset < end; offset++) {
    if ((projection.offsets.at(offset) ?? offset) !== (itemBefore(projection.offsets, offset) ?? offset - 1) + 1)
      return { status: "blocked", reason: "hidden-content" };
  }
  return { status: "allowed" };
};
var forEachParagraph = (blocks, visit, displayMode) => {
  let paragraphIndex = 0;
  const walkBlocks = (items, visible = true) => {
    for (const block of items) {
      if (isParagraph(block)) {
        visit(block, paragraphIndex, visible);
        paragraphIndex++;
        continue;
      }
      if (isTable(block)) {
        walkTable(block, visible);
        continue;
      }
      if (isBlockContainer(block)) {
        walkBlocks(block.content, visible);
      }
    }
  };
  const walkTable = (table, visible) => {
    for (const row of table.rows) {
      if (!isTableRow(row)) {
        continue;
      }
      for (const cell of row.cells) {
        if (isTableCell(cell)) {
          walkBlocks(cell.content, visible && isVisibleStructure(row.structuralChange, displayMode) && isVisibleStructure(cell.structuralChange, displayMode));
        }
      }
    }
  };
  walkBlocks(blocks);
};
var isVisibleStructure = (change, mode) => {
  if (mode === undefined || mode === "all-markup" || !change)
    return true;
  let kind;
  switch (change.type) {
    case "tableRowInsertion":
    case "tableCellInsertion":
      kind = "ins";
      break;
    case "tableRowDeletion":
    case "tableCellDeletion":
      kind = "del";
      break;
    case "tableCellMerge":
      kind = "merge";
      break;
    default: {
      const exhaustive = change;
      return exhaustive;
    }
  }
  return isTableCellRetainedInReviewView(kind, mode === "original" ? "original" : "final");
};
var PAGE_DEPENDENT_SEARCH_FIELDS = new Set([
  "PAGE",
  "NUMPAGES",
  "SECTIONPAGES",
  "PAGEREF"
]);
var isPageDependentSearchField = (instruction) => PAGE_DEPENDENT_SEARCH_FIELDS.has(parseFieldType(instruction));
var joinSearchProjections = (parts) => {
  let text = "";
  const pageBreakOffsets = [];
  const replacementBarriers = [];
  const atomicContentRanges = [];
  const fieldTextRanges = [];
  const excludedTextRanges = [];
  for (const part of parts) {
    const baseOffset = text.length;
    text += part.text;
    for (const offset of part.replacementBarriers ?? [])
      replacementBarriers.push(baseOffset + offset);
    for (const range of part.atomicContentRanges ?? [])
      atomicContentRanges.push({
        start: baseOffset + range.start,
        end: baseOffset + range.end
      });
    for (const range of part.fieldTextRanges ?? [])
      fieldTextRanges.push({
        start: baseOffset + range.start,
        end: baseOffset + range.end
      });
    for (const range of part.excludedTextRanges ?? [])
      excludedTextRanges.push({
        start: baseOffset + range.start,
        end: baseOffset + range.end
      });
    for (const offset of part.pageBreakOffsets) {
      pageBreakOffsets.push(baseOffset + offset);
    }
  }
  return {
    text,
    pageBreakOffsets,
    excludedTextRanges,
    fieldTextRanges,
    atomicContentRanges,
    replacementBarriers
  };
};
var getRunSearchProjection = (run) => {
  let text = "";
  const pageBreakOffsets = [];
  const replacementBarriers = [];
  const atomicContentRanges = [];
  for (const item of run.content) {
    switch (item.type) {
      case "preservedXml":
        if (!item.text)
          replacementBarriers.push(text.length);
        atomicContentRanges.push({
          start: text.length,
          end: text.length + item.text.length
        });
        text += item.text;
        break;
      case "text":
        text += item.text;
        break;
      case "symbol": {
        const character = decodeOoxmlSymbolCharacter(item.char);
        if (character)
          text += character;
        else
          replacementBarriers.push(text.length);
        break;
      }
      case "tab":
        text += "\t";
        break;
      case "softHyphen":
      case "noBreakHyphen":
        text += HYPHEN_TEXT_CARRIERS[item.type];
        break;
      case "break":
        if (item.breakType === "page")
          pageBreakOffsets.push(text.length);
        else
          text += `
`;
        break;
      case "footnoteRef":
      case "endnoteRef":
      case "drawing":
      case "shape":
      case "noteMarker":
      case "fieldChar":
      case "instrText":
      case "renderedPageBreak":
        replacementBarriers.push(text.length);
        break;
      default: {
        const unprojected = item;
        panic(`Unsupported run content: ${JSON.stringify(unprojected)}`);
      }
    }
  }
  return { text, pageBreakOffsets, atomicContentRanges, replacementBarriers };
};
var getHyperlinkSearchProjection = (hyperlink) => joinSearchProjections(hyperlink.children.map(getParagraphContentSearchProjection));
var noSearchText = () => ({
  text: "",
  pageBreakOffsets: [],
  replacementBarriers: [0]
});
var getParagraphContentSearchProjection = (content) => {
  switch (content.type) {
    case "run":
      return getRunSearchProjection(content);
    case "hyperlink":
      return getHyperlinkSearchProjection(content);
    case "inlineSdt":
    case "inlineWrapper":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      return joinSearchProjections(content.content.map(getParagraphContentSearchProjection));
    case "simpleField":
    case "complexField": {
      const projection = joinSearchProjections(content.type === "simpleField" ? content.content.map(getParagraphContentSearchProjection) : content.fieldResult.map(getRunSearchProjection));
      const part = {
        ...projection,
        fieldTextRanges: [{ start: 0, end: projection.text.length }]
      };
      return isPageDependentSearchField(content.instruction) ? { ...part, excludedTextRanges: [{ start: 0, end: part.text.length }] } : part;
    }
    case "preservedInline":
      return {
        text: content.text,
        pageBreakOffsets: [],
        atomicContentRanges: [{ start: 0, end: content.text.length }]
      };
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "commentReference":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
    case "mathEquation":
      return noSearchText();
    default: {
      const unprojected = content;
      panic(`Unsupported paragraph content: ${JSON.stringify(unprojected)}`);
    }
  }
};
var findContentIndexAtOffset = (paragraph, offset) => {
  let currentOffset = 0;
  for (let contentIndex = 0;contentIndex < paragraph.content.length; contentIndex++) {
    const item = paragraph.content[contentIndex];
    if (!item) {
      continue;
    }
    const itemLength = getParagraphContentSearchProjection(item).text.length;
    if (currentOffset + itemLength > offset) {
      return contentIndex;
    }
    currentOffset += itemLength;
  }
  return Math.max(0, paragraph.content.length - 1);
};
var isRecord = (value) => typeof value === "object" && value !== null;
var isParagraph = (value) => isRecord(value) && value["type"] === "paragraph" && Array.isArray(value["content"]);
var isTable = (value) => isRecord(value) && value["type"] === "table" && Array.isArray(value["rows"]);
var isTableRow = (value) => isRecord(value) && Array.isArray(value["cells"]);
var isTableCell = (value) => isRecord(value) && Array.isArray(value["content"]);
var isBlockContainer = (value) => isRecord(value) && (value["type"] === "blockSdt" || value["type"] === "blockCustomXml") && Array.isArray(value["content"]);
export {
  createDefaultFindOptions,
  createSearchPattern,
  escapeRegexString,
  findAllMatches,
  findInDocument,
  findInParagraph,
  getFindParagraphText,
  isPageDependentSearchField,
  replaceEligibility
};
