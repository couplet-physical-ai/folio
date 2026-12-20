// src/canonical/canonicalWholeTextFidelity.ts
import { idKey } from "@stll/docx-core/ops";
import { sameOriginalBlocks } from "../ai-edits/tracked-batch-fidelity.js";
var paragraphFields = new Set(["type", "paraId", "textId", "content"]);
var wrapperFields = new Set(["type", "info", "content", "resolutionJoins"]);
var infoFields = new Set(["id", "author", "date"]);
var runFields = new Set(["type", "formatting", "content"]);
var textFields = new Set(["type", "text"]);
var onlyFields = (record, fields) => Object.keys(record).every((field) => fields.has(field));
var isSingleTextRun = (nodes) => {
  const run = nodes.at(0);
  if (nodes.length !== 1 || run?.type !== "run" || !onlyFields(run, runFields) || run.formatting !== undefined && Object.keys(run.formatting).length !== 0 || run.content.length !== 1)
    return false;
  const text = run.content.at(0);
  return text?.type === "text" && typeof text.text === "string" && onlyFields(text, textFields);
};
var isWholeTextWrapper = (node, kind) => {
  if (node?.type !== kind || !onlyFields(node, wrapperFields) || !onlyFields(node.info, infoFields) || !isSingleTextRun(node.content))
    return false;
  const seam = node.resolutionJoins;
  return seam === undefined || seam.before === 0 && seam.after === 0 && seam.remove === 0 && Object.keys(seam).every((key) => key === "before" || key === "after" || key === "remove" || key === "acceptance" && kind === "insertion" && seam.acceptance === "merge-plain-runs");
};
var verifyWholeTextBatch = ({
  changes,
  resolve
}) => {
  if (changes.length < 2)
    return { type: "fallback", reason: "singleChange" };
  const ids = new Set;
  const paragraphs = new Set;
  const before = [];
  const after = [];
  for (const change of changes) {
    const deletion = change.after.content.at(0);
    const insertion = change.after.content.at(1);
    if (change.before.paraId === undefined || change.before.paraId !== change.after.paraId || !onlyFields(change.before, paragraphFields) || !onlyFields(change.after, paragraphFields) || !isSingleTextRun(change.before.content) || change.after.content.length !== 2 || !isWholeTextWrapper(deletion, "deletion") || !isWholeTextWrapper(insertion, "insertion"))
      return { type: "fallback", reason: "shape" };
    const key = idKey(change.before.paraId);
    if (paragraphs.has(key))
      return { type: "fallback", reason: "sharedIdentity" };
    paragraphs.add(key);
    for (const id of [deletion.info.id, insertion.info.id]) {
      if (ids.has(id))
        return { type: "fallback", reason: "sharedIdentity" };
      ids.add(id);
    }
    before.push(change.before);
    after.push(change.after);
  }
  const selected = [...ids];
  const retainsParagraphs = (blocks) => blocks !== undefined && blocks.length === after.length && blocks.every((block, index) => block.type === "paragraph" && block.paraId === after.at(index)?.paraId && isSingleTextRun(block.content));
  const restored = resolve(after, selected, "reject");
  if (!retainsParagraphs(restored))
    return { type: "fallback", reason: "resolution" };
  if (!sameOriginalBlocks(before, restored, new Set))
    return { type: "fallback", reason: "content" };
  const accepted = resolve(after, selected, "accept");
  return retainsParagraphs(accepted) ? { type: "verified" } : { type: "fallback", reason: "resolution" };
};
export {
  verifyWholeTextBatch
};
