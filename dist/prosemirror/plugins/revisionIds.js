// src/prosemirror/plugins/revisionIds.ts
import { TaggedError } from "better-result";
import { MAX_REVISION_ID } from "@stll/docx-core/model";
var counter = 1;
var occupiedIds = new Set;
var RevisionIdAllocationErrorBase = TaggedError("RevisionIdAllocationError");

class RevisionIdAllocationError extends RevisionIdAllocationErrorBase {
}
var largestFreeIntervalStart = (reservedIds) => {
  let first = 1;
  let bestFirst = 1;
  let bestSize = 0;
  const boundaries = [...reservedIds].filter((id) => id > 0).toSorted((a, b) => a - b);
  boundaries.push(MAX_REVISION_ID + 1);
  for (const boundary of boundaries) {
    const size = boundary - first;
    if (size > bestSize) {
      bestFirst = first;
      bestSize = size;
    }
    first = boundary + 1;
  }
  if (bestSize === 0) {
    throw new RevisionIdAllocationError({
      message: "Revision id space exhausted",
      first: 1,
      next: 1
    });
  }
  return bestFirst;
};
var revisionIdSeedAbove = (existingIds) => {
  const reservedIds = new Set;
  let maxId = 0;
  for (const id of existingIds) {
    if (!Number.isInteger(id) || id < 0 || id > MAX_REVISION_ID)
      continue;
    reservedIds.add(id);
    maxId = Math.max(maxId, id);
  }
  return maxId < MAX_REVISION_ID ? maxId + 1 : largestFreeIntervalStart(reservedIds);
};
var nextRevisionId = () => {
  if (counter > MAX_REVISION_ID)
    counter = largestFreeIntervalStart(occupiedIds);
  while (occupiedIds.has(counter)) {
    counter += 1;
    if (counter > MAX_REVISION_ID)
      counter = largestFreeIntervalStart(occupiedIds);
    if (occupiedIds.size >= MAX_REVISION_ID) {
      throw new RevisionIdAllocationError({
        message: "Revision id space exhausted",
        first: counter,
        next: counter
      });
    }
  }
  return counter;
};
var nextRevisionIdRange = () => {
  counter = largestFreeIntervalStart(occupiedIds);
  return counter;
};
var validateRevisionIdRange = (first, next) => {
  if (!Number.isInteger(first) || !Number.isInteger(next) || first < 0 || next < first || next > MAX_REVISION_ID + 1) {
    throw new RevisionIdAllocationError({
      message: "Revision id range exceeds the OOXML limit",
      first,
      next
    });
  }
};
var reserveRevisionIds = (first, next) => {
  validateRevisionIdRange(first, next);
  for (let id = first;id < next; id += 1)
    occupiedIds.add(id);
  if (next > counter)
    counter = next;
};
var claimRevisionIds = (first, next) => {
  validateRevisionIdRange(first, next);
  for (let id = first;id < next && id <= MAX_REVISION_ID; id += 1) {
    if (occupiedIds.has(id)) {
      throw new RevisionIdAllocationError({
        message: "Revision id range overlaps an occupied id",
        first,
        next
      });
    }
  }
  reserveRevisionIds(first, next);
};
function mintRevisionId() {
  const id = nextRevisionId();
  claimRevisionIds(id, id + 1);
  return id;
}
function seedRevisionIdsAbove(maxId) {
  if (!Number.isInteger(maxId) || maxId < 0 || maxId > MAX_REVISION_ID)
    return;
  occupiedIds.add(maxId);
  if (maxId >= counter)
    counter = maxId + 1;
}
var DIRECT_REVISION_ATTR_KEYS = ["trIns", "trDel"];
var visitAnnotationIds = (doc, visit) => {
  let max = 0;
  const consider = (id) => {
    if (typeof id === "number" && Number.isInteger(id) && id >= 0 && id <= MAX_REVISION_ID) {
      visit(id);
      max = Math.max(max, id);
    }
  };
  const considerMetadata = (value) => {
    if (typeof value !== "object" || value === null)
      return;
    for (const [key, child] of Object.entries(value)) {
      if (key === "id" || key === "revisionId" || key === "commentId")
        consider(child);
      else
        considerMetadata(child);
    }
  };
  doc.descendants((node) => {
    for (const mark of node.marks) {
      consider(mark.attrs["revisionId"]);
      consider(mark.attrs["commentId"]);
      considerMetadata(mark.attrs["_docxRevisionAncestors"]);
      considerMetadata(mark.attrs["changes"]);
    }
    if (node.type.name === "bookmarkBoundary") {
      consider(node.attrs["id"]);
    }
    const attrs = node.attrs;
    considerMetadata(attrs["_propertyChanges"]);
    considerMetadata(attrs["pPrMark"]);
    for (const key of DIRECT_REVISION_ATTR_KEYS)
      considerMetadata(attrs[key]);
    considerMetadata(attrs["cellMarker"]);
  });
  return max;
};
var maxAnnotationIdInDoc = (doc) => visitAnnotationIds(doc, () => {});
var forEachAnnotationIdInDoc = (doc, visit) => {
  visitAnnotationIds(doc, visit);
};
function seedRevisionIdsFromDoc(doc) {
  visitAnnotationIds(doc, seedRevisionIdsAbove);
}
export {
  RevisionIdAllocationError,
  claimRevisionIds,
  forEachAnnotationIdInDoc,
  maxAnnotationIdInDoc,
  mintRevisionId,
  nextRevisionId,
  nextRevisionIdRange,
  reserveRevisionIds,
  revisionIdSeedAbove,
  seedRevisionIdsAbove,
  seedRevisionIdsFromDoc
};
