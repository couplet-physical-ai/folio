// src/docx/serializer/commentSerializer.ts
import { Result } from "better-result";
import {
  assertValidOoxmlNumericIds,
  escapeXmlAttribute
} from "@stll/docx-core";
import { COMMENT_PART_RELATIONSHIPS } from "@stll/docx-core/model";
import { canonicalJson } from "../../utils/canonicalJson.js";
import { deterministicHexId } from "../../utils/hexId.js";
import { coveredRoots, POINT_ANCHOR_ATTRIBUTE } from "../commentAnchorHistory.js";
import { commentThreadParaId } from "../commentThreadKey.js";
import { serializeWithPreservedChildren } from "../containerChildren.js";
import { getDocumentSourceBaseline } from "../headerFooterVerbatim.js";
import { serializeParagraph } from "./paragraphSerializer.js";
import {
  serializePartElement
} from "./partNamespaces.js";
import { serializeTextFormatting } from "./textFormattingSerializer.js";
var canReplayCommentsPart = (document, sourceXml) => {
  const validity = Result.try(() => assertValidOoxmlNumericIds(sourceXml, "word/comments.xml"));
  if (validity.isErr())
    return false;
  const baseline = getDocumentSourceBaseline(document);
  if (baseline.type !== "captured" || canonicalJson(document.package.document.comments ?? []) !== canonicalJson(baseline.body.comments ?? []))
    return false;
  const points = document.package.document.comments?.filter((comment) => comment.parentId === undefined && comment.anchorKind === "point");
  if (points !== undefined && points.length > 0) {
    const covered = coveredRoots(document);
    const newlyCovered = points.filter(({ id }) => covered.has(id));
    if (newlyCovered.length) {
      const original = coveredRoots({
        ...document,
        package: { ...document.package, document: baseline.body }
      });
      if (newlyCovered.some(({ id }) => !original.has(id)))
        return false;
    }
  }
  return true;
};
var hasOwnedCommentsPart = (document) => [...document.package.relationships?.values() ?? []].some(({ type }) => type === COMMENT_PART_RELATIONSHIPS.comments.type);
var DEFAULT_ANNOTATION_REFERENCE_PROPERTIES = '<w:rPr><w:rStyle w:val="CommentReference"/></w:rPr>';
var PARAGRAPH_PROPERTIES_END = "</w:pPr>";
var serializeAnnotationReference = (formatting) => {
  const properties = formatting ? serializeTextFormatting(formatting) : DEFAULT_ANNOTATION_REFERENCE_PROPERTIES;
  return `<w:r>${properties}<w:annotationRef/></w:r>`;
};
function serializeParagraphWithAnnotationRef(paragraph, formatting) {
  const xml = serializeParagraph(paragraph);
  const annotationReference = serializeAnnotationReference(formatting);
  const propertiesEnd = xml.indexOf(PARAGRAPH_PROPERTIES_END);
  if (propertiesEnd !== -1) {
    const contentStart = propertiesEnd + PARAGRAPH_PROPERTIES_END.length;
    return `${xml.slice(0, contentStart)}${annotationReference}${xml.slice(contentStart)}`;
  }
  return xml.replace(/^<w:p(?=[\s>])[^>]*>/u, (openingTag) => `${openingTag}${annotationReference}`);
}
function serializeComment(comment) {
  const attrs = [
    `w:id="${comment.id}"`,
    `w:author="${escapeXmlAttribute(comment.author)}"`
  ];
  if (comment.parentId === undefined && comment.anchorKind === "point")
    attrs.push(`folio:${POINT_ANCHOR_ATTRIBUTE}="1"`);
  if (comment.initials !== undefined) {
    attrs.push(`w:initials="${escapeXmlAttribute(comment.initials)}"`);
  }
  if (comment.date) {
    attrs.push(`w:date="${escapeXmlAttribute(comment.date)}"`);
  }
  const paragraphs = comment.content.map((paragraph, index) => index === 0 ? serializeParagraphWithAnnotationRef(paragraph, comment.annotationReferenceFormatting) : serializeParagraph(paragraph));
  if (paragraphs.length === 0 && comment.preserved === undefined) {
    paragraphs.push(`<w:p>${serializeAnnotationReference(comment.annotationReferenceFormatting)}</w:p>`);
  }
  const body = serializeWithPreservedChildren(paragraphs, comment.preserved);
  return `<w:comment ${attrs.join(" ")}>${body}</w:comment>`;
}
var COMMENTS_BASELINE_PREFIXES = [
  "wpc",
  "mc",
  "o",
  "r",
  "m",
  "v",
  "wp",
  "w10",
  "w",
  "w14",
  "wp14",
  "wpg",
  "wpi",
  "wne",
  "wps"
];
var COMMENTS_EXTENDED_BASELINE_PREFIXES = [
  "mc",
  "w",
  "w15"
];
var XML_DECLARATION = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
`;
function threadedCommentIds(comments) {
  const needsPart = comments.some((comment) => comment.parentId !== undefined || comment.done !== undefined);
  return new Set(needsPart ? comments.map(({ id }) => id) : []);
}
var commentPlainText = (comment) => {
  let text = "";
  for (const paragraph of comment.content ?? []) {
    for (const item of paragraph.content ?? []) {
      if (item.type !== "run") {
        continue;
      }
      for (const runItem of item.content ?? []) {
        if (runItem.type === "text") {
          text += runItem.text;
        }
      }
    }
  }
  return text;
};
var planCommentParts = (comments) => {
  const byId = new Map;
  const order = [];
  for (const comment of comments) {
    if (byId.has(comment.id)) {
      continue;
    }
    byId.set(comment.id, comment);
    order.push(comment.id);
  }
  const planned = [...byId.values()];
  const threadedIds = threadedCommentIds(planned);
  const used = new Set;
  for (const comment of planned) {
    for (const paragraph of comment.content ?? []) {
      if (paragraph.paraId) {
        used.add(paragraph.paraId.toUpperCase());
      }
    }
  }
  const threadParaIdById = new Map;
  for (const id of order) {
    const comment = byId.get(id);
    const existing = commentThreadParaId((comment.content ?? []).map(({ paraId }) => paraId));
    if (existing) {
      threadParaIdById.set(id, existing);
      continue;
    }
    const last = (comment.content ?? []).at(-1);
    if (!threadedIds.has(id) || !last) {
      continue;
    }
    let minted = deterministicHexId(`comment:${id}:${commentPlainText(comment)}`);
    for (let salt = 1;used.has(minted.toUpperCase()); salt++) {
      minted = deterministicHexId(`comment:${id}:${salt}`);
    }
    used.add(minted.toUpperCase());
    last.paraId = minted;
    threadParaIdById.set(id, minted);
  }
  return { order, byId, threadParaIdById, threadedIds };
};
function serializeComments({ order, byId }, sourceBindings) {
  let body = "";
  for (const id of order) {
    body += serializeComment(byId.get(id));
  }
  return XML_DECLARATION + serializePartElement({
    partPath: "word/comments.xml",
    rootName: "w:comments",
    baselinePrefixes: COMMENTS_BASELINE_PREFIXES,
    sourceBindings,
    body
  });
}
function buildCommentExtendedEntries({
  order,
  byId,
  threadParaIdById,
  threadedIds
}) {
  if (threadedIds.size === 0) {
    return null;
  }
  const entries = [];
  for (const id of order) {
    if (!threadedIds.has(id)) {
      continue;
    }
    const paraId = threadParaIdById.get(id);
    if (!paraId) {
      continue;
    }
    const { parentId, done } = byId.get(id);
    const parentParaId = parentId !== undefined ? threadParaIdById.get(parentId) : undefined;
    entries.push({
      paraId,
      ...parentParaId !== undefined ? { paraIdParent: parentParaId } : {},
      ...done === undefined ? {} : { done }
    });
  }
  return entries.length > 0 ? entries : null;
}
function serializeCommentsExtended(plan) {
  const entries = buildCommentExtendedEntries(plan);
  if (!entries) {
    return null;
  }
  const body = entries.map((entry) => {
    const parentAttr = entry.paraIdParent !== undefined ? ` w15:paraIdParent="${escapeXmlAttribute(entry.paraIdParent)}"` : "";
    const doneAttr = entry.done === undefined ? "" : ` w15:done="${entry.done ? "1" : "0"}"`;
    return `<w15:commentEx w15:paraId="${escapeXmlAttribute(entry.paraId)}"${parentAttr}${doneAttr}/>`;
  }).join("");
  return XML_DECLARATION + serializePartElement({
    partPath: "word/commentsExtended.xml",
    rootName: "w15:commentsEx",
    baselinePrefixes: COMMENTS_EXTENDED_BASELINE_PREFIXES,
    sourceBindings: undefined,
    body
  });
}
export {
  canReplayCommentsPart,
  hasOwnedCommentsPart,
  planCommentParts,
  serializeComments,
  serializeCommentsExtended,
  threadedCommentIds
};
