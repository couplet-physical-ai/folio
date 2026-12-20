// src/docx/commentReferenceRuns.ts
import { Result } from "better-result";
import { readDocxZip } from "@stll/docx-core/zip";
import { readPackageForSave } from "./mainDocumentPart.js";
import { commentReferenceRun } from "./serializer/paragraphSerializer.js";
import {
  getAttributeByNamespaceUri,
  getLocalName,
  getTextContent,
  parseXmlDocument,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var WRITTEN_RUN = new RegExp(commentReferenceRun(0).replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&").replace('"0"', '"(-?\\d+)"'), "gu");
var WORD_ATTRIBUTES = String.raw`(?: w:[A-Za-z]+="[^"<>&]*")*`;
var PLAIN_RUN = new RegExp(String.raw`<w:r${WORD_ATTRIBUTES}>(?:<w:rPr>(?:<w:[A-Za-z]+${WORD_ATTRIBUTES}\/>)*<\/w:rPr>)?<w:commentReference w:id="(\d+)"\/><\/w:r>`, "gu");
var REFERENCE = /<(?:[^\s<>/:]+:)?commentReference\s[^<>]*?\bid\s*=\s*["'](\d+)["']/gu;
var WORD_BINDING = /\sxmlns:w\s*=\s*["']([^"']*)["']/gu;
var STORY_PART = /^word\/(?:[^/]+\/)*(?:document|header|footer|footnotes|endnotes)[^/]*\.xml$/iu;
var COMMENTS_PART = "word/comments.xml";
var wordNamespaceOf = (xml) => {
  const bound = new Set(Array.from(xml.matchAll(WORD_BINDING), ([, uri]) => uri));
  return bound.size === 1 ? [...bound][0] : undefined;
};
var partRunsOf = (xml) => {
  const wordNamespace = wordNamespaceOf(xml);
  if (wordNamespace === undefined)
    return;
  const references = new Map;
  for (const [, id = ""] of xml.matchAll(REFERENCE))
    references.set(id, (references.get(id) ?? 0) + 1);
  const runs = new Map;
  for (const [run, id = ""] of xml.matchAll(PLAIN_RUN))
    if (references.get(id) === 1)
      runs.set(id, run);
  return runs.size === 0 ? undefined : { wordNamespace, runs };
};
var wordAttribute = (element, name) => getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACE_URIS, name) ?? "";
var commentsIn = async (zip) => {
  const comments = new Map;
  const xml = await zip.entry(COMMENTS_PART)?.text();
  const root = xml === undefined ? null : parseXmlDocument(xml);
  for (const comment of root?.elements ?? []) {
    if (getLocalName(comment.name ?? "") !== "comment")
      continue;
    const date = wordAttribute(comment, "date");
    comments.set(wordAttribute(comment, "id"), {
      written: JSON.stringify([wordAttribute(comment, "author"), date]),
      dated: date !== "",
      text: getTextContent(comment)
    });
  }
  return comments;
};
var isSameComment = (source, saved) => source !== undefined && source.written === saved?.written && (source.dated || source.text === saved.text);
var sourceRunsByPackage = new WeakMap;
var sourceRunsOf = async (source) => {
  const known = sourceRunsByPackage.get(source);
  if (known !== undefined)
    return known;
  const zip = await readPackageForSave(source);
  const parts = new Map;
  for (const entry of zip.entries()) {
    if (!STORY_PART.test(entry.path))
      continue;
    const xml = await Result.tryPromise({
      try: () => entry.text(),
      catch: (cause) => cause
    });
    if (xml.isErr())
      continue;
    const part = partRunsOf(xml.value);
    if (part !== undefined)
      parts.set(entry.path, part);
  }
  const read = {
    parts,
    comments: parts.size === 0 ? new Map : await commentsIn(zip)
  };
  sourceRunsByPackage.set(source, read);
  return read;
};
var withSourceCommentReferenceRuns = async (saved, source) => {
  const { parts, comments } = await sourceRunsOf(source);
  if (parts.size === 0)
    return saved;
  const zip = await readDocxZip(saved);
  const savedComments = await commentsIn(zip);
  let changed = false;
  for (const [path, { wordNamespace, runs }] of parts) {
    const entry = zip.entry(path);
    if (entry === undefined)
      continue;
    const xml = await entry.text();
    if (wordNamespaceOf(xml) !== wordNamespace)
      continue;
    const rewritten = xml.replaceAll(WRITTEN_RUN, (written, id) => isSameComment(comments.get(id), savedComments.get(id)) ? runs.get(id) ?? written : written);
    if (rewritten === xml)
      continue;
    zip.set(path, rewritten, { modified: entry.modified });
    changed = true;
  }
  return changed ? (await zip.generate({ level: 6 })).buffer : saved;
};
export {
  withSourceCommentReferenceRuns
};
