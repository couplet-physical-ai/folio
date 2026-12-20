// src/docx/unreferencedHeaderFooters.ts
import { setDocumentBodyComments } from "@stll/docx-core/model";
import { withoutLostCommentThreads } from "../ai-edits/comment-lifecycle.js";
import { visitCommentMarkers } from "./commentAnchorIndex.js";
var HEADER_FOOTER_PARTS = {
  HEADER: "header",
  FOOTER: "footer"
};
var partKey = (part, relationshipId) => `${part}:${relationshipId}`;
var sectionRecords = (body) => {
  const records = [];
  const visit = (blocks) => {
    for (const block of blocks) {
      if (block.type === "paragraph") {
        if (block.sectionProperties !== undefined)
          records.push(block.sectionProperties);
      } else if (block.type === "table") {
        for (const row of block.rows)
          for (const cell of row.cells)
            visit(cell.content);
      } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
        visit(block.content);
      }
    }
  };
  visit(body.content);
  if (body.finalSectionProperties !== undefined)
    records.push(body.finalSectionProperties);
  for (const section of body.sections ?? [])
    records.push(section.properties);
  return records;
};
var referencedParts = (document) => {
  const referenced = new Set;
  const add = (selection) => {
    for (const { rId } of selection?.headerReferences ?? [])
      referenced.add(partKey(HEADER_FOOTER_PARTS.HEADER, rId));
    for (const { rId } of selection?.footerReferences ?? [])
      referenced.add(partKey(HEADER_FOOTER_PARTS.FOOTER, rId));
  };
  for (const record of sectionRecords(document.package.document)) {
    add(record);
    for (const change of record.propertyChanges ?? []) {
      add(change.previousReferences);
      add(change.previousProperties);
      add(change.currentProperties);
    }
  }
  return referenced;
};
var partsOf = (document) => {
  const entries = [];
  for (const [relationshipId, story] of document.package.headers ?? [])
    entries.push({ part: HEADER_FOOTER_PARTS.HEADER, relationshipId, story });
  for (const [relationshipId, story] of document.package.footers ?? [])
    entries.push({ part: HEADER_FOOTER_PARTS.FOOTER, relationshipId, story });
  return entries;
};
var referencedHeaderFooters = (source) => referencedParts(source);
var retiredHeaderFooters = (document, referencedAtOpen) => {
  const retired = new Set;
  if (referencedAtOpen.size === 0)
    return retired;
  const referenced = referencedParts(document);
  for (const { part, relationshipId } of partsOf(document)) {
    const key = partKey(part, relationshipId);
    if (referencedAtOpen.has(key) && !referenced.has(key))
      retired.add(key);
  }
  return retired;
};
var anchoredComments = (stories) => {
  const ids = new Set;
  for (const blocks of stories)
    visitCommentMarkers(blocks, ({ item }) => ids.add(item.id));
  return ids;
};
var withoutUnreferencedHeaderFooters = (document, referencedAtOpen) => {
  const retired = retiredHeaderFooters(document, referencedAtOpen);
  if (retired.size === 0)
    return document;
  const keeps = (part, relationshipId) => !retired.has(partKey(part, relationshipId));
  const parts = partsOf(document);
  const removed = parts.filter(({ part, relationshipId }) => !keeps(part, relationshipId));
  if (removed.length === 0)
    return document;
  const kept = (part, map) => new Map([...map].filter(([relationshipId]) => keeps(part, relationshipId)));
  const { headers, footers, footnotes, endnotes } = document.package;
  const keptHeaders = headers === undefined ? undefined : kept(HEADER_FOOTER_PARTS.HEADER, headers);
  const keptFooters = footers === undefined ? undefined : kept(HEADER_FOOTER_PARTS.FOOTER, footers);
  const comments = document.package.document.comments;
  const keptComments = comments ? withoutLostCommentThreads(comments, {
    anchoredBefore: anchoredComments(removed.map(({ story }) => story.content)),
    anchoredNow: anchoredComments([
      document.package.document.content,
      ...[
        ...keptHeaders?.values() ?? [],
        ...keptFooters?.values() ?? []
      ].map((part) => part.content),
      ...[...footnotes ?? [], ...endnotes ?? []].map((note) => note.content)
    ])
  }) : undefined;
  const documentBody = { ...document.package.document };
  const commentsChanged = keptComments !== undefined && keptComments.length !== comments?.length;
  if (commentsChanged)
    setDocumentBodyComments(documentBody, keptComments);
  return {
    ...document,
    package: {
      ...document.package,
      ...keptHeaders !== undefined && { headers: keptHeaders },
      ...keptFooters !== undefined && { footers: keptFooters },
      ...commentsChanged && { document: documentBody }
    }
  };
};
export {
  referencedHeaderFooters,
  retiredHeaderFooters,
  withoutUnreferencedHeaderFooters
};
