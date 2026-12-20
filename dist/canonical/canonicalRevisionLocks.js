// src/canonical/canonicalRevisionLocks.ts
import {
  applyDocumentOps,
  DOCUMENT_OP_TYPES
} from "@stll/docx-core/ops";
import {
  hasLockedControls,
  lockViolationBetween
} from "./canonicalLockGuard.js";
var canonicalRevisionLocks = ({
  document,
  story,
  groups,
  decision,
  admission
}) => {
  const held = [];
  if (groups.length === 0 || !hasLockedControls(document))
    return { held, unlocked: groups.slice() };
  const unlocked = [];
  for (const ids of groups) {
    const alone = applyDocumentOps(document, [
      {
        type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
        story,
        revisionIds: ids,
        decision
      }
    ]);
    const violation = alone.isErr() ? null : lockViolationBetween({
      before: document,
      after: alone.value.document,
      admission
    });
    if (violation === null)
      unlocked.push(ids);
    else
      held.push({ ids, violation });
  }
  return { held, unlocked };
};
export {
  canonicalRevisionLocks
};
