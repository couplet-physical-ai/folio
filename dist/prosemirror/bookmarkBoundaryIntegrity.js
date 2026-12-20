// src/prosemirror/bookmarkBoundaryIntegrity.ts
var findInvalidBookmarkBoundaryIds = (occurrences, reservedIds = new Set) => {
  const summaries = new Map;
  for (const occurrence of occurrences) {
    const summary = summaries.get(occurrence.id) ?? {
      startPositions: [],
      endPositions: []
    };
    if (occurrence.type === "start") {
      summary.startPositions.push(occurrence.position);
    } else {
      summary.endPositions.push(occurrence.position);
    }
    summaries.set(occurrence.id, summary);
  }
  const invalidIds = new Set;
  for (const [id, summary] of summaries) {
    const start = summary.startPositions.at(0);
    const end = summary.endPositions.at(0);
    if (reservedIds.has(id) || summary.startPositions.length !== 1 || summary.endPositions.length !== 1 || start === undefined || end === undefined || start >= end) {
      invalidIds.add(id);
    }
  }
  return invalidIds;
};
export {
  findInvalidBookmarkBoundaryIds
};
