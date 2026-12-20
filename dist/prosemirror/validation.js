// src/prosemirror/validation.ts
import { readNoteMarkerAttrs } from "../internal/noteMarkerAttrs.js";
import { subtreeHolds } from "../internal/subtreeHolds.js";
import {
  readBlockCustomXmlAttrs,
  readBlockSdtAttrs,
  readCharacterSpacingMarkAttrs,
  readCharacterStyleMarkAttrs,
  readCommentMarkAttrs,
  readEmphasisMarkAttrs,
  readFieldAttrs,
  readFontFamilyMarkAttrs,
  readFontSizeMarkAttrs,
  readFootnoteRefMarkAttrs,
  readHardBreakAttrs,
  readHighlightMarkAttrs,
  readHyperlinkMarkAttrs,
  readImageAttrs,
  readInlineWrapperMarkAttrs,
  readLanguageMarkAttrs,
  readMathAttrs,
  readPageBreakRunAttrs,
  readParagraphAttrs,
  readPreservedBlockAttrs,
  readPreservedXmlAttrs,
  readRunFormattingOverrideMarkAttrs,
  readRunIdentityMarkAttrs,
  readRunPropertyChangeMarkAttrs,
  readRunShadingMarkAttrs,
  readSdtAttrs,
  readShapeAttrs,
  readStrikeMarkAttrs,
  readSymbolAttrs,
  readTabAttrs,
  readTableAttrs,
  readTableCellAttrs,
  readTableRowAttrs,
  readTextBoxAttrs,
  readTextColorMarkAttrs,
  readTextEffectMarkAttrs,
  readTrackedChangeMarkAttrs,
  readUnderlineMarkAttrs
} from "./attrs/index.js";
import { readBookmarkBoundaryAttrs } from "./bookmarkBoundaryAttrs.js";
import { readCommentRangeBoundaryAttrs } from "./commentRangeBoundaryAttrs.js";
import { readCommentReferenceAttrs } from "./commentReferenceAttrs.js";
import { HYPHEN_ELEMENT_MARK_NAME } from "./conversion/hyphenTextCarriers.js";
import { fieldRequiresStructuredContent } from "./fieldRepresentation.js";
import { readHyphenElementMarkAttrs } from "./hyphenElementAttrs.js";
import { readMoveRangeBoundaryAttrs } from "./moveRangeBoundaryAttrs.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
import { isRunContentInlineNodeName } from "./runContentProjection.js";
import { RUN_FORMATTING_MARK_NAMES } from "./runFormattingMarkNames.js";
import { RUN_IDENTITY_MARK_NAME } from "./runIdentity.js";
import { PRESERVED_XML_LEVELS } from "./schema/nodes.js";
import { readTextBoxAnchorAttrs } from "./textBoxAnchorAttrs.js";
var COMPLEX_FIELD_RESULT_MARK_NAMES = new Set([
  ...RUN_FORMATTING_MARK_NAMES,
  RUN_IDENTITY_MARK_NAME,
  HYPHEN_ELEMENT_MARK_NAME,
  "runPropertyChange",
  "footnoteRef"
]);
var hasUnsupportedComplexFieldResultContent = (node) => node.content.content.some((child) => {
  if (child.type.name === "bookmarkBoundary") {
    return false;
  }
  const preservedXmlAttrs = child.type.name === "preservedXml" ? readPreservedXmlAttrs(child) : undefined;
  const inlinePreservedXml = preservedXmlAttrs?.ok && preservedXmlAttrs.value.level === PRESERVED_XML_LEVELS.inline;
  return inlinePreservedXml || !isRunContentInlineNodeName(child.type.name) || child.marks.some((mark) => !COMPLEX_FIELD_RESULT_MARK_NAMES.has(mark.type.name) && !mark.isInSet(node.marks));
});

class ProseMirrorDocumentValidationError extends Error {
  issues;
  constructor(context, issues) {
    super(`${context}:
${formatProseMirrorDocumentIssues(issues).join(`
`)}`);
    this.name = "ProseMirrorDocumentValidationError";
    this.issues = issues;
  }
}
var validDocumentCache = new WeakSet;
var validNodeCache = new WeakSet;
var validateProseMirrorDocument = (doc) => {
  const issues = [];
  if (doc.type.name !== "doc") {
    issues.push({
      path: "doc.type.name",
      message: `Expected doc, got ${doc.type.name}.`
    });
  }
  validateNode(doc, "doc", issues);
  validateBookmarkBoundaryStructure(doc, issues, holdsNoBookmarkBoundary);
  return {
    valid: issues.length === 0,
    issues
  };
};
var describeParagraph = (attrs, path) => {
  const paraId = attrs?.ok === true ? attrs.value.paraId : undefined;
  return paraId !== undefined && paraId.length > 0 ? `paragraph ${paraId}` : `paragraph at ${path}`;
};
var describeBookmark = (id, name) => name === null || name.length === 0 ? `Bookmark id ${id}` : `Bookmark "${name}" (id ${id})`;
var carriesBookmarkBoundary = (node) => {
  switch (node.type.name) {
    case "bookmarkBoundary":
    case "blockBookmarkBoundary":
      return true;
    case "paragraph": {
      const attrs = readParagraphAttrs(node);
      return !attrs.ok || (attrs.value.bookmarks?.length ?? 0) > 0;
    }
    case "table": {
      const attrs = readTableAttrs(node);
      return !attrs.ok || (attrs.value._bookmarks?.length ?? 0) > 0;
    }
    case "tableRow": {
      const attrs = readTableRowAttrs(node);
      return !attrs.ok || (attrs.value._bookmarks?.length ?? 0) > 0;
    }
    default:
      return false;
  }
};
var holdsBookmarkBoundary = subtreeHolds(carriesBookmarkBoundary);
var holdsNoBookmarkBoundary = (node) => !holdsBookmarkBoundary(node);
var bookmarkIssuesWalkingEveryNode = (doc) => {
  const issues = [];
  validateBookmarkBoundaryStructure(doc, issues, () => false);
  return issues;
};
var bookmarkIssues = (doc) => {
  const issues = [];
  validateBookmarkBoundaryStructure(doc, issues, holdsNoBookmarkBoundary);
  return issues;
};
var validateBookmarkBoundaryStructure = (doc, issues, skip, holders) => {
  const open = new Set;
  const startedBy = new Map;
  const registerStart = (boundary) => {
    const { id, name, path, paragraph, origin } = boundary;
    const previousOrigin = startedBy.get(id);
    if (previousOrigin !== undefined) {
      if (origin === "paragraph-attr" && previousOrigin === "paragraph-attr") {
        return false;
      }
      issues.push({
        path,
        message: `${describeBookmark(id, name)} has more than one start boundary (${paragraph}).`
      });
      return false;
    }
    startedBy.set(id, origin);
    open.add(id);
    return true;
  };
  const ended = new Set;
  const registerEnd = (id, path, paragraph) => {
    if (ended.has(id)) {
      issues.push({
        path,
        message: `${describeBookmark(id, null)} has more than one end boundary (${paragraph}).`
      });
      return;
    }
    ended.add(id);
    open.delete(id);
  };
  const visit = (node, path, paragraph) => {
    const paragraphAttrs = node.type.name === "paragraph" ? readParagraphAttrs(node) : null;
    const enclosingParagraph = node.type.name === "paragraph" ? describeParagraph(paragraphAttrs, path) : paragraph;
    const openedAttrBookmarks = [];
    if (paragraphAttrs?.ok) {
      for (const [index, bookmark] of (paragraphAttrs.value.bookmarks ?? []).entries()) {
        const bookmarkPath = `${path}.paragraph.attrs.bookmarks[${index}]`;
        const opened = registerStart({
          id: bookmark.id,
          name: bookmark.name,
          path: bookmarkPath,
          paragraph: enclosingParagraph,
          origin: "paragraph-attr"
        });
        if (opened) {
          openedAttrBookmarks.push({ id: bookmark.id, path: bookmarkPath });
        }
      }
    }
    if (node.type.name === "bookmarkBoundary" || node.type.name === "blockBookmarkBoundary") {
      const result = readBookmarkBoundaryAttrs(node);
      if (result.ok) {
        const attrs = result.value;
        const trackedChanges = node.marks.filter((mark) => mark.type.name === "insertion" || mark.type.name === "deletion");
        if (trackedChanges.length > 1) {
          issues.push({
            path,
            message: `Bookmark boundaries cannot carry multiple tracked-change parents (${enclosingParagraph}).`
          });
        }
        if (attrs.type === "start") {
          registerStart({
            id: attrs.id,
            name: attrs.name ?? null,
            path,
            paragraph: enclosingParagraph,
            origin: "boundary"
          });
        } else {
          registerEnd(attrs.id, path, enclosingParagraph);
        }
      }
    }
    let positionedBookmarks = [];
    if (node.type.name === "table") {
      const result = readTableAttrs(node);
      if (result.ok) {
        positionedBookmarks = result.value._bookmarks ?? [];
      }
    } else if (node.type.name === "tableRow") {
      const result = readTableRowAttrs(node);
      if (result.ok) {
        positionedBookmarks = result.value._bookmarks ?? [];
      }
    }
    const positionedBookmarksByChildIndex = new Map;
    for (const [index, positioned] of positionedBookmarks.entries()) {
      const markerPath = `${path}.${node.type.name}.attrs._bookmarks[${index}]`;
      if (positioned.index > node.childCount) {
        issues.push({
          path: `${markerPath}.index`,
          message: `Expected a child position between 0 and ${node.childCount}.`
        });
        continue;
      }
      const markers = positionedBookmarksByChildIndex.get(positioned.index);
      const atPosition = {
        marker: positioned.marker,
        path: markerPath
      };
      if (markers === undefined) {
        positionedBookmarksByChildIndex.set(positioned.index, [atPosition]);
      } else {
        markers.push(atPosition);
      }
    }
    const visitPositionedBookmarks = (childIndex) => {
      for (const {
        marker,
        path: markerPath
      } of positionedBookmarksByChildIndex.get(childIndex) ?? []) {
        if (marker.type === "bookmarkStart") {
          registerStart({
            id: marker.id,
            name: marker.name,
            path: markerPath,
            paragraph: enclosingParagraph,
            origin: "positioned"
          });
        } else if (open.has(marker.id)) {
          registerEnd(marker.id, markerPath, enclosingParagraph);
        }
      }
    };
    if (node === doc && holders !== undefined) {
      for (const index of holders)
        visit(node.child(index), `${path}.content[${index}]`, enclosingParagraph);
    } else {
      node.forEach((child, _offset, index) => {
        visitPositionedBookmarks(index);
        if (!skip(child))
          visit(child, `${path}.content[${index}]`, enclosingParagraph);
      });
    }
    visitPositionedBookmarks(node.childCount);
    for (const { id, path: bookmarkPath } of openedAttrBookmarks) {
      registerEnd(id, bookmarkPath, enclosingParagraph);
    }
  };
  visit(doc, "doc", "the document root");
};
var assertValidProseMirrorDocument = (doc, context) => {
  if (validDocumentCache.has(doc)) {
    return;
  }
  const validation = validateProseMirrorDocument(doc);
  if (validation.valid) {
    validDocumentCache.add(doc);
    return;
  }
  throw new ProseMirrorDocumentValidationError(context, validation.issues);
};
var assertValidProseMirrorDocumentKeeping = (doc, context, previous) => {
  const before = previous?.doc;
  const count = doc.childCount;
  const old = before?.childCount ?? 0;
  let start = 0;
  while (start < count && start < old && doc.child(start) === before?.child(start))
    start += 1;
  let after = 0;
  while (after < count - start && after < old - start && doc.child(count - 1 - after) === before?.child(old - 1 - after))
    after += 1;
  const issues = [];
  if (doc.type.name !== "doc") {
    issues.push({
      path: "doc.type.name",
      message: `Expected doc, got ${doc.type.name}.`
    });
  }
  validateNodeAttrs(doc, "doc", issues);
  validateMarks(doc.marks, "doc", issues);
  for (let index = start;index < count - after; index += 1)
    validateNode(doc.child(index), `doc.content[${index}]`, issues);
  const shift = count - old;
  const holders = [];
  for (const index of previous?.holders ?? [])
    if (index < start)
      holders.push(index);
  for (let index = start;index < count - after; index += 1)
    if (holdsBookmarkBoundary(doc.child(index)))
      holders.push(index);
  for (const index of previous?.holders ?? [])
    if (index >= old - after)
      holders.push(index + shift);
  validateBookmarkBoundaryStructure(doc, issues, holdsNoBookmarkBoundary, holders);
  if (issues.length > 0)
    throw new ProseMirrorDocumentValidationError(context, issues);
  validNodeCache.add(doc);
  validDocumentCache.add(doc);
  return { doc, holders };
};
var formatProseMirrorDocumentIssues = (issues) => issues.map((issue) => `ProseMirror document error at ${issue.path}: ${issue.message}`);
var validateNode = (node, path, issues) => {
  if (validNodeCache.has(node)) {
    return;
  }
  const issueCountBeforeNode = issues.length;
  validateNodeAttrs(node, path, issues);
  validateMarks(node.marks, path, issues);
  node.forEach((child, _offset, index) => {
    validateNode(child, `${path}.content[${index}]`, issues);
  });
  if (issues.length === issueCountBeforeNode) {
    validNodeCache.add(node);
  }
};
var validateNodeAttrs = (node, path, issues) => {
  switch (node.type.name) {
    case "doc":
    case "text":
    case "horizontalRule":
    case "pageBreak":
    case "renderedPageBreak":
      return;
    case "bookmarkBoundary":
    case "blockBookmarkBoundary":
      appendAttrIssues(path, readBookmarkBoundaryAttrs(node), issues);
      return;
    case "commentReference":
      appendAttrIssues(path, readCommentReferenceAttrs(node), issues);
      return;
    case "commentRangeBoundary":
    case "blockCommentRangeBoundary":
      appendAttrIssues(path, readCommentRangeBoundaryAttrs(node), issues);
      return;
    case "rangeAnchor":
      appendAttrIssues(path, readRangeAnchorAttrs(node), issues);
      return;
    case "moveRangeBoundary":
    case "blockMoveRangeBoundary":
      appendAttrIssues(path, readMoveRangeBoundaryAttrs(node), issues);
      return;
    case "tab":
      appendAttrIssues(path, readTabAttrs(node), issues);
      return;
    case "symbol":
      appendAttrIssues(path, readSymbolAttrs(node), issues);
      return;
    case "noteMarker":
      appendAttrIssues(path, readNoteMarkerAttrs(node), issues);
      return;
    case "preservedXml":
      appendAttrIssues(path, readPreservedXmlAttrs(node), issues);
      return;
    case "preservedBlock":
      appendAttrIssues(path, readPreservedBlockAttrs(node), issues);
      return;
    case "hardBreak":
      appendAttrIssues(path, readHardBreakAttrs(node), issues);
      return;
    case "pageBreakRun":
      appendAttrIssues(path, readPageBreakRunAttrs(node), issues);
      return;
    case "paragraph":
      appendAttrIssues(path, readParagraphAttrs(node), issues);
      return;
    case "table":
      appendAttrIssues(path, readTableAttrs(node), issues);
      return;
    case "tableRow":
      appendAttrIssues(path, readTableRowAttrs(node), issues);
      return;
    case "tableCell":
    case "tableHeader":
      appendAttrIssues(path, readTableCellAttrs(node), issues);
      return;
    case "image":
      appendAttrIssues(path, readImageAttrs(node), issues);
      return;
    case "field":
      appendAttrIssues(path, readFieldAttrs(node), issues);
      if (node.childCount > 0) {
        issues.push({
          path: `${path}.content`,
          message: "Ordinary fields cannot contain structured result children."
        });
      }
      return;
    case "structuredField":
      {
        const fieldAttrs = readFieldAttrs(node);
        appendAttrIssues(path, fieldAttrs, issues);
        if (fieldAttrs.ok) {
          const hasStructuredHyperlink = node.content.content.some((child) => child.marks.some((mark) => mark.type.name === "hyperlink"));
          if (!fieldRequiresStructuredContent(node.content.content)) {
            issues.push({
              path: `${path}.content`,
              message: "Structured fields require run metadata, distinct run marks or inline structure."
            });
          } else if (fieldAttrs.value.fieldKind === "complex" && hasStructuredHyperlink) {
            issues.push({
              path: `${path}.content`,
              message: "Complex field results cannot contain hyperlink content."
            });
          } else if (fieldAttrs.value.fieldKind === "complex" && hasUnsupportedComplexFieldResultContent(node)) {
            issues.push({
              path: `${path}.content`,
              message: "Complex field results can contain only run-representable content."
            });
          }
          node.forEach((child, _offset, index) => {
            const childPath = `${path}.content[${index}]`;
            const hasHyperlink = child.marks.some((mark) => mark.type.name === "hyperlink");
            if (fieldAttrs.value.fieldKind === "complex" && child.type.name === "bookmarkBoundary") {
              issues.push({
                path: childPath,
                message: "Complex field results cannot contain bookmark boundaries."
              });
            } else if (child.type.name === "bookmarkBoundary" && !hasHyperlink) {
              issues.push({
                path: childPath,
                message: "Bookmark boundaries inside fields require a hyperlink parent."
              });
            }
          });
        }
      }
      return;
    case "math":
      appendAttrIssues(path, readMathAttrs(node), issues);
      return;
    case "sdt":
      appendAttrIssues(path, readSdtAttrs(node), issues);
      return;
    case "blockSdt":
      appendAttrIssues(path, readBlockSdtAttrs(node), issues);
      for (let i = 0;i < node.childCount; i += 1) {
        validateNode(node.child(i), `${path}.content[${i}]`, issues);
      }
      return;
    case "blockCustomXml":
      appendAttrIssues(path, readBlockCustomXmlAttrs(node), issues);
      for (let i = 0;i < node.childCount; i += 1) {
        validateNode(node.child(i), `${path}.content[${i}]`, issues);
      }
      return;
    case "shape":
      appendAttrIssues(path, readShapeAttrs(node), issues);
      return;
    case "textBox":
      appendAttrIssues(path, readTextBoxAttrs(node), issues);
      return;
    case "textBoxAnchor":
      appendAttrIssues(path, readTextBoxAnchorAttrs(node), issues);
      return;
    default:
      issues.push({
        path: `${path}.type.name`,
        message: `Unsupported ProseMirror node type ${node.type.name}.`
      });
  }
};
var validMarks = new WeakSet;
var validateMarks = (marks, path, issues) => {
  for (const [index, mark] of marks.entries()) {
    if (validMarks.has(mark)) {
      continue;
    }
    const issueCount = issues.length;
    validateMark(mark, `${path}.marks[${index}]`, issues);
    if (issues.length === issueCount) {
      validMarks.add(mark);
    }
  }
};
var validateMark = (mark, markPath, issues) => {
  switch (mark.type.name) {
    case "bold":
    case "italic":
    case "subscript":
    case "superscript":
    case "allCaps":
    case "smallCaps":
    case "emboss":
    case "imprint":
    case "hidden":
    case "textShadow":
    case "textOutline":
    case "rtl":
      return;
    case "hyphenElement":
      appendAttrIssues(markPath, readHyphenElementMarkAttrs(mark), issues);
      return;
    case "textEffect":
      appendAttrIssues(markPath, readTextEffectMarkAttrs(mark), issues);
      return;
    case "underline":
      appendAttrIssues(markPath, readUnderlineMarkAttrs(mark), issues);
      return;
    case "strike":
      appendAttrIssues(markPath, readStrikeMarkAttrs(mark), issues);
      return;
    case "textColor":
      appendAttrIssues(markPath, readTextColorMarkAttrs(mark), issues);
      return;
    case "highlight":
      appendAttrIssues(markPath, readHighlightMarkAttrs(mark), issues);
      return;
    case "runShading":
      appendAttrIssues(markPath, readRunShadingMarkAttrs(mark), issues);
      return;
    case "fontSize":
      appendAttrIssues(markPath, readFontSizeMarkAttrs(mark), issues);
      return;
    case "fontFamily":
      appendAttrIssues(markPath, readFontFamilyMarkAttrs(mark), issues);
      return;
    case "language":
      appendAttrIssues(markPath, readLanguageMarkAttrs(mark), issues);
      return;
    case "characterSpacing":
      appendAttrIssues(markPath, readCharacterSpacingMarkAttrs(mark), issues);
      return;
    case "characterStyle":
      appendAttrIssues(markPath, readCharacterStyleMarkAttrs(mark), issues);
      return;
    case "emphasisMark":
      appendAttrIssues(markPath, readEmphasisMarkAttrs(mark), issues);
      return;
    case "footnoteRef":
      appendAttrIssues(markPath, readFootnoteRefMarkAttrs(mark), issues);
      return;
    case "comment":
      appendAttrIssues(markPath, readCommentMarkAttrs(mark), issues);
      return;
    case "insertion":
    case "deletion":
      appendAttrIssues(markPath, readTrackedChangeMarkAttrs(mark), issues);
      return;
    case "runPropertyChange":
      appendAttrIssues(markPath, readRunPropertyChangeMarkAttrs(mark), issues);
      return;
    case "runIdentity":
      appendAttrIssues(markPath, readRunIdentityMarkAttrs(mark), issues);
      return;
    case "runFormattingOverride":
      appendAttrIssues(markPath, readRunFormattingOverrideMarkAttrs(mark), issues);
      return;
    case "hyperlink":
      appendAttrIssues(markPath, readHyperlinkMarkAttrs(mark), issues);
      return;
    case "inlineWrapper":
      appendAttrIssues(markPath, readInlineWrapperMarkAttrs(mark), issues);
      return;
    default:
      issues.push({
        path: `${markPath}.type.name`,
        message: `Unsupported ProseMirror mark type ${mark.type.name}.`
      });
  }
};
var appendAttrIssues = (path, result, issues) => {
  if (result.ok) {
    return;
  }
  for (const issue of result.issues) {
    issues.push(withPathPrefix(path, issue));
  }
};
var withPathPrefix = (prefix, issue) => ({
  path: `${prefix}.${issue.path}`,
  message: issue.message
});
export {
  ProseMirrorDocumentValidationError,
  assertValidProseMirrorDocument,
  assertValidProseMirrorDocumentKeeping,
  bookmarkIssues,
  bookmarkIssuesWalkingEveryNode,
  formatProseMirrorDocumentIssues,
  validateProseMirrorDocument
};
