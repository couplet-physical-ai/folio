// src/docx/commentParser.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { markMisplacedAutomaticNoteMarks } from "./automaticNoteMarkImport.js";
import { hasPointHistory } from "./commentAnchorHistory.js";
import { commentThreadParaId } from "./commentThreadKey.js";
import {
  CAPTURE,
  dispatchChildrenWithContext
} from "./containerChildren.js";
import {
  PARA_ID_NAMESPACE_URIS,
  paraIdAttribute,
  paraIdParentAttribute
} from "./paraIdAttribute.js";
import { parseParagraph } from "./paragraphParser.js";
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import { standalonePreviewLedger } from "./previewBudget.js";
import { parseRunProperties, RUN_PROPERTY_OWNERS } from "./runParser.js";
import {
  findChild,
  getAttribute,
  getAttributeByNamespaceUri,
  getChildElements,
  getLocalName,
  parseOnOffValue,
  parseXml
} from "./xmlParser.js";
var DECIMAL_NUMBER = /^[+-]?\d+$/u;
var DEFAULT_ANNOTATION_REFERENCE_STYLE_ID = "CommentReference";
var normalizeAnnotationReferenceFormatting = (formatting) => {
  if (formatting?.styleId === DEFAULT_ANNOTATION_REFERENCE_STYLE_ID && Object.keys(formatting).length === 1) {
    return;
  }
  return formatting;
};
var normalizeFirstCommentParagraph = (paragraphElement, paragraph, theme) => {
  const firstContentElement = getChildElements(paragraphElement).find((element) => getLocalName(element.name) !== "pPr");
  if (!firstContentElement || getLocalName(firstContentElement.name) !== "r" || !findChild(firstContentElement, "w", "annotationRef")) {
    return { paragraph };
  }
  const runProperties = findChild(firstContentElement, "w", "rPr");
  const annotationReferenceFormatting = normalizeAnnotationReferenceFormatting(runProperties ? parseRunProperties(runProperties, theme, RUN_PROPERTY_OWNERS.standalone) : undefined);
  const firstParsedContent = paragraph.content.at(0);
  const normalizedParagraph = firstParsedContent?.type === "run" && firstParsedContent.content.every((item) => item.type === "preservedXml" && item.text === "") ? cloneParagraphWithPropertySource(paragraph, {
    content: paragraph.content.slice(1)
  }) : paragraph;
  return {
    paragraph: normalizedParagraph,
    ...annotationReferenceFormatting !== undefined ? { annotationReferenceFormatting } : {}
  };
};
function parseCommentsExtensible(xml) {
  const dateUtcByParaId = new Map;
  const root = parseXml(xml);
  const container = findChild(root, "w16cex", "commentsExtensible") ?? root;
  for (const child of getChildElements(container)) {
    const localName = child.name?.replace(/^.*:/u, "") ?? "";
    if (localName !== "comment") {
      continue;
    }
    const paraId = paraIdAttribute(child);
    const dateUtc = getAttributeByNamespaceUri(child, PARA_ID_NAMESPACE_URIS, "dateUtc") ?? child.attributes?.["w16cex:dateUtc"] ?? child.attributes?.["w15:dateUtc"];
    const key = paraId === undefined ? null : paraId.toUpperCase();
    if (key && dateUtc && !dateUtcByParaId.has(key)) {
      dateUtcByParaId.set(key, String(dateUtc));
    }
  }
  return dateUtcByParaId;
}
function parseCommentsExtended(xml) {
  const infoByParaId = new Map;
  const root = parseXml(xml);
  const container = findChild(root, "w15", "commentsEx") ?? root;
  for (const child of getChildElements(container)) {
    const localName = child.name?.replace(/^.*:/u, "") ?? "";
    if (localName !== "commentEx") {
      continue;
    }
    const paraId = paraIdAttribute(child);
    if (!paraId) {
      continue;
    }
    const key = paraId.toUpperCase();
    if (infoByParaId.has(key)) {
      continue;
    }
    const parentParaId = paraIdParentAttribute(child);
    const doneAttr = getAttribute(child, "w15", "done") ?? child.attributes?.["w15:done"];
    const info = {};
    if (parentParaId) {
      info.parentParaId = String(parentParaId).toUpperCase();
    }
    if (doneAttr !== undefined) {
      info.done = parseOnOffValue(String(doneAttr).toLowerCase()) ?? false;
    }
    infoByParaId.set(key, info);
  }
  return infoByParaId;
}
var COMMENT_BODY_HANDLERS = {
  p: (contentChild, walk) => {
    const { styles, theme, rels, media, previews, paragraphs } = walk;
    const paragraph = parseParagraph(contentChild, styles, theme, null, rels, media, {
      previews
    });
    if (paragraphs.length > 0) {
      paragraphs.push(paragraph);
      return;
    }
    const normalized = normalizeFirstCommentParagraph(contentChild, paragraph, theme);
    walk.annotationReferenceFormatting = normalized.annotationReferenceFormatting;
    paragraphs.push(normalized.paragraph);
  },
  altChunk: CAPTURE,
  bookmarkEnd: CAPTURE,
  bookmarkStart: CAPTURE,
  commentRangeEnd: CAPTURE,
  commentRangeStart: CAPTURE,
  customXml: CAPTURE,
  customXmlDelRangeEnd: CAPTURE,
  customXmlDelRangeStart: CAPTURE,
  customXmlInsRangeEnd: CAPTURE,
  customXmlInsRangeStart: CAPTURE,
  customXmlMoveFromRangeEnd: CAPTURE,
  customXmlMoveFromRangeStart: CAPTURE,
  customXmlMoveToRangeEnd: CAPTURE,
  customXmlMoveToRangeStart: CAPTURE,
  del: CAPTURE,
  ins: CAPTURE,
  moveFrom: CAPTURE,
  moveFromRangeEnd: CAPTURE,
  moveFromRangeStart: CAPTURE,
  moveTo: CAPTURE,
  moveToRangeEnd: CAPTURE,
  moveToRangeStart: CAPTURE,
  permEnd: CAPTURE,
  permStart: CAPTURE,
  proofErr: CAPTURE,
  sdt: CAPTURE,
  tbl: CAPTURE
};
function parseComments(commentsXml, styles, theme, rels, media, commentsExtensibleXml, commentsExtendedXml, context, previews = standalonePreviewLedger()) {
  if (!commentsXml) {
    return [];
  }
  const root = parseXml(commentsXml);
  const dateUtcByParaId = commentsExtensibleXml ? parseCommentsExtensible(commentsExtensibleXml) : new Map;
  const extendedByParaId = commentsExtendedXml ? parseCommentsExtended(commentsExtendedXml) : new Map;
  const commentsEl = findChild(root, "w", "comments") ?? root;
  const children = getChildElements(commentsEl);
  const parsed = [];
  const commentIdByParaId = new Map;
  for (const child of children) {
    const localName = child.name?.replace(/^.*:/u, "") ?? "";
    if (localName !== "comment") {
      continue;
    }
    const rawId = getAttribute(child, "w", "id");
    const id = rawId !== null && DECIMAL_NUMBER.test(rawId) ? Number.parseInt(rawId, 10) : Number.NaN;
    if (Number.isNaN(id)) {
      context?.warn({
        code: PARSE_WARNING_CODES.missingCommentId,
        element: "w:comment",
        ...rawId === null ? {} : { value: rawId }
      });
      continue;
    }
    const rawAuthor = getAttribute(child, "w", "author");
    const author = parseCommentAuthor(rawAuthor);
    const rawInitials = getAttribute(child, "w", "initials");
    const initials = rawInitials !== null ? String(rawInitials) : undefined;
    const rawDate = getAttribute(child, "w", "date");
    const localDate = rawDate !== null ? String(rawDate) : undefined;
    const rawParaId = paraIdAttribute(child) ?? commentThreadParaId(getChildElements(child).filter((sub) => (sub.name?.replace(/^.*:/u, "") ?? "") === "p").map(paraIdAttribute));
    const paraId = rawParaId ? String(rawParaId).toUpperCase() : null;
    const dateUtc = paraId ? dateUtcByParaId.get(paraId) : undefined;
    const date = dateUtc ?? localDate;
    const extendedInfo = paraId ? extendedByParaId.get(paraId) : undefined;
    const done = extendedInfo?.done;
    markMisplacedAutomaticNoteMarks({ root: child, context });
    const walk = {
      styles,
      theme,
      rels,
      media,
      previews,
      paragraphs: [],
      annotationReferenceFormatting: undefined
    };
    const preserved = dispatchChildrenWithContext({
      element: child,
      container: "w:comment",
      capturePosition: () => walk.paragraphs.length,
      handlers: COMMENT_BODY_HANDLERS,
      context: walk
    });
    const { paragraphs, annotationReferenceFormatting } = walk;
    if (paraId && !commentIdByParaId.has(paraId)) {
      commentIdByParaId.set(paraId, id);
    }
    parsed.push({
      comment: {
        id,
        author,
        ...hasPointHistory(child) ? { anchorKind: "point" } : {},
        ...initials !== undefined ? { initials } : {},
        ...date !== undefined ? { date } : {},
        ...done !== undefined ? { done } : {},
        ...annotationReferenceFormatting !== undefined ? { annotationReferenceFormatting } : {},
        ...preserved !== undefined ? { preserved } : {},
        content: paragraphs
      },
      threadParaId: paraId
    });
  }
  const comments = [];
  for (const { comment, threadParaId } of parsed) {
    const parentParaId = threadParaId ? extendedByParaId.get(threadParaId)?.parentParaId : undefined;
    const parentId = parentParaId ? commentIdByParaId.get(parentParaId) : undefined;
    if (parentId !== undefined && parentId !== comment.id) {
      comment.parentId = parentId;
    }
    comments.push(comment);
  }
  return comments;
}
var parseCommentAuthor = (author) => {
  if (author === "") {
    return "";
  }
  return author?.trim() || "Unknown";
};
export {
  parseComments,
  parseCommentsExtended
};
