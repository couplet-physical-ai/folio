// src/canonical/propertySourcePreservation.ts
import {
  documentStories,
  findStoryBody,
  OP_STORIES,
  withParagraphCopies
} from "@stll/docx-core/ops";
import {
  carryParagraphPropertySource,
  copyDocumentParagraphPropertySourceContract,
  deriveParagraphPropertySource
} from "../docx/paragraphPropertySource.js";
import { visitDocxParagraphs } from "../docx/paragraphTraversal.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { itemBefore } from "../utils/listItems.js";
import { changedWindow } from "./canonicalSeedContent.js";
var collectParagraphs = (blocks) => {
  const paragraphs = [];
  visitDocxParagraphs({ documentBody: { content: [...blocks] } }, (paragraph) => {
    paragraphs.push(paragraph);
  });
  return paragraphs;
};
var textOf = (node) => {
  if (Array.isArray(node))
    return node.map(textOf).join("");
  if (typeof node !== "object" || node === null)
    return "";
  const text = Reflect.get(node, "text");
  if (Reflect.get(node, "type") === "text" && typeof text === "string")
    return text;
  return textOf(Reflect.get(node, "content"));
};
var carriedCopies = (originals, derived, indentation) => {
  const originalParagraphs = collectParagraphs(originals);
  const derivedParagraphs = collectParagraphs(derived);
  const paragraphs = new Map(derivedParagraphs.flatMap((paragraph) => paragraph.paraId === undefined ? [] : [[paragraph.paraId, paragraph]]));
  const replaced = new Map;
  for (const [index, original] of originalParagraphs.entries()) {
    const next = original.paraId === undefined ? derivedParagraphs.at(index) : paragraphs.get(original.paraId);
    if (next === undefined || next === original)
      continue;
    const carried = carryParagraphPropertySource({
      target: replaced.get(next) ?? next,
      source: original,
      indentation
    });
    if (carried !== next)
      replaced.set(next, carried);
  }
  const originalById = new Map(originalParagraphs.flatMap((paragraph) => paragraph.paraId === undefined ? [] : [[paragraph.paraId, paragraph]]));
  for (const [index, paragraph] of derivedParagraphs.entries()) {
    if (paragraph.paraId === undefined || originalById.has(paragraph.paraId))
      continue;
    const before = itemBefore(derivedParagraphs, index);
    const source = index > 0 && before?.paraId !== undefined ? originalById.get(before.paraId) : undefined;
    if (source === undefined || before === undefined || canonicalJson(paragraph.formatting ?? null) !== canonicalJson(source.formatting ?? null) || textOf(source) !== textOf(before) + textOf(paragraph))
      continue;
    const carried = deriveParagraphPropertySource({
      target: replaced.get(paragraph) ?? paragraph,
      source,
      indentation
    });
    if (carried !== paragraph)
      replaced.set(paragraph, carried);
  }
  return replaced;
};
var preservePropertySourcesWholeStories = ({
  target,
  source,
  stories = documentStories(source),
  indentation = "derive"
}) => {
  let document = target;
  for (const story of stories) {
    const originals = findStoryBody(source, story)?.content ?? [];
    const derived = findStoryBody(document, story)?.content ?? [];
    if (originals === derived)
      continue;
    document = withParagraphCopies({
      document,
      story,
      copies: carriedCopies(originals, derived, indentation)
    });
  }
  copyDocumentParagraphPropertySourceContract(document, source);
  return document;
};
var preservePropertySources = ({
  target,
  source,
  stories = documentStories(source),
  indentation = "derive"
}) => {
  let document = target;
  for (const story of stories) {
    const originals = findStoryBody(source, story)?.content ?? [];
    const derived = findStoryBody(document, story)?.content ?? [];
    if (originals === derived)
      continue;
    const { removed, added } = changedWindow(originals, derived);
    const placeMatched = collectParagraphs(removed).some(({ paraId }) => paraId === undefined);
    document = withParagraphCopies({
      document,
      story,
      copies: placeMatched ? carriedCopies(originals, derived, indentation) : carriedCopies(removed, added, indentation)
    });
  }
  copyDocumentParagraphPropertySourceContract(document, source);
  return document;
};
var ownedSourceCopies = (owners, blocks) => {
  const owned = new Map;
  for (const block of blocks) {
    if (block.type !== "paragraph" || block.paraId === undefined)
      continue;
    const source = owners.get(block.paraId);
    if (source === undefined || block === source)
      continue;
    const carried = carryParagraphPropertySource({ target: block, source });
    if (carried !== block)
      owned.set(block, carried);
  }
  return owned;
};
var preserveOwnedSources = ({
  owners,
  previous,
  target
}) => {
  const before = previous.package.document.content;
  const after = target.package.document.content;
  if (before === after)
    return { document: target, remembered: [] };
  const { added } = changedWindow(before, after);
  const copies = ownedSourceCopies(owners, added);
  if (copies.size === 0)
    return { document: target, remembered: added };
  const document = withParagraphCopies({
    document: target,
    story: OP_STORIES.MAIN,
    copies
  });
  return {
    document,
    remembered: changedWindow(before, document.package.document.content).added
  };
};
export {
  ownedSourceCopies,
  preserveOwnedSources,
  preservePropertySources,
  preservePropertySourcesWholeStories
};
