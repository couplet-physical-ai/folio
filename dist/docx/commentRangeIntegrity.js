// src/docx/commentRangeIntegrity.ts
import { setDocumentBodyComments } from "@stll/docx-core/model";
import { survivingComments, withBodyContent } from "@stll/docx-core/ops";
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import {
  withDirectRunsRewritten,
  withInlineContentRewritten,
  withRunTextBoxBlocksRewritten
} from "./paragraphTraversal.js";
var COMMENT_RANGE_MARKER_PATTERN = /<(?:[\w.-]+:)?commentRange(Start|End)(?:\s[^>]*?)?\s(?:[\w.-]+:)?id=["'](\d+)["']/gu;
var unbalancedCommentRangeIds = (xml) => {
  const firstStart = new Map;
  const lastEnd = new Map;
  for (const match of xml.matchAll(COMMENT_RANGE_MARKER_PATTERN)) {
    const [, half, id] = match;
    if (id === undefined) {
      continue;
    }
    if (half === "Start") {
      if (!firstStart.has(id)) {
        firstStart.set(id, match.index);
      }
      continue;
    }
    lastEnd.set(id, match.index);
  }
  const unbalanced = new Set;
  for (const id of new Set([...firstStart.keys(), ...lastEnd.keys()])) {
    const start = firstStart.get(id);
    const end = lastEnd.get(id);
    if (start === undefined || end === undefined || end < start) {
      unbalanced.add(id);
    }
  }
  return unbalanced;
};
var patchBreaksCommentRangeBalance = (originalXml, patchedXml) => {
  const introduced = unbalancedCommentRangeIds(patchedXml);
  if (introduced.size === 0) {
    return false;
  }
  const preexisting = unbalancedCommentRangeIds(originalXml);
  return [...introduced].some((id) => !preexisting.has(id));
};
var withoutOrphanCommentRanges = (doc) => {
  const validCommentIds = new Set((doc.package.document.comments ?? []).map((comment) => comment.id));
  const document = withoutOrphanDocumentBodyMarkers(doc.package.document, validCommentIds);
  const headers = withoutOrphanHeaderFooterMapMarkers(doc.package.headers, validCommentIds);
  const footers = withoutOrphanHeaderFooterMapMarkers(doc.package.footers, validCommentIds);
  const footnotes = withoutOrphanNoteMarkers(doc.package.footnotes, validCommentIds);
  const endnotes = withoutOrphanNoteMarkers(doc.package.endnotes, validCommentIds);
  if (!document && !headers && !footers && !footnotes && !endnotes) {
    return doc;
  }
  return {
    ...doc,
    package: {
      ...doc.package,
      ...document ? { document } : {},
      ...headers ? { headers } : {},
      ...footers ? { footers } : {},
      ...footnotes ? { footnotes } : {},
      ...endnotes ? { endnotes } : {}
    }
  };
};
var withoutExhaustedComments = (doc) => {
  const comments = survivingComments(doc);
  if (comments.length === (doc.package.document.comments ?? []).length)
    return doc;
  const documentBody = { ...doc.package.document };
  setDocumentBodyComments(documentBody, comments);
  return withoutOrphanCommentRanges({
    ...doc,
    package: { ...doc.package, document: documentBody }
  });
};
var withoutOrphanDocumentBodyMarkers = (document, validCommentIds) => {
  const content = withoutOrphanBlockMarkers(document.content, validCommentIds);
  const comments = withoutOrphanCommentBodyMarkers(document.comments, validCommentIds);
  if (!content && !comments) {
    return null;
  }
  const body = content ? withBodyContent(document, content) : document;
  return comments ? { ...body, comments } : body;
};
var withoutOrphanCommentBodyMarkers = (comments, validCommentIds) => {
  if (!comments) {
    return null;
  }
  let changed = false;
  const next = [];
  for (const comment of comments) {
    const content = withoutOrphanParagraphListMarkers(comment.content, validCommentIds);
    if (!content) {
      next.push(comment);
      continue;
    }
    changed = true;
    next.push({ ...comment, content });
  }
  return changed ? next : null;
};
var withoutOrphanParagraphListMarkers = (paragraphs, validCommentIds) => {
  let changed = false;
  const next = [];
  for (const paragraph of paragraphs) {
    const nextParagraph = withoutOrphanParagraphMarkers(paragraph, validCommentIds);
    if (nextParagraph !== paragraph) {
      changed = true;
    }
    next.push(nextParagraph);
  }
  return changed ? next : null;
};
var withoutOrphanHeaderFooterMapMarkers = (map, validCommentIds) => {
  if (!map) {
    return null;
  }
  let changed = false;
  const next = new Map;
  for (const [rId, headerFooter] of map) {
    const content = withoutOrphanBlockMarkers(headerFooter.content, validCommentIds);
    if (!content) {
      next.set(rId, headerFooter);
      continue;
    }
    changed = true;
    next.set(rId, { ...headerFooter, content });
  }
  return changed ? next : null;
};
var withoutOrphanNoteMarkers = (notes, validCommentIds) => {
  if (!notes) {
    return null;
  }
  let changed = false;
  const next = [];
  for (const note of notes) {
    const content = withoutOrphanBlockMarkers(note.content, validCommentIds);
    if (!content) {
      next.push(note);
      continue;
    }
    changed = true;
    next.push({ ...note, content });
  }
  return changed ? next : null;
};
var withoutOrphanBlockMarkers = (blocks, validCommentIds) => {
  let changed = false;
  const next = [];
  for (const block of blocks) {
    const nextBlock = withoutOrphanBlockMarker(block, validCommentIds);
    if (nextBlock !== block) {
      changed = true;
    }
    if (nextBlock !== null)
      next.push(nextBlock);
  }
  return changed ? next : null;
};
var withoutOrphanBlockMarker = (block, validCommentIds) => {
  switch (block.type) {
    case "paragraph":
      return withoutOrphanParagraphMarkers(block, validCommentIds);
    case "table":
      return withoutOrphanTableMarkers(block, validCommentIds);
    case "blockSdt":
    case "blockCustomXml": {
      const content = withoutOrphanBlockMarkers(block.content, validCommentIds);
      return content ? { ...block, content } : block;
    }
    case "commentRangeStart":
    case "commentRangeEnd":
      return validCommentIds.has(block.id) ? block : null;
    case "preservedBlock":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return block;
    default: {
      const unhandled = block;
      return unhandled;
    }
  }
};
var withoutOrphanTableMarkers = (table, validCommentIds) => {
  let changed = false;
  const rows = [];
  for (const row of table.rows) {
    const nextRow = withoutOrphanTableRowMarkers(row, validCommentIds);
    if (nextRow !== row) {
      changed = true;
    }
    rows.push(nextRow);
  }
  if (!changed) {
    return table;
  }
  return { ...table, rows };
};
var withoutOrphanTableRowMarkers = (row, validCommentIds) => {
  let changed = false;
  const cells = [];
  for (const cell of row.cells) {
    const nextCell = withoutOrphanTableCellMarkers(cell, validCommentIds);
    if (nextCell !== cell) {
      changed = true;
    }
    cells.push(nextCell);
  }
  if (!changed) {
    return row;
  }
  return { ...row, cells };
};
var withoutOrphanTableCellMarkers = (cell, validCommentIds) => {
  const content = withoutOrphanTableCellBlockMarkers(cell.content, validCommentIds);
  if (!content) {
    return cell;
  }
  return { ...cell, content };
};
var withoutOrphanTableCellBlockMarkers = (blocks, validCommentIds) => {
  let changed = false;
  const next = [];
  for (const block of blocks) {
    const nextBlock = withoutOrphanBlockMarker(block, validCommentIds);
    if (nextBlock !== block) {
      changed = true;
    }
    if (nextBlock !== null)
      next.push(nextBlock);
  }
  return changed ? next : null;
};
var withoutOrphanParagraphMarkers = (paragraph, validCommentIds) => {
  const content = withoutOrphanInlineMarkers(paragraph.content, validCommentIds);
  if (content === paragraph.content) {
    return paragraph;
  }
  return cloneParagraphWithPropertySource(paragraph, { content });
};
var withoutOrphanInlineMarkers = (content, validCommentIds) => {
  let changed = false;
  const next = [];
  for (const item of content) {
    if (isCommentMarker(item) && !validCommentIds.has(item.id)) {
      changed = true;
      continue;
    }
    const nested = withInlineContentRewritten(item, (children) => withoutOrphanInlineMarkers(children, validCommentIds));
    const rewritten = withDirectRunsRewritten(nested, (run) => withRunTextBoxBlocksRewritten(run, (blocks) => withoutOrphanBlockMarkers(blocks, validCommentIds) ?? blocks));
    if (rewritten !== item) {
      changed = true;
    }
    next.push(rewritten);
  }
  return changed ? next : content;
};
var isCommentMarker = (content) => content.type === "commentRangeStart" || content.type === "commentRangeEnd" || content.type === "commentReference";
export {
  patchBreaksCommentRangeBalance,
  unbalancedCommentRangeIds,
  withoutExhaustedComments,
  withoutOrphanCommentRanges
};
