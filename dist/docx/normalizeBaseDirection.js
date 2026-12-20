// src/docx/normalizeBaseDirection.ts
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import { detectBaseDirection } from "../utils/baseDirection.js";
import { cloneParagraphWithoutPropertySource } from "./paragraphPropertySource.js";
var runText = (run) => {
  let text = "";
  for (const piece of run.content) {
    if (piece.type === "text") {
      text += piece.text;
    }
  }
  return text;
};
var hyperlinkText = (link) => {
  let text = "";
  for (const child of link.children) {
    if (child.type === "run") {
      text += runText(child);
    }
  }
  return text;
};
function paragraphContentText(items) {
  let text = "";
  for (const item of items) {
    text += singleItemText(item);
  }
  return text;
}
function singleItemText(item) {
  switch (item.type) {
    case "run":
      return runText(item);
    case "hyperlink":
      return hyperlinkText(item);
    case "simpleField":
    case "insertion":
    case "moveTo":
      return paragraphContentText(item.content);
    case "complexField":
      return paragraphContentText(item.fieldResult);
    case "inlineSdt":
      return paragraphContentText(item.content);
    default:
      return "";
  }
}
var paragraphText = (paragraph) => paragraphContentText(paragraph.content);
var normalizeParagraph = (paragraph, styles) => {
  const effectiveBidi = paragraph.formatting?.bidi ?? styles.resolveParagraphStyle(paragraph.formatting?.styleId).paragraphFormatting?.bidi;
  if (effectiveBidi != null) {
    return paragraph;
  }
  if (detectBaseDirection(paragraphText(paragraph)) !== "rtl") {
    return paragraph;
  }
  return cloneParagraphWithoutPropertySource(paragraph, {
    formatting: { ...paragraph.formatting, bidi: true }
  });
};
var normalizeTable = (table, styles) => ({
  ...table,
  rows: table.rows.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => ({
      ...cell,
      content: cell.content.map((block) => normalizeCellBlock(block, styles))
    }))
  }))
});
var normalizeCellBlock = (block, styles) => {
  switch (block.type) {
    case "paragraph":
      return normalizeParagraph(block, styles);
    case "table":
      return normalizeTable(block, styles);
    case "blockSdt":
    case "blockCustomXml":
      return {
        ...block,
        content: block.content.map((child) => normalizeCellBlock(child, styles))
      };
    case "preservedBlock":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return block;
    default: {
      const unreachable = block;
      return unreachable;
    }
  }
};
var normalizeBlocks = (blocks, styles) => blocks.map((block) => {
  if (block.type === "paragraph") {
    return normalizeParagraph(block, styles);
  }
  if (block.type === "table") {
    return normalizeTable(block, styles);
  }
  if (block.type === "preservedBlock" || block.type === "bookmarkStart" || block.type === "bookmarkEnd" || block.type === "commentRangeStart" || block.type === "commentRangeEnd" || block.type === "moveFromRangeStart" || block.type === "moveFromRangeEnd" || block.type === "moveToRangeStart" || block.type === "moveToRangeEnd") {
    return block;
  }
  return { ...block, content: normalizeBlocks(block.content, styles) };
});
var normalizeBaseDirection = (doc) => {
  const styles = createStyleResolver(doc.package.styles);
  return {
    ...doc,
    package: {
      ...doc.package,
      document: {
        ...doc.package.document,
        content: normalizeBlocks(doc.package.document.content, styles)
      }
    }
  };
};
export {
  normalizeBaseDirection
};
