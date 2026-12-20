// src/canonical/canonicalTrackedBatchFidelity.ts
import { Result } from "better-result";
import {
  applyDocumentOps,
  DOCUMENT_OP_TYPES,
  findStoryBody,
  OP_STORIES
} from "@stll/docx-core/ops";
import { comparisonApplying } from "../ai-edits/note-references.js";
import {
  missingProtectedBlockKind,
  newlyDeletedProtectedBlocks,
  sameOriginalBlocks
} from "../ai-edits/tracked-batch-fidelity.js";
import { itemBefore } from "../utils/listItems.js";
import { changedWindow } from "./canonicalSeedContent.js";
import {
  verifyWholeTextBatch
} from "./canonicalWholeTextFidelity.js";
var plainParagraphKeys = new Set([
  "type",
  "paraId",
  "textId",
  "formatting",
  "content",
  "listRendering",
  "renderedPageBreakBefore"
]);
var isPlainParagraph = (block) => block?.type === "paragraph" && block.paraId !== undefined && Object.keys(block).every((key) => plainParagraphKeys.has(key));
var isPlainTextRun = (item) => item.type === "run" && item.propertyChanges === undefined && item.preservedAttributes === undefined && item.content.every((piece) => piece.type === "text");
var isStableNeighbor = (block) => isPlainParagraph(block) && block.content.every(isPlainTextRun);
var plainSeamKeys = new Set([
  "acceptance",
  "before",
  "after",
  "remove",
  "openSides",
  "plainSides"
]);
var isLocalPlainSeam = (seam) => seam === undefined || [seam.before, seam.after, seam.remove].every((depth) => depth === 0 || depth === 1) && Object.keys(seam).every((key) => plainSeamKeys.has(key));
var localRevisionIds = (paragraph) => {
  const ids = [];
  for (const item of paragraph.content) {
    if (isPlainTextRun(item))
      continue;
    if (item.type !== "insertion" && item.type !== "deletion" || item.info.suggestionId !== undefined || !isLocalPlainSeam(item.resolutionJoins) || !item.content.every(isPlainTextRun)) {
      return;
    }
    ids.push(item.info.id);
  }
  return ids;
};
var isolatedTextChanges = (before, after) => {
  if (before.length !== after.length)
    return;
  const changes = [];
  for (const [index, oldBlock] of before.entries()) {
    const newBlock = after.at(index);
    if (oldBlock === newBlock)
      continue;
    if (!isPlainParagraph(oldBlock) || !isPlainParagraph(newBlock) || oldBlock.paraId !== newBlock.paraId) {
      return;
    }
    if (index > 0 && (itemBefore(before, index) !== itemBefore(after, index) || !isStableNeighbor(itemBefore(before, index)))) {
      return;
    }
    if (index + 1 < before.length && (before.at(index + 1) !== after.at(index + 1) || !isStableNeighbor(before.at(index + 1)))) {
      return;
    }
    const beforeIds = localRevisionIds(oldBlock);
    const afterIds = localRevisionIds(newBlock);
    if (beforeIds === undefined || afterIds === undefined)
      return;
    changes.push({ before: oldBlock, after: newBlock, beforeIds, afterIds });
  }
  return changes;
};
var resolveIsolatedParagraphs = (paragraphs, revisionIds, decision) => {
  const document = {
    package: { document: { content: paragraphs } }
  };
  if (revisionIds.length === 0)
    return document.package.document.content;
  const resolved = applyDocumentOps(document, [
    {
      type: DOCUMENT_OP_TYPES.RESOLVE_REVISION,
      story: OP_STORIES.MAIN,
      revisionIds,
      decision
    }
  ]);
  return resolved.isOk() ? resolved.value.document.package.document.content : undefined;
};
var checkIsolatedTextChanges = (changes) => {
  if (verifyWholeTextBatch({ changes, resolve: resolveIsolatedParagraphs }).type === "verified")
    return null;
  for (const { before, after, beforeIds, afterIds } of changes) {
    const original = resolveIsolatedParagraphs([before], beforeIds, "reject");
    const restored = resolveIsolatedParagraphs([after], afterIds, "reject");
    if (original === undefined || restored === undefined)
      return;
    if (!sameOriginalBlocks(original, restored, new Set)) {
      return "Reject All would change the original content or formatting.";
    }
    if (resolveIsolatedParagraphs([before], beforeIds, "accept") === undefined || resolveIsolatedParagraphs([after], afterIds, "accept") === undefined) {
      return;
    }
  }
  return null;
};
var checkCanonicalTrackedBatchFidelity = ({
  createdCommentIds,
  retiredCommentIds,
  review
}) => {
  if (comparisonApplying())
    return null;
  const { story, before, after } = review;
  const beforeStory = findStoryBody(before, story);
  const afterStory = findStoryBody(after, story);
  if (beforeStory === undefined || afterStory === undefined)
    return "The tracked result could not be verified.";
  if (beforeStory.content === afterStory.content)
    return null;
  if (createdCommentIds.size === 0 && beforeStory.finalSectionProperties?.propertyChanges === undefined && afterStory.finalSectionProperties?.propertyChanges === undefined) {
    const changes = isolatedTextChanges(beforeStory.content, afterStory.content);
    if (changes !== undefined) {
      const verdict = checkIsolatedTextChanges(changes);
      if (verdict !== undefined)
        return verdict;
    }
  }
  const rejected = review.reject();
  if (rejected === null)
    return "Reject All could not resolve the tracked result.";
  const { original: rejectedBefore, edited: rejectedAfter } = rejected;
  if (rejectedBefore !== rejectedAfter && !sameOriginalBlocks(rejectedBefore, rejectedAfter, createdCommentIds))
    return "Reject All would change the original content or formatting.";
  const accepted = review.accept();
  if (accepted === null)
    return "Accept All could not resolve the tracked result.";
  const { original: acceptedBefore, edited: acceptedAfter } = accepted;
  if (acceptedBefore === acceptedAfter)
    return null;
  const { removed, added } = changedWindow(acceptedBefore, acceptedAfter);
  const deleted = newlyDeletedProtectedBlocks(beforeStory.content, afterStory.content);
  let lost = missingProtectedBlockKind(removed, added, retiredCommentIds, deleted);
  if (lost === "note" || lost === "comment")
    lost = missingProtectedBlockKind(acceptedBefore, acceptedAfter, retiredCommentIds, deleted);
  return lost === null ? null : `Accept All would lose a ${lost}.`;
};
var canonicalTrackedBatchFidelityError = (options) => {
  const verdict = Result.try({
    try: () => checkCanonicalTrackedBatchFidelity(options),
    catch: () => "The tracked result could not be verified."
  });
  return verdict.isOk() ? verdict.value : verdict.error;
};
export {
  canonicalTrackedBatchFidelityError
};
