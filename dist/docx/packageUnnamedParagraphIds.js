// src/docx/packageUnnamedParagraphIds.ts
import { Result } from "better-result";
import {
  assignPackageParaIds,
  EnsureParaIdsError,
  packageStoryParts,
  storyParagraphSlots
} from "./ensureParaIds.js";
import { markSlotParagraphId } from "./unnamedParagraphIds.js";
var MAIN_DOCUMENT_PART = "word/document.xml";
var PARAGRAPH_OPEN_TAG = /<(?:[\w.-]+:)?p(?=[\s/>])[^>]*>/gu;
var USABLE_PARA_ID = /:paraId\s*=\s*["'](?!0{8})[0-9A-Fa-f]{8}["']/u;
var CELL_WITHOUT_LAST_PARAGRAPH = /<(?:[\w.-]+:)?tc(?:\s[^>]*)?\/>|<\/(?:[\w.-]+:)?(?:tbl|tcPr|sdt|customXml)>(?:\s*<(?:[\w.-]+:)?(?:bookmarkStart|bookmarkEnd|commentRangeStart|commentRangeEnd|permStart|permEnd|proofErr)\b[^>]*\/>)*\s*<\/(?:[\w.-]+:)?tc>|<(?:[\w.-]+:)?tc(?:\s[^>]*)?>\s*<\/(?:[\w.-]+:)?tc>/u;
var holdsUnnamedParagraph = (xml) => {
  if (CELL_WITHOUT_LAST_PARAGRAPH.test(xml))
    return true;
  for (const [tag] of xml.matchAll(PARAGRAPH_OPEN_TAG))
    if (!USABLE_PARA_ID.test(tag))
      return true;
  return false;
};
var unnamedPackageParagraphIds = (allXml, documentRels) => {
  const documentPartName = [...allXml.keys()].find((name) => name.toLowerCase() === MAIN_DOCUMENT_PART);
  if (documentPartName === undefined)
    return new Map;
  const { isTargetPart } = packageStoryParts({
    documentPartName,
    documentRels,
    entries: [...allXml.keys()]
  });
  const storyTexts = [...allXml].flatMap(([name, xml]) => name === documentPartName || isTargetPart(name) ? [xml] : []);
  if (!storyTexts.some(holdsUnnamedParagraph))
    return new Map;
  const assigned = Result.try({
    try: () => assignPackageParaIds({
      partTexts: allXml,
      documentPartName,
      isTargetPart
    }),
    catch: (cause) => cause
  });
  if (assigned.isOk())
    return assigned.value;
  if (assigned.error instanceof EnsureParaIdsError)
    return new Map;
  throw assigned.error;
};
var unnamedPartParagraphIds = (ids, partPath) => {
  const exact = ids.get(partPath);
  if (exact !== undefined)
    return exact;
  const lower = partPath.toLowerCase();
  for (const [name, part] of ids)
    if (name.toLowerCase() === lower)
      return part;
  return;
};
var markUnnamedParagraphIds = (root, part) => {
  if (part === undefined || part.byOrdinal.size === 0)
    return;
  const slots = storyParagraphSlots(root);
  if (slots.length !== part.paragraphs)
    return;
  for (const [ordinal, id] of part.byOrdinal) {
    const slot = slots[ordinal - 1];
    if (slot === undefined)
      continue;
    markSlotParagraphId(slot.type === "paragraph" ? slot.element : slot.cell, id);
  }
};
export {
  markUnnamedParagraphIds,
  unnamedPackageParagraphIds,
  unnamedPartParagraphIds
};
