// src/prosemirror/paragraphChangeTrackerMeta.ts
import { countDocumentStructure } from "./documentStructureCounts.js";
import { createPluginKeyOwner } from "./pluginKeyOwner.js";
var paragraphChangeTrackerKey = createPluginKeyOwner("paragraphChangeTracker");
var CLEAR_META = "clear";
var IGNORE_META = "ignore";
var STRUCTURAL_META = "structural";
var CHANGED_PARAGRAPH_RANGES_META = "folioChangedParagraphRanges";
var SECTION_ENDPOINT_REMOVAL_META = "folioSectionEndpointRemoval";
var isChangedParagraphRangesMeta = (value) => typeof value === "object" && value !== null && "type" in value && value.type === "changed-paragraph-ranges";
var isRemovedSectionReference = (value) => typeof value === "object" && value !== null && "part" in value && (value.part === "header" || value.part === "footer") && "type" in value && (value.type === "default" || value.type === "first" || value.type === "even") && "relationshipId" in value && typeof value.relationshipId === "string";
var isTrackedSectionEndpointRemoval = (value) => typeof value === "object" && value !== null && "type" in value && value.type === "tracked-section-endpoint-removal" && "sourceParagraphEndpointCount" in value && typeof value.sourceParagraphEndpointCount === "number" && Number.isSafeInteger(value.sourceParagraphEndpointCount) && "expectedParagraphEndpointCount" in value && typeof value.expectedParagraphEndpointCount === "number" && Number.isSafeInteger(value.expectedParagraphEndpointCount) && value.sourceParagraphEndpointCount > value.expectedParagraphEndpointCount && value.expectedParagraphEndpointCount >= 0 && "sourceEndpointFingerprint" in value && typeof value.sourceEndpointFingerprint === "string" && "expectedEndpointFingerprint" in value && typeof value.expectedEndpointFingerprint === "string" && "removedReferences" in value && Array.isArray(value.removedReferences) && value.removedReferences.every(isRemovedSectionReference);
var isTrackedSectionEndpointRemovalMeta = (value) => typeof value === "object" && value !== null && "type" in value && value.type === "tracked-section-endpoint-removal-meta" && "authorization" in value && isTrackedSectionEndpointRemoval(value.authorization);
var referencesOf = (records) => {
  const references = [];
  for (const record of records) {
    for (const { type, rId } of record.headerReferences ?? []) {
      references.push({ part: "header", type, relationshipId: rId });
    }
    for (const { type, rId } of record.footerReferences ?? []) {
      references.push({ part: "footer", type, relationshipId: rId });
    }
  }
  return references;
};
function markTrackedSectionEndpointRemoval(tr, {
  sourceDoc,
  removedEndpointCount,
  removedReferences
}) {
  const sourceStructure = countDocumentStructure(sourceDoc);
  const sourceParagraphEndpointCount = sourceStructure.sectionEndpoints;
  const expectedStructure = countDocumentStructure(tr.doc);
  const expectedParagraphEndpointCount = expectedStructure.sectionEndpoints;
  if (sourceParagraphEndpointCount - expectedParagraphEndpointCount !== removedEndpointCount) {
    return tr;
  }
  return tr.setMeta(SECTION_ENDPOINT_REMOVAL_META, {
    type: "tracked-section-endpoint-removal-meta",
    authorization: {
      type: "tracked-section-endpoint-removal",
      sourceParagraphEndpointCount,
      expectedParagraphEndpointCount,
      sourceEndpointFingerprint: sourceStructure.sectionEndpointFingerprint,
      expectedEndpointFingerprint: expectedStructure.sectionEndpointFingerprint,
      removedReferences
    }
  });
}
function markSectionBreakRemoval(tr, sourceDoc, restated = new Map) {
  const before = countDocumentStructure(sourceDoc).sectionRecords;
  const after = countDocumentStructure(tr.doc).sectionRecords;
  const key = ({ part, type, relationshipId }) => `${part}:${type}:${relationshipId}`;
  const replaced = new Set;
  const carried = new Map;
  for (const record of after) {
    if (before.has(record))
      continue;
    const previous = restated.get(record);
    if (previous === undefined || !before.has(previous))
      return tr;
    replaced.add(previous);
    const own = new Set(referencesOf([previous]).map(key));
    for (const reference of referencesOf([record]))
      if (!own.has(key(reference)))
        carried.set(key(reference), (carried.get(key(reference)) ?? 0) + 1);
  }
  const removed = [...before].filter((record) => !after.has(record) && !replaced.has(record));
  if (removed.length === 0)
    return tr;
  return markTrackedSectionEndpointRemoval(tr, {
    sourceDoc,
    removedEndpointCount: removed.length,
    removedReferences: referencesOf(removed).filter((reference) => {
      const moved = carried.get(key(reference)) ?? 0;
      if (moved === 0)
        return true;
      carried.set(key(reference), moved - 1);
      return false;
    })
  });
}
function clearTrackedChanges(state) {
  return state.tr.setMeta(paragraphChangeTrackerKey, CLEAR_META);
}
function ignoreTrackedChanges(tr) {
  return tr.setMeta(paragraphChangeTrackerKey, IGNORE_META);
}
function markStructuralChange(tr) {
  return tr.setMeta(paragraphChangeTrackerKey, STRUCTURAL_META);
}
function markChangedParagraphRanges(tr, batch) {
  const previous = tr.getMeta(CHANGED_PARAGRAPH_RANGES_META);
  const batches = isChangedParagraphRangesMeta(previous) ? [...previous.batches, batch] : [batch];
  return tr.setMeta(CHANGED_PARAGRAPH_RANGES_META, {
    type: "changed-paragraph-ranges",
    batches
  });
}
export {
  CHANGED_PARAGRAPH_RANGES_META,
  CLEAR_META,
  IGNORE_META,
  SECTION_ENDPOINT_REMOVAL_META,
  STRUCTURAL_META,
  clearTrackedChanges,
  ignoreTrackedChanges,
  isChangedParagraphRangesMeta,
  isTrackedSectionEndpointRemoval,
  isTrackedSectionEndpointRemovalMeta,
  markChangedParagraphRanges,
  markSectionBreakRemoval,
  markStructuralChange,
  markTrackedSectionEndpointRemoval,
  paragraphChangeTrackerKey,
  referencesOf
};
