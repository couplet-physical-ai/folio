// src/controller/canonicalReview.ts
import { OP_STORIES } from "@stll/docx-core/ops";
import {
  getTrackedChangeGroupIdsFromDoc,
  getTrackedChangeGroupsForIds,
  getTrackedChangesFromDoc
} from "../ai-edits/read.js";
import {
  CANONICAL_ADMISSION,
  hasLockedControls
} from "../canonical/canonicalLockGuard.js";
import { canonicalRevisionLocks } from "../canonical/canonicalRevisionLocks.js";
import { findAIEditRevisionRange } from "../prosemirror/revisionRangeQueries.js";
import { readModel } from "../types/documentModel.js";
var revisionIdsAtRange = (state, { from, to }) => {
  const ids = new Set;
  for (const change of getTrackedChangesFromDoc(state.doc)) {
    const groupIds = getTrackedChangeGroupIdsFromDoc(state.doc, change.id);
    const range = findAIEditRevisionRange(state, groupIds);
    if (!range)
      continue;
    const intersects = from === to ? range.from <= from && range.to >= to : range.from < to && range.to > from;
    if (intersects)
      for (const id of groupIds)
        ids.add(id);
  }
  return [...ids];
};
var NO_HELD_REVISIONS = {
  accept: new Set,
  reject: new Set
};
var canonicalReviewHeldRevisionIds = ({
  editor,
  state,
  story,
  target
}) => {
  if (!editor?.getCanonicalStoryProjection(OP_STORIES.MAIN))
    return NO_HELD_REVISIONS;
  const model = editor.getDocument();
  if (!model)
    return NO_HELD_REVISIONS;
  const document = readModel(model);
  if (!hasLockedControls(document))
    return NO_HELD_REVISIONS;
  const ids = target.type === "range" ? revisionIdsAtRange(state, target) : target.ids;
  const groups = getTrackedChangeGroupsForIds(state.doc, ids);
  const heldIds = (decision) => new Set(canonicalRevisionLocks({
    document,
    story,
    groups,
    decision,
    admission: CANONICAL_ADMISSION.edit
  }).held.flatMap((group) => group.ids));
  return { accept: heldIds("accept"), reject: heldIds("reject") };
};
var resolveCanonicalReviewRange = ({
  editor,
  from,
  to,
  resolution
}) => {
  if (!editor?.getCanonicalDocument())
    return null;
  const state = editor.getState();
  if (!state)
    return false;
  const ids = revisionIdsAtRange(state, { from, to });
  return ids.length > 0 && editor.resolveCanonicalRevisions(ids, resolution);
};
export {
  canonicalReviewHeldRevisionIds,
  resolveCanonicalReviewRange
};
