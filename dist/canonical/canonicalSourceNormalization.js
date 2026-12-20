// src/canonical/canonicalSourceNormalization.ts
import { panic } from "better-result";
import {
  documentStories,
  findStoryBody,
  packageParagraphIds,
  replaceStoryBody,
  storyLacksClosingParagraph,
  withBodyContent,
  withTextBoxesClosed
} from "@stll/docx-core/ops";
import { canonicalJson } from "../utils/canonicalJson.js";
var TAB = "\t";
var tabSpelledContent = (content) => {
  const out = [];
  for (const item of content) {
    if (item.type !== "text" || !item.text.includes(TAB)) {
      out.push(item);
      continue;
    }
    item.text.split(TAB).forEach((part, index) => {
      if (index > 0)
        out.push({ type: "tab" });
      if (part !== "")
        out.push({ ...item, text: part });
    });
  }
  return out;
};
var withTabElements = (run) => run.content.some((item) => item.type === "text" && item.text.includes(TAB)) ? { ...run, content: tabSpelledContent(run.content) } : run;
var isPlainRecord = (value) => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
var withRunTabElements = (value) => {
  if (typeof value !== "object" || value === null)
    return value;
  if (Array.isArray(value)) {
    let changed = false;
    const mapped = value.map((item) => {
      const next = withRunTabElements(item);
      if (next !== item)
        changed = true;
      return next;
    });
    return changed ? mapped : value;
  }
  if (!isPlainRecord(value))
    return value;
  const changes = new Map;
  for (const [key, child] of Object.entries(value)) {
    const mapped = withRunTabElements(child);
    if (mapped !== child)
      changes.set(key, mapped);
  }
  let next = changes.size === 0 ? value : { ...value, ...Object.fromEntries(changes) };
  if (next["type"] === "run" && Array.isArray(next["content"]))
    next = withTabElements(next);
  return next === value ? value : next;
};
var freshParaId = (used) => {
  for (let candidate = 1;candidate < 2147483648; candidate += 1) {
    const id = candidate.toString(16).toUpperCase().padStart(8, "0");
    if (!used.has(id)) {
      used.add(id);
      return id;
    }
  }
  return panic("Every paragraph id is in use.");
};
var normalizeCanonicalSource = (document) => {
  let current = document;
  const normalized = [];
  let used;
  const takenIds = () => used ??= new Set(packageParagraphIds(document.package).map((id) => id.toUpperCase()));
  for (const story of documentStories(document)) {
    const body = findStoryBody(current, story);
    if (body === undefined)
      continue;
    let content = withRunTabElements(body.content);
    const minted = [];
    if (storyLacksClosingParagraph(current, story)) {
      const paraId = freshParaId(takenIds());
      const paragraph = { type: "paragraph", paraId, content: [] };
      minted.push(paraId);
      content = [...content, paragraph];
    }
    let next = content === body.content ? current : replaceStoryBody({
      document: current,
      story,
      body: withBodyContent(body, [...content])
    });
    next = withTextBoxesClosed({
      document: next,
      story,
      closing: () => {
        const paraId = freshParaId(takenIds());
        minted.push(paraId);
        return { type: "paragraph", paraId, content: [] };
      }
    });
    if (next === current)
      continue;
    normalized.push({ story, source: body.content, minted });
    current = next;
  }
  return { document: current, normalized };
};
var canonicalSourceRestores = (document, normalized) => normalized.flatMap((entry) => {
  const body = findStoryBody(document, entry.story);
  return body === undefined ? [] : [{ ...entry, opened: canonicalJson(body.content) }];
});
var withUneditedSourceRestored = (document, restores) => {
  let current = document;
  for (const { story, source, opened } of restores) {
    const body = findStoryBody(current, story);
    if (body === undefined || canonicalJson(body.content) !== opened)
      continue;
    current = replaceStoryBody({
      document: current,
      story,
      body: withBodyContent(body, [...source])
    });
  }
  return current;
};
export {
  canonicalSourceRestores,
  normalizeCanonicalSource,
  withUneditedSourceRestored
};
