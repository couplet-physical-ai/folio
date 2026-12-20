// src/docx/server/templatePlan/sourceComments.ts
import { Result } from "better-result";
import { captureVerbatimXml } from "../../verbatimCapture.js";
import { cloneElement, getLocalName } from "../../xmlParser.js";
import { readPartText } from "./package.js";
import { segmentPieces } from "./plan.js";
import { readFamilyPart } from "./sourceHeaders.js";
import {
  elementChildren,
  integerOrNull,
  maxOf,
  rangeOf,
  readRawPart,
  spliceXml,
  walkElements,
  wAttr,
  wName
} from "./xml.js";
var WORDPROCESSINGML = "application/vnd.openxmlformats-officedocument.wordprocessingml.";
var COMMENT_PARTS = {
  comments: {
    type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments",
    contentType: `${WORDPROCESSINGML}comments+xml`,
    fileName: "comments.xml"
  },
  commentsExtended: {
    type: "http://schemas.microsoft.com/office/2011/relationships/commentsExtended",
    contentType: `${WORDPROCESSINGML}commentsExtended+xml`,
    fileName: "commentsExtended.xml"
  },
  commentsIds: {
    type: "http://schemas.microsoft.com/office/2016/09/relationships/commentsIds",
    contentType: `${WORDPROCESSINGML}commentsIds+xml`,
    fileName: "commentsIds.xml"
  },
  commentsExtensible: {
    type: "http://schemas.microsoft.com/office/2018/08/relationships/commentsExtensible",
    contentType: `${WORDPROCESSINGML}commentsExtensible+xml`,
    fileName: "commentsExtensible.xml"
  },
  people: {
    type: "http://schemas.microsoft.com/office/2011/relationships/people",
    contentType: `${WORDPROCESSINGML}people+xml`,
    fileName: "people.xml"
  }
};
var COMMENT_EXTENSIONS = [
  "commentsExtended",
  "commentsIds",
  "commentsExtensible",
  "people"
];
var commentPartPath = ({ pkg }, type) => {
  for (const relationship of pkg.documentRelationships.values()) {
    if (relationship.type === type && relationship.targetMode !== "External") {
      const path = pkg.resolveDocumentTarget(relationship.target);
      return pkg.paths.has(path) ? path : null;
    }
  }
  return null;
};
var readCommentExtension = async (document, kind) => {
  const path = commentPartPath(document, COMMENT_PARTS[kind].type);
  const xml = await readPartText(document.pkg, path);
  if (Result.isError(xml)) {
    return xml;
  }
  const part = path === null || xml.value === null ? null : readRawPart(path, xml.value);
  return Result.ok(path === null || part === null ? null : { kind, path, xml: part.xml, root: part.root });
};
var readSourceComments = async (source) => {
  const path = commentPartPath(source, COMMENT_PARTS.comments.type);
  const part = await readFamilyPart(source, path);
  if (Result.isError(part)) {
    return part;
  }
  if (part.value === null) {
    return Result.ok(null);
  }
  const byId = new Map;
  for (const block of part.value.blocks) {
    const id = wName(block) === "comment" ? wAttr(block, "id") : null;
    if (id !== null) {
      byId.set(id, block);
    }
  }
  const extensions = [];
  for (const kind of COMMENT_EXTENSIONS) {
    const extension = await readCommentExtension(source, kind);
    if (Result.isError(extension)) {
      return extension;
    }
    if (extension.value !== null) {
      extensions.push(extension.value);
    }
  }
  return Result.ok({
    part: part.value,
    byId,
    total: elementChildren(part.value.root).filter((child) => wName(child) === "comment").length,
    extensions
  });
};
var placedCommentMarks = (paragraphs) => {
  const placed = {
    start: new Set,
    end: new Set,
    reference: new Set
  };
  for (const segments of paragraphs) {
    for (const piece of segmentPieces(segments)) {
      const mark = piece.atom?.comment;
      if (piece.kind === "commentMark" && mark !== undefined) {
        placed[mark.kind].add(mark.id);
      }
    }
  }
  return placed;
};
var highestCommentId = (root) => maxOf(elementChildren(root).filter((child) => wName(child) === "comment").map((child) => integerOrNull(wAttr(child, "id"))).filter((id) => id !== null), -1);
var attributeByLocalName = (element, localName) => {
  for (const [name, value] of Object.entries(element.attributes ?? {})) {
    if (value !== undefined && getLocalName(name) === localName && !name.startsWith("xmlns")) {
      return String(value);
    }
  }
  return null;
};
var commentParagraphIds = (comments) => {
  const ids = new Set;
  for (const comment of comments) {
    walkElements(comment, (element) => {
      const id = attributeByLocalName(element, "paraId");
      if (id !== null) {
        ids.add(id.toUpperCase());
      }
    });
  }
  return ids;
};
var keptExtensionEntries = (extensions, paragraphIds) => {
  const durable = new Set;
  const out = new Map;
  const ordered = extensions.toSorted((a, b) => COMMENT_EXTENSIONS.indexOf(a.kind) - COMMENT_EXTENSIONS.indexOf(b.kind));
  for (const { kind, root } of ordered) {
    const kept = elementChildren(root).filter((entry) => {
      if (kind === "people") {
        return true;
      }
      const paragraph = attributeByLocalName(entry, "paraId");
      const durableId = attributeByLocalName(entry, "durableId");
      if (paragraph !== null) {
        const keep = paragraphIds.has(paragraph.toUpperCase());
        if (keep && durableId !== null) {
          durable.add(durableId.toUpperCase());
        }
        return keep;
      }
      return durableId !== null && durable.has(durableId.toUpperCase());
    });
    out.set(kind, kept);
  }
  return out;
};
var withEntriesOnly = (part, kept) => {
  const keep = new Set(kept);
  const splices = [];
  for (const entry of elementChildren(part.root)) {
    if (keep.has(entry)) {
      continue;
    }
    const range = rangeOf(entry);
    if (range === null) {
      return null;
    }
    splices.push({ ...range, newXml: "" });
  }
  return splices.length === 0 ? part.xml : spliceXml(part.xml, splices);
};
var entriesMarkup = (root, entries) => {
  const declared = {};
  for (const [name, value] of Object.entries(root.attributes ?? {})) {
    if (name.startsWith("xmlns") || name.endsWith(":Ignorable")) {
      declared[name] = value;
    }
  }
  return entries.map((entry) => captureVerbatimXml(cloneElement(entry, {
    attributes: { ...declared, ...entry.attributes }
  }))).join("");
};
export {
  COMMENT_EXTENSIONS,
  COMMENT_PARTS,
  commentParagraphIds,
  commentPartPath,
  entriesMarkup,
  highestCommentId,
  keptExtensionEntries,
  placedCommentMarks,
  readCommentExtension,
  readSourceComments,
  withEntriesOnly
};
