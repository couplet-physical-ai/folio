// src/canonical/canonicalBatchReview.ts
import {
  applyDocumentOps,
  DOCUMENT_OP_TYPES,
  findStoryBody,
  suggestionOwnersInStory
} from "@stll/docx-core/ops";
import { anchoredCommentIdsInBlocks } from "../ai-edits/comment-lifecycle.js";
import {
  getTrackedChangeGroupsForIds,
  getTrackedChangeStatsFromDoc
} from "../ai-edits/read.js";
import { lockedControlSpans } from "../prosemirror/lockedControls.js";
import {
  lockViolationBetween
} from "./canonicalLockGuard.js";
import { canonicalRevisionLocks } from "./canonicalRevisionLocks.js";
import { preservePropertySources } from "./propertySourcePreservation.js";
var revisionIdsOf = (version, story) => {
  const { ids } = getTrackedChangeStatsFromDoc(version.projection);
  if (ids.length === 0)
    return { all: ids, ordinary: ids };
  const suggested = suggestionOwnersInStory(version.document, story);
  return {
    all: ids,
    ordinary: suggested.size === 0 ? ids : ids.filter((id) => !suggested.has(id))
  };
};
var resolveStory = ({
  version: { document, projection },
  story,
  ids,
  decision,
  restores,
  admission
}) => {
  const read = (result) => {
    const content = findStoryBody(result, story)?.content;
    return content === undefined ? undefined : { type: "resolved", content };
  };
  if (ids.length === 0)
    return read(document);
  let revisionIds = ids;
  if (lockedControlSpans(projection).length > 0) {
    const selected = new Set(ids);
    const groups = getTrackedChangeGroupsForIds(projection, ids).map((group) => group.filter((id) => selected.has(id)));
    revisionIds = canonicalRevisionLocks({
      document,
      story,
      groups,
      decision,
      admission
    }).unlocked.flat();
  }
  if (revisionIds.length === 0)
    return read(document);
  const resolved = applyDocumentOps(document, [
    {
      type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
      story,
      revisionIds,
      decision
    }
  ]);
  if (resolved.isErr())
    return { type: "refused", error: resolved.error };
  if (lockViolationBetween({
    before: document,
    after: resolved.value.document,
    admission
  }) !== null)
    return;
  return read(restores === undefined ? resolved.value.document : preservePropertySources({
    target: resolved.value.document,
    source: restores,
    stories: [story],
    indentation: "restore"
  }));
};
var resolveStoryPair = ({
  before,
  after,
  story,
  decision,
  restores,
  admission
}) => {
  let beforeIds = before.ids;
  let afterIds = after.ids;
  while (true) {
    const original = resolveStory({
      version: before.version,
      story,
      ids: beforeIds,
      decision,
      admission,
      ...restores === undefined ? {} : { restores }
    });
    const edited = resolveStory({
      version: after.version,
      story,
      ids: afterIds,
      decision,
      admission,
      ...restores === undefined ? {} : { restores }
    });
    if (original?.type === "resolved" && edited?.type === "resolved")
      return { original: original.content, edited: edited.content };
    if (original?.type !== "refused" || edited === undefined)
      return;
    const id = original.error.blockedParagraphMarkRevisionId;
    if (id === undefined || edited.type === "refused" && edited.error.reason !== original.error.reason || !beforeIds.includes(id) || !afterIds.includes(id) || getTrackedChangeGroupsForIds(before.version.projection, [id]).at(0)?.length !== 1 || getTrackedChangeGroupsForIds(after.version.projection, [id]).at(0)?.length !== 1)
      return;
    beforeIds = beforeIds.filter((revisionId) => revisionId !== id);
    afterIds = afterIds.filter((revisionId) => revisionId !== id);
  }
};
var createCanonicalBatchReview = ({
  before,
  after,
  story,
  admission
}) => {
  let beforeIds;
  let afterIds;
  const revisions = (side) => side === "before" ? beforeIds ??= revisionIdsOf(before, story) : afterIds ??= revisionIdsOf(after, story);
  let accepted;
  const accept = () => {
    if (accepted !== undefined)
      return accepted;
    accepted = resolveStoryPair({
      story,
      decision: "accept",
      admission,
      before: { version: before, ids: revisions("before").ordinary },
      after: { version: after, ids: revisions("after").ordinary }
    }) ?? null;
    return accepted;
  };
  let rejected;
  const reject = () => {
    if (rejected !== undefined)
      return rejected;
    rejected = resolveStoryPair({
      story,
      decision: "reject",
      admission,
      before: { version: before, ids: revisions("before").all },
      after: { version: after, ids: revisions("after").all },
      restores: before.document
    }) ?? null;
    return rejected;
  };
  return {
    story,
    before: before.document,
    after: after.document,
    accept,
    reject,
    acceptedCommentIds(side) {
      const pair = accept();
      return pair === null ? null : anchoredCommentIdsInBlocks(side === "before" ? pair.original : pair.edited);
    }
  };
};
export {
  createCanonicalBatchReview
};
