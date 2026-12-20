// src/internal/sectionReferenceResolution.ts
import { panic } from "better-result";
import { expectParagraphAttrs } from "../prosemirror/attrs/index.js";
var relationshipKey = ({
  part,
  relationshipId
}) => `${part}:${relationshipId}`;
var referenceKey = (reference) => `${relationshipKey(reference)}:${reference.type}`;
var captureSectionReferenceInventory = (document, finalProperties) => {
  const references = [];
  const revisionRelationships = new Set;
  const collect = (properties) => {
    if (!properties)
      return;
    const start = references.length;
    const append = (selection) => {
      for (const { type, rId } of selection.headerReferences ?? [])
        references.push({ part: "header", type, relationshipId: rId });
      for (const { type, rId } of selection.footerReferences ?? [])
        references.push({ part: "footer", type, relationshipId: rId });
    };
    append(properties);
    const history = properties.propertyChanges?.filter(({ previousReferences }) => previousReferences !== undefined) ?? [];
    for (const change of history)
      if (change.previousReferences)
        append(change.previousReferences);
    if (history.length > 0) {
      for (const reference of references.slice(start))
        revisionRelationships.add(relationshipKey(reference));
    }
  };
  document.descendants((node) => {
    if (node.type.name === "paragraph")
      collect(expectParagraphAttrs(node)._sectionProperties);
  });
  collect(finalProperties);
  return { references, revisionRelationships };
};
var resolvedSectionReferenceLosses = ({
  before,
  after
}) => {
  const remaining = new Map;
  for (const reference of after.references) {
    const key = referenceKey(reference);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const removed = [];
  for (const reference of before.references) {
    if (!before.revisionRelationships.has(relationshipKey(reference)))
      continue;
    const key = referenceKey(reference);
    const count = remaining.get(key) ?? 0;
    if (count > 0)
      remaining.set(key, count - 1);
    else
      removed.push(reference);
  }
  return removed;
};
var activeResolutions = new WeakMap;
var withSectionReferenceResolution = async ({
  document,
  removedReferences,
  repack
}) => {
  if (activeResolutions.has(document))
    panic("A section reference repack is already active");
  activeResolutions.set(document, removedReferences.map((reference) => ({ ...reference })));
  try {
    const result = await repack();
    if (activeResolutions.has(document))
      panic("The section reference repack did not consume its resolution");
    return result;
  } finally {
    activeResolutions.delete(document);
  }
};
var consumeSectionReferenceResolution = (document) => {
  const references = activeResolutions.get(document) ?? [];
  activeResolutions.delete(document);
  return references;
};
export {
  captureSectionReferenceInventory,
  consumeSectionReferenceResolution,
  resolvedSectionReferenceLosses,
  withSectionReferenceResolution
};
