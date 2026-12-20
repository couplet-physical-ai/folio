// src/docx/sessionListPruning.ts
import { getDocumentSourceNumberingIds } from "./headerFooterVerbatim.js";
var SKIPPED_PACKAGE_KEYS = new Set(["numbering", "media", "fonts"]);
var referencedNumIds = (document) => {
  const referenced = new Set;
  const visited = new WeakSet;
  const visit = (value) => {
    if (typeof value !== "object" || value === null)
      return;
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value))
      return;
    if (visited.has(value))
      return;
    visited.add(value);
    if (value instanceof Map) {
      for (const entry of value.values())
        visit(entry);
      return;
    }
    const numId = Reflect.get(value, "numId");
    if (Reflect.get(value, "kind") === "reference" && typeof numId === "number")
      referenced.add(numId);
    for (const child of Object.values(value))
      visit(child);
  };
  for (const [key, value] of Object.entries(document.package))
    if (!SKIPPED_PACKAGE_KEYS.has(key))
      visit(value);
  return referenced;
};
var withoutUnusedSessionLists = (document) => {
  const numbering = document.package.numbering;
  const source = getDocumentSourceNumberingIds(document);
  if (numbering === undefined || source === undefined)
    return document;
  const referenced = referencedNumIds(document);
  const nums = numbering.nums.filter(({ numId }) => source.nums.has(numId) || referenced.has(numId));
  const usedAbstracts = new Set(nums.map(({ abstractNumId }) => abstractNumId));
  const abstractNums = numbering.abstractNums.filter(({ abstractNumId }) => source.abstractNums.has(abstractNumId) || usedAbstracts.has(abstractNumId));
  if (nums.length === numbering.nums.length && abstractNums.length === numbering.abstractNums.length)
    return document;
  const kept = { ...numbering, nums, abstractNums };
  return {
    ...document,
    package: { ...document.package, numbering: kept }
  };
};
export {
  withoutUnusedSessionLists
};
