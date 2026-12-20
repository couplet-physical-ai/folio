// src/docx/storyRelationshipRehoming.ts
import { panic } from "better-result";
import { relationshipIdOf } from "@stll/docx-core/model";
import {
  OP_STORIES,
  packageResourcesOpOf
} from "@stll/docx-core/ops";
import {
  isHeaderFooterRelationshipsKey,
  KEPT_MARKUP_KEYS,
  partRelationshipsOf,
  relationshipIdsInMarkup,
  relationshipTargetPath,
  relativeTarget,
  sameRelationship,
  storyPartPath,
  storyRelationshipsKey,
  withRelationshipIds
} from "./copiedPackageParts.js";
import { imageRawXmlFingerprint } from "./imageRawXml.js";
var COMMENTS_PART = "comments";
var partKeyOf = (story) => story === COMMENTS_PART ? COMMENTS_PART : storyRelationshipsKey(story);
var partPathOf = (document, story) => {
  if (story === COMMENTS_PART)
    return `word/${COMMENTS_PART}.xml`;
  const path = storyPartPath(document, story);
  if (path !== undefined)
    return path;
  if (story === OP_STORIES.MAIN || !("rId" in story))
    panic("Every part besides a header or a footer has a fixed path.");
  return `word/${story.kind}.xml`;
};
var sharesRelationships = (one, other) => partKeyOf(one) === partKeyOf(other);
var RELATIONSHIP_RECORDS = new Set([
  "hyperlink",
  "image"
]);
var fingerprintedPicture = (value) => {
  if (Reflect.get(value, "type") !== "drawing" || Reflect.get(value, "rawImageFingerprint") === undefined)
    return;
  const image = Reflect.get(value, "image");
  return typeof image === "object" && image !== null && Reflect.get(image, "type") === "image" ? image : undefined;
};
var renameReferences = (value, renaming, linkSource = false) => {
  if (typeof value !== "object" || value === null)
    return;
  if (Array.isArray(value)) {
    for (const item of value)
      renameReferences(item, renaming);
    return;
  }
  const picture = fingerprintedPicture(value);
  const current = picture !== undefined && Reflect.get(value, "rawImageFingerprint") === imageRawXmlFingerprint(picture);
  const named = linkSource || RELATIONSHIP_RECORDS.has(Reflect.get(value, "type"));
  for (const [key, item] of Object.entries(value)) {
    if (key === "sectionProperties")
      continue;
    if (typeof item === "string") {
      if (KEPT_MARKUP_KEYS.has(key) && item.startsWith("<"))
        Reflect.set(value, key, renaming.markup(item));
      else if (named && (key === "rId" || key === "hlinkRId")) {
        const next = renaming.id(item);
        if (next !== undefined)
          Reflect.set(value, key, next);
      }
      continue;
    }
    renameReferences(item, renaming, key === "hlinkClickSource");
  }
  if (picture !== undefined && current)
    Reflect.set(value, "rawImageFingerprint", imageRawXmlFingerprint(picture));
};
var referencedIds = (value) => {
  const ids = new Set;
  renameReferences(structuredClone(value), {
    id: (id) => {
      ids.add(id);
      return;
    },
    markup: (xml) => {
      for (const id of relationshipIdsInMarkup(xml) ?? [])
        ids.add(id);
      return xml;
    }
  });
  return ids;
};
var createRelationshipRehomer = (document) => {
  const pkg = document.package;
  let main;
  let mainChanged = false;
  const parts = new Map;
  const changedParts = new Set;
  const mainTable = () => {
    main ??= new Map(pkg.relationships);
    return main;
  };
  const destinationTable = (key) => {
    if (key === undefined)
      return mainTable();
    const held = parts.get(key);
    if (held !== undefined)
      return held;
    const own = pkg.annotationRelationships?.get(key);
    const table = new Map(own);
    if (own === undefined && !isHeaderFooterRelationshipsKey(key))
      for (const [id, relationship] of pkg.relationships ?? [])
        table.set(id, relationship);
    parts.set(key, table);
    return table;
  };
  let ordinal = 1;
  const held = (id) => mainTable().has(id) || pkg.headers?.has(id) === true || pkg.footers?.has(id) === true || [...parts.values()].some((table) => table.has(id)) || [...pkg.annotationRelationships?.values() ?? []].some((table) => table.has(id));
  const freshId = () => {
    while (held(`rId${ordinal}`))
      ordinal += 1;
    const id = `rId${ordinal}`;
    ordinal += 1;
    return id;
  };
  return {
    rehome: (content, { from, to }) => {
      const fromKey = partKeyOf(from);
      const toKey = partKeyOf(to);
      if (fromKey === toKey)
        return content;
      const ids = referencedIds(content);
      if (ids.size === 0)
        return content;
      const fromPath = partPathOf(document, from);
      const toPath = partPathOf(document, to);
      const source = fromKey === undefined ? pkg.relationships : partRelationshipsOf(document, fromKey);
      const into = destinationTable(toKey);
      const renamed = new Map;
      for (const id of ids) {
        const relationship = source?.get(id);
        if (relationship === undefined)
          continue;
        const own = { relationship, part: fromPath };
        if (sameRelationship(own, { relationship: into.get(id), part: toPath }))
          continue;
        const reused = [...into.values()].find((candidate) => sameRelationship(own, { relationship: candidate, part: toPath }));
        if (reused !== undefined) {
          renamed.set(id, reused.id);
          continue;
        }
        const next = freshId();
        into.set(next, {
          id: next,
          type: relationship.type,
          target: relationship.targetMode === "External" ? relationship.target : relativeTarget(toPath, relationshipTargetPath(fromPath, relationship.target)),
          ...relationship.targetMode === undefined ? {} : { targetMode: relationship.targetMode }
        });
        if (toKey === undefined)
          mainChanged = true;
        else
          changedParts.add(toKey);
        renamed.set(id, next);
      }
      if (renamed.size === 0)
        return content;
      const placed = structuredClone(content);
      renameReferences(placed, {
        id: (id) => {
          const next = renamed.get(id);
          return next === undefined ? undefined : relationshipIdOf(next);
        },
        markup: (xml) => withRelationshipIds(xml, renamed) ?? xml
      });
      return placed;
    },
    resourcesOp: () => {
      if (!mainChanged && changedParts.size === 0)
        return;
      const tables = new Map(pkg.annotationRelationships);
      for (const key of changedParts)
        tables.set(key, parts.get(key) ?? panic("A changed part has no relationships."));
      const after = {
        ...document,
        package: {
          ...pkg,
          ...mainChanged ? { relationships: mainTable() } : {},
          ...changedParts.size > 0 ? { annotationRelationships: tables } : {}
        }
      };
      return packageResourcesOpOf({ before: document, after });
    }
  };
};
export {
  COMMENTS_PART,
  createRelationshipRehomer,
  sharesRelationships
};
