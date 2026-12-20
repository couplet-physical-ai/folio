// src/canonical/canonicalLockGuard.ts
import {
  contentControlLockAllows,
  locksContent,
  locksControl
} from "@stll/docx-core/model";
import {
  applyDocumentOps,
  DOCUMENT_OP_TYPES,
  documentStories,
  findStoryBody,
  REVISION_DECISIONS
} from "@stll/docx-core/ops";
var REVISION_WRAPPERS = new Set([
  "insertion",
  "deletion",
  "moveFrom",
  "moveTo"
]);
var PENDING_REMOVALS = new Set(["deletion", "moveFrom"]);
var standingWithin = (node, standing) => typeof node.type === "string" && REVISION_WRAPPERS.has(node.type) && typeof node.info?.id === "number" ? [...standing, { kind: node.type, id: node.info.id }] : standing;
var standsAsBefore = (before, now) => {
  const same = (left, right) => left.kind === right.kind && left.id === right.id;
  if (!before.every((revision) => now.some((held) => same(held, revision))))
    return false;
  return now.every((revision) => before.some((held) => same(held, revision)) || PENDING_REMOVALS.has(revision.kind));
};
var IGNORED_KEYS = new Set(["paraId", "textId"]);
var IGNORED_ITEMS = new Set([
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference"
]);
var isIgnoredItem = (item) => typeof item === "object" && item !== null && "type" in item && IGNORED_ITEMS.has(String(item.type));
var isRevisionIdentity = (key, value) => key === "preservedAttributes" && Array.isArray(value);
var signatureOf = (content) => JSON.stringify(content, (key, value) => {
  if (IGNORED_KEYS.has(key))
    return;
  if (isRevisionIdentity(key, value))
    return value.filter(({ name }) => typeof name !== "string" || !name.startsWith("rsid"));
  if (Array.isArray(value))
    return value.filter((item) => !isIgnoredItem(item));
  return value;
});
var storyKey = (story) => {
  if (story === "main")
    return "main";
  return "rId" in story ? `${story.kind}:${story.rId}` : `${story.kind}:${String(story.id)}`;
};
var collectControls = (value, into, standing = []) => {
  if (Array.isArray(value)) {
    for (const item of value)
      collectControls(item, into, standing);
    return;
  }
  if (typeof value !== "object" || value === null)
    return;
  const node = value;
  if (node.type === "blockSdt" || node.type === "inlineSdt")
    into.push({
      id: node.properties?.id,
      control: {
        lock: node.properties?.lock,
        signature: signatureOf(node.content),
        standing
      }
    });
  const within = standingWithin(node, standing);
  for (const child of Object.values(value))
    collectControls(child, into, within);
};
var blockControls = new WeakMap;
var controlsInBlock = (block) => {
  let entries = blockControls.get(block);
  if (entries === undefined) {
    const collected = [];
    collectControls(block, collected);
    entries = collected;
    blockControls.set(block, entries);
  }
  return entries;
};
var controlsOf = (document) => {
  const controls = new Map;
  for (const story of documentStories(document)) {
    const body = findStoryBody(document, story);
    if (body === undefined)
      continue;
    let anonymous = 0;
    for (const block of body.content) {
      for (const { id, control } of controlsInBlock(block)) {
        const key = `${storyKey(story)}#${id === undefined ? `anonymous ${String(anonymous++)}` : String(id)}`;
        controls.set(key, control);
      }
    }
  }
  return controls;
};
var controlsOfWholeDocument = (document) => {
  const controls = new Map;
  for (const story of documentStories(document)) {
    const body = findStoryBody(document, story);
    if (body === undefined)
      continue;
    let anonymous = 0;
    const visit = (value, standing = []) => {
      if (Array.isArray(value)) {
        for (const item of value)
          visit(item, standing);
        return;
      }
      if (typeof value !== "object" || value === null)
        return;
      const node = value;
      if (node.type === "blockSdt" || node.type === "inlineSdt") {
        const id = node.properties?.id;
        const key = `${storyKey(story)}#${id === undefined ? `anonymous ${String(anonymous++)}` : String(id)}`;
        controls.set(key, {
          lock: node.properties?.lock,
          signature: signatureOf(node.content),
          standing
        });
      }
      const within = standingWithin(node, standing);
      for (const child of Object.values(value))
        visit(child, within);
    };
    visit(body.content);
  }
  return controls;
};
var lockedControls = new WeakMap;
var lockedIn = (document) => {
  let locked = lockedControls.get(document);
  if (locked === undefined) {
    locked = new Map([...controlsOf(document)].filter(([, { lock }]) => locksContent(lock) || locksControl(lock)));
    lockedControls.set(document, locked);
  }
  return locked;
};
var hasLockedControls = (document) => lockedIn(document).size > 0;
var violationIn = (locked, after) => {
  const now = controlsOf(after);
  for (const [key, { lock, signature, standing }] of locked) {
    if (lock === undefined)
      continue;
    const kept = now.get(key);
    if (kept === undefined) {
      if (!contentControlLockAllows(lock, "removeControl"))
        return { lock, change: "removeControl" };
    } else if ((kept.signature !== signature || !standsAsBefore(standing, kept.standing)) && !contentControlLockAllows(lock, "editContent"))
      return { lock, change: "editContent" };
  }
  return null;
};
var revisionIdsIn = (document, story) => {
  const ids = new Set;
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (const item of value)
        visit(item);
      return;
    }
    if (typeof value !== "object" || value === null)
      return;
    if ("info" in value && typeof value.info === "object" && value.info !== null && "id" in value.info && typeof value.info.id === "number" && "author" in value.info)
      ids.add(value.info.id);
    for (const child of Object.values(value))
      visit(child);
  };
  visit(findStoryBody(document, story)?.content);
  return ids;
};
var acceptedNewRevisions = (before, after) => {
  const ops = [];
  for (const story of documentStories(after)) {
    const earlier = revisionIdsIn(before, story);
    const added = [...revisionIdsIn(after, story)].filter((id) => !earlier.has(id));
    if (added.length > 0)
      ops.push({
        type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
        story,
        revisionIds: added,
        decision: REVISION_DECISIONS.ACCEPT
      });
  }
  if (ops.length === 0)
    return;
  const accepted = applyDocumentOps(after, ops);
  return accepted.isOk() ? accepted.value.document : undefined;
};
var CANONICAL_ADMISSION = {
  edit: "edit",
  restage: "restage",
  comparison: "comparison"
};
var contentControlLocksHold = (admission) => admission === CANONICAL_ADMISSION.edit;
var lockViolationBetween = ({
  before,
  after,
  admission
}) => {
  if (!contentControlLocksHold(admission))
    return null;
  const locked = lockedIn(before);
  if (locked.size === 0 || before === after)
    return null;
  const standing = violationIn(locked, after);
  if (standing !== null)
    return standing;
  const accepted = acceptedNewRevisions(before, after);
  return accepted === undefined ? null : violationIn(locked, accepted);
};
export {
  CANONICAL_ADMISSION,
  contentControlLocksHold,
  controlsOf,
  controlsOfWholeDocument,
  hasLockedControls,
  lockViolationBetween
};
