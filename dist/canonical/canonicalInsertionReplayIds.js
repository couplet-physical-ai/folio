// src/canonical/canonicalInsertionReplayIds.ts
import {
  DOCUMENT_OP_TYPES,
  formatParaId,
  ID_KIND_LIMITS,
  ID_LEASE_KINDS,
  OP_STORIES
} from "@stll/docx-core/ops";
var startParagraphAdmissionCursor = (reason) => {
  let next = reason === undefined ? { type: "ordinary" } : { type: "fallback", reason };
  return {
    nextLease: () => next,
    commit: (paragraphs) => {
      if (next.type === "fallback")
        return;
      const id = paragraphs?.at(0);
      if (paragraphs?.length !== 1 || id === undefined || id < (next.type === "bounded" ? next.start : 1) || id >= ID_KIND_LIMITS.paragraph) {
        next = { type: "fallback", reason: "identity" };
        return;
      }
      const start = id + 1;
      next = start === ID_KIND_LIMITS.paragraph ? { type: "fallback", reason: "exhausted" } : {
        type: "bounded",
        start,
        lease: {
          blocks: [
            {
              kind: ID_LEASE_KINDS.PARAGRAPH,
              start,
              end: ID_KIND_LIMITS.paragraph
            }
          ]
        }
      };
    }
  };
};
var planReplayParagraphIds = (rejection, members) => {
  if (rejection !== undefined)
    return { type: "fallback", reason: rejection };
  const leases = new Map;
  const seen = new Set;
  for (const member of members) {
    const op = member.ops.at(0);
    const admitted = member.ids.at(0);
    if (member.ops.length !== 1 || op?.type !== DOCUMENT_OP_TYPES.INSERT_BLOCKS || op.story !== OP_STORIES.MAIN || op.move === true || op.at.type !== "before" && op.at.type !== "after" || op.blocks.length !== 1 || member.ids.length !== 1 || admitted?.kind !== ID_LEASE_KINDS.PARAGRAPH || admitted.id < 1 || admitted.id >= ID_KIND_LIMITS.paragraph || !Number.isInteger(admitted.id) || seen.has(admitted.id) || op.blocks.at(0)?.paraId !== formatParaId(admitted.id))
      return { type: "fallback", reason: "identity" };
    seen.add(admitted.id);
    leases.set(member.id, {
      blocks: [
        {
          kind: ID_LEASE_KINDS.PARAGRAPH,
          start: admitted.id,
          end: admitted.id + 1
        }
      ]
    });
  }
  return { type: "admitted", leases };
};
export {
  planReplayParagraphIds,
  startParagraphAdmissionCursor
};
