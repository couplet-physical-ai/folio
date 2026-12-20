// src/canonical/canonicalRevisionReceipts.ts
import { revisionIdsIn } from "../ai-edits/read.js";
var keepStandingRevisionReceipts = ({
  document,
  applied
}) => {
  const standing = revisionIdsIn(document);
  for (const entry of applied.values()) {
    const { revisionIds } = entry;
    if (revisionIds === undefined)
      continue;
    const kept = revisionIds.filter((id) => standing.has(id));
    if (kept.length === revisionIds.length)
      continue;
    delete entry.revisionId;
    delete entry.revisionIds;
    const first = kept.at(0);
    if (first === undefined)
      continue;
    entry.revisionId = first;
    entry.revisionIds = kept;
  }
};
export {
  keepStandingRevisionReceipts
};
