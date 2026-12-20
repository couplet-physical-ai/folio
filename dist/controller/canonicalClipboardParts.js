// src/controller/canonicalClipboardParts.ts
import { panic, Result } from "better-result";
import { escapeXmlAttribute } from "@stll/docx-core";
import { OP_STORIES } from "@stll/docx-core/ops";
import {
  decodePartText,
  readDocxPackageDirectory,
  readDocxZip
} from "@stll/docx-core/zip";
import {
  decodedTarget,
  keptMarkupIn,
  MAIN_DOCUMENT_PART,
  partRelationshipsOf,
  relationshipIdsInMarkup,
  RELATIONSHIPS_CONTENT_TYPE,
  relationshipsPartOf,
  relationshipTargetPath,
  relativeTarget,
  storyPartPath,
  storyRelationshipsKey
} from "../docx/copiedPackageParts.js";
import { parseRelationships, resolveRelativePath } from "../docx/relsParser.js";
import {
  getAttribute,
  getChildElements,
  getLocalName,
  parseXmlDocument
} from "../docx/xmlParser.js";
import { encodeUtf8 } from "../utils/textEncoding.js";
var sliceKeptMarkup = (slice) => {
  const markup = [];
  slice.content.descendants((node) => {
    for (const value of Object.values(node.attrs))
      if (typeof value === "string" && value.startsWith("<"))
        markup.push(value);
    return true;
  });
  return markup;
};
var sliceAnnotationMarkup = (slice, document) => {
  const notes = new Set;
  const comments = new Set;
  const commentIdOf = (attrs) => {
    const id = attrs["commentId"];
    if (typeof id === "number")
      comments.add(id);
  };
  slice.content.descendants((node) => {
    commentIdOf(node.attrs);
    for (const mark of node.marks) {
      commentIdOf(mark.attrs);
      const id = mark.attrs["id"];
      if (mark.type.name === "footnoteRef" && (typeof id === "string" || typeof id === "number"))
        notes.add(`${mark.attrs["noteType"] === "endnote" ? "endnotes" : "footnotes"}:${String(id)}`);
    }
    return true;
  });
  const markup = new Map;
  const add = (part, value) => {
    const kept = keptMarkupIn(value);
    if (kept.length > 0)
      markup.set(part, [...markup.get(part) ?? [], ...kept]);
  };
  for (const note of document.package.footnotes ?? [])
    if (notes.has(`footnotes:${String(note.id)}`))
      add("footnotes", note);
  for (const note of document.package.endnotes ?? [])
    if (notes.has(`endnotes:${String(note.id)}`))
      add("endnotes", note);
  for (const comment of document.package.document.comments ?? [])
    if (comments.has(comment.id))
      add("comments", comment);
  return markup;
};
var storyRelationshipsOf = (document, story) => {
  const key = storyRelationshipsKey(story);
  return {
    relationships: key === undefined ? document.package.relationships : partRelationshipsOf(document, key),
    partPath: storyPartPath(document, story)
  };
};
var contentTypesOf = (xml) => {
  const overrides = new Map;
  const defaults = new Map;
  for (const element of getChildElements(parseXmlDocument(xml))) {
    const type = getAttribute(element, null, "ContentType");
    if (type === null)
      continue;
    const name = getLocalName(element.name ?? "");
    const partName = getAttribute(element, null, "PartName");
    const extension = getAttribute(element, null, "Extension");
    if (name === "Override" && partName !== null)
      overrides.set(decodedTarget(partName).replace(/^\//u, "").toLowerCase(), type);
    if (name === "Default" && extension !== null)
      defaults.set(extension.toLowerCase(), type);
  }
  return (path) => overrides.get(path.toLowerCase()) ?? defaults.get(path.slice(path.lastIndexOf(".") + 1).toLowerCase());
};
var readClipboardPackageParts = async ({
  document,
  markup,
  annotationMarkup = new Map,
  story = OP_STORIES.MAIN
}) => {
  const copied = new Map([...document.package.copiedParts?.values() ?? []].map((part) => [
    part.path.toLowerCase(),
    part
  ]));
  const buffer = document.originalBuffer;
  if (buffer === undefined && copied.size === 0)
    return;
  const rootsOf = (kept, { relationships, partPath }) => {
    if (partPath === undefined)
      return [];
    const ids = new Set(kept.flatMap((xml) => relationshipIdsInMarkup(xml) ?? []));
    return [...ids].flatMap((id) => {
      const relationship = relationships?.get(id);
      return relationship === undefined || relationship.targetMode === "External" ? [] : [relationshipTargetPath(partPath, relationship.target)];
    });
  };
  const roots = [
    ...rootsOf(markup, storyRelationshipsOf(document, story)),
    ...[...annotationMarkup].flatMap(([part, kept]) => rootsOf(kept, {
      relationships: partRelationshipsOf(document, part),
      partPath: `word/${part}.xml`
    }))
  ];
  if (roots.length === 0)
    return { source: document, parts: new Map };
  const zip = buffer === undefined ? undefined : await readDocxZip(buffer);
  const entries = new Map((zip?.entries() ?? []).map((entry) => [entry.path.toLowerCase(), entry]));
  const registry = entries.get("[content_types].xml");
  const contentTypeOf = contentTypesOf(registry === undefined ? "" : await registry.text());
  const bytesOf = async (entry) => (await Result.tryPromise({
    try: () => entry.bytes(),
    catch: () => {
      return;
    }
  })).unwrapOr(undefined);
  const partAt = async (path) => {
    const held = copied.get(path.toLowerCase());
    if (held !== undefined)
      return { data: new Uint8Array(held.data), contentType: held.contentType };
    const entry = entries.get(path.toLowerCase());
    const contentType = contentTypeOf(path);
    if (entry === undefined || contentType === undefined)
      return;
    const data = await bytesOf(entry);
    return data === undefined ? undefined : { data, contentType };
  };
  const parts = new Map;
  const pending = [...roots];
  for (let path = pending.pop();path !== undefined; path = pending.pop()) {
    if (parts.has(path))
      continue;
    const part = await partAt(path);
    if (part === undefined)
      continue;
    const relsPath = relationshipsPartOf(path);
    const heldRels = copied.get(relsPath.toLowerCase());
    const relsEntry = entries.get(relsPath.toLowerCase());
    let data;
    if (heldRels !== undefined)
      data = new Uint8Array(heldRels.data);
    else if (relsEntry !== undefined)
      data = await bytesOf(relsEntry);
    else {
      parts.set(path, part);
      continue;
    }
    if (data === undefined)
      continue;
    parts.set(path, part);
    parts.set(relsPath, { data, contentType: RELATIONSHIPS_CONTENT_TYPE });
    for (const relationship of parseRelationships(decodePartText(data)).values())
      if (relationship.targetMode !== "External")
        pending.push(resolveRelativePath(relsPath, decodedTarget(relationship.target)));
  }
  return { source: document, parts };
};
var COPY_FOLDER = "word/";
var createPartCopier = ({
  parts,
  sourceRelationships,
  sourcePart = MAIN_DOCUMENT_PART,
  destination,
  relationships,
  destinationPart = MAIN_DOCUMENT_PART,
  copiedParts,
  stagedMedia = new Map,
  freshRelationshipId,
  copiedPaths = new Map
}) => {
  const copiedIds = new Map;
  let taken;
  const takenNames = () => {
    if (taken !== undefined)
      return Result.ok(taken);
    const names = new Set;
    if (destination.originalBuffer !== undefined) {
      const read = readDocxPackageDirectory(destination.originalBuffer);
      if (read.isErr())
        return Result.err({ type: "unreadable" });
      for (const path of read.value.zip.paths())
        names.add(path.toLowerCase());
    }
    for (const path of destination.package.media?.keys() ?? [])
      names.add(path.toLowerCase());
    for (const path of copiedParts.keys())
      names.add(path.toLowerCase());
    for (const { target, targetMode } of relationships.values())
      if (targetMode !== "External")
        names.add(relationshipTargetPath(destinationPart, target).toLowerCase());
    taken = names;
    return Result.ok(names);
  };
  const freshName = (path, names) => {
    const placed = path.startsWith(COPY_FOLDER) ? path : `${COPY_FOLDER}${path}`;
    const slash = placed.lastIndexOf("/");
    const folder = placed.slice(0, slash + 1);
    const name = placed.slice(slash + 1);
    const dot = name.lastIndexOf(".");
    const extension = dot > 0 ? name.slice(dot) : "";
    const stem = (dot > 0 ? name.slice(0, dot) : name).replace(/\d+$/u, "");
    for (let ordinal = 1;; ordinal += 1) {
      const candidate = `${folder}${stem}${ordinal}${extension}`;
      if (!names.has(candidate.toLowerCase()) && !names.has(relationshipsPartOf(candidate).toLowerCase()))
        return candidate;
    }
  };
  const partRelationships = (path) => {
    const relsPath = relationshipsPartOf(path);
    const rels = parts.parts.get(relsPath);
    return rels === undefined ? undefined : {
      relsPath,
      relationships: [
        ...parseRelationships(decodePartText(rels.data)).values()
      ]
    };
  };
  const reachable = (path, seen) => {
    if (seen.has(path) || copiedPaths.has(path))
      return true;
    seen.add(path);
    if (!parts.parts.has(path))
      return false;
    const named = partRelationships(path);
    return named === undefined || named.relationships.every((relationship) => relationship.targetMode === "External" || reachable(resolveRelativePath(named.relsPath, decodedTarget(relationship.target)), seen));
  };
  const copyPart = (path, names) => {
    const copied = copiedPaths.get(path);
    if (copied !== undefined)
      return copied;
    const part = parts.parts.get(path) ?? panic("A reachable copied part was not read.");
    const target = freshName(path, names);
    names.add(target.toLowerCase());
    copiedPaths.set(path, target);
    const named = partRelationships(path);
    if (named !== undefined) {
      const entries = [];
      for (const relationship of named.relationships) {
        const relationshipTarget = relationship.targetMode === "External" ? relationship.target : relativeTarget(target, copyPart(resolveRelativePath(named.relsPath, decodedTarget(relationship.target)), names));
        entries.push(`<Relationship Id="${escapeXmlAttribute(relationship.id)}" Type="${escapeXmlAttribute(relationship.type)}" Target="${escapeXmlAttribute(relationshipTarget)}"${relationship.targetMode === "External" ? ' TargetMode="External"' : ""}/>`);
      }
      const copiedRels = relationshipsPartOf(target);
      names.add(copiedRels.toLowerCase());
      copiedParts.set(copiedRels, {
        path: copiedRels,
        contentType: RELATIONSHIPS_CONTENT_TYPE,
        data: encodeUtf8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${entries.join("")}</Relationships>`).buffer
      });
    }
    copiedParts.set(target, {
      path: target,
      contentType: part.contentType,
      data: new Uint8Array(part.data).buffer
    });
    return target;
  };
  const copyRelationship = (id, names) => {
    const copied = copiedIds.get(id);
    if (copied !== undefined)
      return copied;
    const source = sourceRelationships.get(id) ?? panic("A checked copied relationship is missing.");
    const target = source.targetMode === "External" ? source.target : relativeTarget(destinationPart, copyPart(relationshipTargetPath(sourcePart, source.target), names));
    const next = freshRelationshipId();
    relationships.set(next, {
      id: next,
      type: source.type,
      target,
      ...source.targetMode === undefined ? {} : { targetMode: source.targetMode }
    });
    copiedIds.set(id, next);
    return next;
  };
  return {
    copy: (ids) => {
      const seen = new Set;
      for (const id of ids) {
        const source = sourceRelationships.get(id);
        if (source === undefined)
          return Result.err({ type: "unresolved" });
        if (source.targetMode !== "External" && !copiedIds.has(id) && !reachable(relationshipTargetPath(sourcePart, source.target), seen))
          return Result.err({ type: "unreadable" });
      }
      const names = takenNames();
      if (names.isErr())
        return names;
      for (const path of [...stagedMedia.keys(), ...copiedParts.keys()])
        names.value.add(path.toLowerCase());
      const renamed = new Map;
      for (const id of ids)
        renamed.set(id, copyRelationship(id, names.value));
      return Result.ok(renamed);
    }
  };
};
export {
  createPartCopier,
  readClipboardPackageParts,
  sliceAnnotationMarkup,
  sliceKeptMarkup,
  storyRelationshipsOf
};
