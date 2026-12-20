// src/prosemirror/emptyFieldResultRuns.ts
import { canonicalJson } from "../utils/canonicalJson.js";
var emptyFieldRunPropertyChanges = (runs) => runs.flatMap((run) => run.propertyChanges ?? []);
var visibleFormatting = (runs) => runs.find((run) => run.formatting !== undefined)?.formatting;
var resolveEmptyFieldResultRuns = ({
  runs,
  mode,
  revisionIds
}) => {
  let changed = false;
  const resolved = runs.map((run) => {
    const matches = run.propertyChanges?.filter((change) => revisionIds === null || revisionIds.has(change.info.id));
    if (!matches?.length)
      return run;
    changed = true;
    const remaining = run.propertyChanges?.filter((change) => revisionIds !== null && !revisionIds.has(change.info.id));
    const formatting = mode === "reject" ? matches.at(0)?.previousFormatting : run.formatting;
    return {
      type: "run",
      content: run.content,
      ...formatting !== undefined ? { formatting } : {},
      ...remaining?.length ? { propertyChanges: remaining } : {},
      ...run.preservedAttributes ? { preservedAttributes: run.preservedAttributes } : {}
    };
  });
  if (!changed)
    return null;
  const before = visibleFormatting(runs);
  const after = visibleFormatting(resolved);
  return {
    runs: resolved,
    visibleFormatting: after,
    visibleFormattingChanged: canonicalJson(before) !== canonicalJson(after)
  };
};
export {
  emptyFieldRunPropertyChanges,
  resolveEmptyFieldResultRuns
};
