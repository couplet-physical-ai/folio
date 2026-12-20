// src/docx/listRendering.ts
import { canonicalJson } from "../utils/canonicalJson.js";
import { computeListRendering } from "./numberingParser.js";
var RENDERING_FIELDS = {
  marker: { key: "marker", source: "paragraph" },
  foldedMarkerSuffix: { key: "foldedMarkerSuffix", source: "paragraph" },
  implicitChildLevelAdvances: {
    key: "implicitChildLevelAdvances",
    source: "paragraph"
  },
  markerSecondSlotOffsetTwips: {
    key: "markerSecondSlotOffsetTwips",
    source: "paragraph"
  },
  markerTemplate: { key: "markerTemplate", source: "definition" },
  level: { key: "level", source: "definition" },
  numId: { key: "numId", source: "definition" },
  isBullet: { key: "isBullet", source: "definition" },
  isLegal: { key: "isLegal", source: "definition" },
  numFmt: { key: "numFmt", source: "definition" },
  markerHidden: { key: "markerHidden", source: "definition" },
  markerFormatting: { key: "markerFormatting", source: "definition" },
  markerAlignment: { key: "markerAlignment", source: "definition" },
  markerAllCaps: { key: "markerAllCaps", source: "definition" },
  markerSuffix: { key: "markerSuffix", source: "definition" },
  levelTabs: { key: "levelTabs", source: "definition" },
  levelNumFmts: { key: "levelNumFmts", source: "definition" },
  levelStarts: { key: "levelStarts", source: "definition" },
  abstractNumId: { key: "abstractNumId", source: "definition" },
  startOverride: { key: "startOverride", source: "definition" }
};
var DEFINITION_FIELDS = Object.values(RENDERING_FIELDS).filter((field) => field.source === "definition");
var listRenderingDefinitionsMatch = (left, right) => {
  for (const { key } of DEFINITION_FIELDS) {
    const before = left[key];
    const after = right[key];
    if (before === after)
      continue;
    if (typeof before !== "object" || typeof after !== "object")
      return false;
    if (canonicalJson(before) !== canonicalJson(after))
      return false;
  }
  return true;
};
var resolveListRenderingDefinition = (numPr, numbering) => {
  const nextLevel = numbering?.getLevel(numPr.numId, (numPr.ilvl ?? 0) + 1);
  return {
    rendering: numbering === undefined ? null : computeListRendering(numPr, numbering),
    nextSlotOffset: nextLevel?.pPr?.hangingIndent === true && nextLevel.pPr.indentFirstLine !== undefined && nextLevel.pPr.indentFirstLine < 0 ? -nextLevel.pPr.indentFirstLine : undefined
  };
};
var resolveCachedListRendering = (cached, { rendering, nextSlotOffset }) => {
  if (rendering === null)
    return null;
  return cached !== undefined && listRenderingDefinitionsMatch(cached, rendering) && (cached.markerSecondSlotOffsetTwips === undefined || cached.markerSecondSlotOffsetTwips === nextSlotOffset) ? cached : rendering;
};
export {
  listRenderingDefinitionsMatch,
  resolveCachedListRendering,
  resolveListRenderingDefinition
};
