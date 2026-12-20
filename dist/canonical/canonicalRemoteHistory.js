// src/canonical/canonicalRemoteHistory.ts
import { panic } from "better-result";
import {
  applyBatch,
  DOCUMENT_OP_SCHEMA_VERSION,
  DOCUMENT_OP_TYPES,
  paragraphLength,
  paragraphsThroughTextBoxes,
  transformBatch,
  transformPosition
} from "@stll/docx-core/ops";
var REMOTE_AFFINITY = "before";
var EFFECT_OPERATION_TYPES = new Set([
  DOCUMENT_OP_TYPES.SPLIT_BLOCK,
  DOCUMENT_OP_TYPES.JOIN_BLOCKS,
  DOCUMENT_OP_TYPES.DELETE_BLOCKS,
  DOCUMENT_OP_TYPES.RESOLVE_REVISION
]);
var readsEffects = (ops) => ops.some((op) => EFFECT_OPERATION_TYPES.has(op.type));
var remapSelection = (selection, over) => {
  const anchor = transformPosition(selection.anchor, [over], REMOTE_AFFINITY);
  const head = transformPosition(selection.head, [over], REMOTE_AFFINITY);
  if (anchor === undefined || head === undefined)
    return;
  return { type: selection.type === "all" ? "all" : "text", anchor, head };
};
var storyParagraphList = (document, story) => paragraphsThroughTextBoxes(document, story).map(({ paragraph }) => paragraph);
var nearestPosition = ({
  position,
  previous,
  document,
  story
}) => {
  const target = position?.story ?? story;
  const paragraphs = storyParagraphList(document, target);
  const surviving = new Map(paragraphs.flatMap((paragraph) => paragraph.paraId === undefined ? [] : [[paragraph.paraId, paragraph]]));
  if (position !== undefined) {
    const same = surviving.get(position.blockId);
    if (same !== undefined)
      return {
        story: target,
        blockId: position.blockId,
        offset: Math.min(position.offset, paragraphLength(same))
      };
    const order = storyParagraphList(previous, target).map(({ paraId }) => paraId);
    const index = order.indexOf(position.blockId);
    if (index >= 0) {
      const candidates = [
        ...order.slice(index + 1),
        ...order.slice(0, index).toReversed()
      ];
      const nearest = candidates.find((blockId) => blockId !== undefined && surviving.has(blockId));
      if (nearest !== undefined)
        return { story: target, blockId: nearest, offset: 0 };
    }
  }
  const first = paragraphs.find(({ paraId }) => paraId !== undefined)?.paraId;
  if (first === undefined)
    return panic("A story keeps an identified paragraph.");
  return { story: target, blockId: first, offset: 0 };
};
var remoteSelection = ({
  selection,
  over,
  previous,
  document,
  story
}) => {
  const mapped = selection === null ? undefined : remapSelection(selection, over);
  if (mapped !== undefined)
    return mapped;
  const move = (position) => (position === undefined ? undefined : transformPosition(position, [over], REMOTE_AFFINITY)) ?? nearestPosition({ position, previous, document, story });
  return {
    type: selection?.type === "all" ? "all" : "text",
    anchor: move(selection?.anchor),
    head: move(selection?.head)
  };
};
var HISTORY_BATCH = {
  schema: DOCUMENT_OP_SCHEMA_VERSION,
  opId: "local-history",
  actor: "local-history"
};
var rebaseHistorySteps = ({
  document,
  over,
  steps,
  fallback
}) => {
  let remote = over;
  let cursor = document;
  let unapplied = [];
  const settled = () => {
    for (const ops of unapplied) {
      const applied = applyBatch(cursor, ops);
      if (applied.isErr())
        return;
      cursor = applied.value.document;
    }
    unapplied = [];
    return cursor;
  };
  const rebased = [];
  for (const step of steps) {
    const batch = {
      ...HISTORY_BATCH,
      baseRev: remote.baseRev,
      ops: step.ops
    };
    const adjusted = transformBatch(batch, [remote]);
    if (adjusted.isErr())
      break;
    const before = remapSelection(step.before, remote) ?? fallback;
    let effects;
    if (readsEffects(step.ops) || readsEffects(remote.ops)) {
      const base = settled();
      if (base === undefined)
        break;
      const applied = applyBatch(base, step.ops);
      if (applied.isErr())
        break;
      cursor = applied.value.document;
      effects = applied.value.effects;
    } else
      unapplied.push(step.ops);
    const propagated = transformBatch(remote, [
      {
        ...batch,
        revision: remote.revision,
        ...effects === undefined ? {} : { effects }
      }
    ], { order: "before" });
    if (propagated.isErr()) {
      rebased.push({ ops: adjusted.value.ops, before, after: fallback });
      break;
    }
    let remoteEffects;
    if (readsEffects(propagated.value.ops)) {
      const base = settled();
      const captured = base === undefined ? undefined : applyBatch(base, propagated.value.ops);
      if (captured === undefined || captured.isErr()) {
        rebased.push({ ops: adjusted.value.ops, before, after: fallback });
        break;
      }
      remoteEffects = captured.value.effects;
    }
    remote = {
      ...propagated.value,
      revision: remote.revision,
      ...remoteEffects === undefined ? {} : { effects: remoteEffects }
    };
    rebased.push({
      ops: adjusted.value.ops,
      before,
      after: remapSelection(step.after, remote) ?? fallback
    });
  }
  return rebased;
};
export {
  rebaseHistorySteps,
  remapSelection,
  remoteSelection
};
