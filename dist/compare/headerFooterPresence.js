// src/compare/headerFooterPresence.ts
import { statesNoBorder } from "@stll/docx-core/model";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var DEFAULT_PAGE_MARGIN = 1440;
var DEFAULT_HEADER_FOOTER_DISTANCE = 720;
var DEFAULT_FONT_SIZE_HALF_POINTS = 20;
var LINE_HEIGHT_BOUND_EM = 2;
var TWIPS_PER_POINT = 20;
var AUTO_LINE_UNIT = 240;
var IDENTITY_FIELDS = new Set([
  "type",
  "content",
  "paraId",
  "textId",
  "preservedAttributes"
]);
var storyOf = (document, kind, relationshipId) => (kind === "header" ? document.package.headers : document.package.footers)?.get(relationshipId);
var UNSEEN_MARKERS = new Set([
  "bookmarkStart",
  "bookmarkEnd"
]);
var isBlankStory = (document, kind, relationshipId) => {
  const story = storyOf(document, kind, relationshipId);
  if (story === undefined || story.watermark !== undefined || story.rawWatermarkXml !== undefined || story.content.length !== 1)
    return false;
  const paragraph = story.content.at(0);
  return paragraph?.type === "paragraph" && paragraph.content.every(({ type }) => UNSEEN_MARKERS.has(type)) && Object.entries(paragraph).every(([field, value]) => value === undefined || IDENTITY_FIELDS.has(field));
};
var earlierSectionStates = (document, { kind, type }) => document.package.document.content.some((block) => block.type === "paragraph" && (kind === "header" ? block.sectionProperties?.headerReferences : block.sectionProperties?.footerReferences)?.some((reference) => reference.type === type) === true);
var emptyParagraphHeightBound = (document) => {
  const { paragraphFormatting: paragraph, runFormatting: run } = createStyleResolver(document.package.styles).resolveParagraphStyle(undefined);
  if (Object.values(paragraph?.borders ?? {}).some((border) => border !== undefined && !statesNoBorder(border.style)) || paragraph?.frame !== undefined || paragraph?.beforeAutospacing === true || paragraph?.afterAutospacing === true)
    return Infinity;
  const halfPoints = Math.max(run?.fontSize ?? DEFAULT_FONT_SIZE_HALF_POINTS, run?.fontSizeCs ?? 0);
  const natural = halfPoints / 2 * TWIPS_PER_POINT * LINE_HEIGHT_BOUND_EM;
  const stated = paragraph?.lineSpacing;
  const rule = paragraph?.lineSpacingRule;
  let line;
  switch (rule) {
    case "exact":
      line = stated ?? natural;
      break;
    case "atLeast":
      line = Math.max(stated ?? 0, natural);
      break;
    case "auto":
    case undefined:
      line = natural * (stated ?? AUTO_LINE_UNIT) / AUTO_LINE_UNIT;
      break;
    default: {
      const unhandled = rule;
      return unhandled;
    }
  }
  return (paragraph?.spaceBefore ?? 0) + (paragraph?.spaceAfter ?? 0) + line;
};
var fitsMargin = ({ section, kind, height }) => {
  const margin = (kind === "header" ? section.marginTop : section.marginBottom) ?? DEFAULT_PAGE_MARGIN;
  if (margin < 0)
    return true;
  if (section.docGrid?.type === "lines" || section.docGrid?.type === "linesAndChars")
    return false;
  const distance = (kind === "header" ? section.headerDistance : section.footerDistance) ?? DEFAULT_HEADER_FOOTER_DISTANCE;
  return distance + height <= margin;
};
var rendersAsAbsentReference = ({
  document,
  section,
  slot,
  relationshipId,
  styles
}) => isBlankStory(document, slot.kind, relationshipId) && !earlierSectionStates(document, slot) && fitsMargin({
  section,
  kind: slot.kind,
  height: emptyParagraphHeightBound(styles)
});
var unionReferences = ({
  kind,
  base,
  target,
  admits
}) => {
  if (base === undefined && target === undefined)
    return;
  const union = [];
  const targetByType = new Map((target ?? []).map((reference) => [reference.type, reference]));
  for (const reference of base ?? []) {
    const other = targetByType.get(reference.type);
    targetByType.delete(reference.type);
    if (other !== undefined) {
      if (other.rId !== reference.rId)
        return null;
    } else if (!admits({
      side: "base",
      slot: { kind, type: reference.type },
      relationshipId: reference.rId
    }))
      return null;
    union.push({ type: reference.type, rId: reference.rId });
  }
  for (const reference of targetByType.values()) {
    if (!admits({
      side: "target",
      slot: { kind, type: reference.type },
      relationshipId: reference.rId
    }))
      return null;
    union.push({ type: reference.type, rId: reference.rId });
  }
  return union;
};
var sectionWithoutReferences = ({
  headerReferences: _headers,
  footerReferences: _footers,
  propertyChanges: _changes,
  ...rest
}) => rest;
var referencesAgree = ({
  kind,
  actual,
  actualReferences,
  expectedReferences
}) => {
  const expectedByType = new Map((expectedReferences ?? []).map(({ type, rId }) => [type, rId]));
  for (const { type, rId } of actualReferences ?? []) {
    const expected = expectedByType.get(type);
    expectedByType.delete(type);
    if (expected === rId)
      continue;
    if (expected !== undefined)
      return false;
    if (!rendersAsAbsentReference({
      document: actual.document,
      section: actual.properties ?? {},
      slot: { kind, type },
      relationshipId: rId,
      styles: actual.document
    }))
      return false;
  }
  return expectedByType.size === 0;
};
var finalSectionAgrees = ({
  actual,
  expected
}) => {
  const actualSection = actual.properties ?? {};
  const expectedSection = expected ?? {};
  return canonicalJson(sectionWithoutReferences(actualSection)) === canonicalJson(sectionWithoutReferences(expectedSection)) && referencesAgree({
    kind: "header",
    actual,
    actualReferences: actualSection.headerReferences,
    expectedReferences: expectedSection.headerReferences
  }) && referencesAgree({
    kind: "footer",
    actual,
    actualReferences: actualSection.footerReferences,
    expectedReferences: expectedSection.footerReferences
  });
};
export {
  finalSectionAgrees,
  rendersAsAbsentReference,
  unionReferences
};
