// src/prosemirror/listRenderingAttrs.ts
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
var LIST_RENDERING_ATTR_BY_FIELD = {
  marker: "listMarker",
  markerTemplate: "listMarkerTemplate",
  foldedMarkerSuffix: "listFoldedMarkerSuffix",
  isBullet: "listIsBullet",
  isLegal: "listIsLegal",
  numFmt: "listNumFmt",
  markerHidden: "listMarkerHidden",
  markerFormatting: "listMarkerFormatting",
  markerAlignment: "listMarkerAlignment",
  markerAllCaps: "listMarkerAllCaps",
  markerSuffix: "listMarkerSuffix",
  levelTabs: "listLevelTabs",
  levelNumFmts: "listLevelNumFmts",
  levelStarts: "listLevelStarts",
  abstractNumId: "listAbstractNumId",
  startOverride: "listStartOverride",
  implicitChildLevelAdvances: "listImplicitChildLevelAdvances",
  markerSecondSlotOffsetTwips: "listMarkerSecondSlotOffsetTwips"
};
var LIST_RENDERING_ATTR_KEYS = Object.values(LIST_RENDERING_ATTR_BY_FIELD);
var isDefinedEntry = ([, value]) => value !== undefined;
var definedAttrs = (patch) => Object.fromEntries(Object.entries(patch).filter(isDefinedEntry));
var definedFields = (fields) => Object.fromEntries(Object.entries(fields).filter(isDefinedEntry));
var listRenderingAttrPatch = (rendering) => {
  const patch = {
    listMarker: rendering.marker ?? undefined,
    listMarkerTemplate: rendering.markerTemplate ?? undefined,
    listFoldedMarkerSuffix: rendering.foldedMarkerSuffix,
    listIsBullet: rendering.isBullet || undefined,
    listIsLegal: rendering.isLegal || undefined,
    listNumFmt: rendering.numFmt || undefined,
    listMarkerHidden: rendering.markerHidden || undefined,
    listMarkerFormatting: rendering.markerFormatting || undefined,
    listMarkerAlignment: rendering.markerAlignment || undefined,
    listMarkerAllCaps: rendering.markerAllCaps || undefined,
    listMarkerSuffix: rendering.markerSuffix || undefined,
    listLevelTabs: rendering.levelTabs?.length ? rendering.levelTabs : undefined,
    listLevelNumFmts: rendering.levelNumFmts || undefined,
    listLevelStarts: rendering.levelStarts || undefined,
    listAbstractNumId: rendering.abstractNumId,
    listStartOverride: rendering.startOverride,
    listImplicitChildLevelAdvances: rendering.implicitChildLevelAdvances,
    listMarkerSecondSlotOffsetTwips: rendering.markerSecondSlotOffsetTwips
  };
  return definedAttrs(patch);
};
var hasListRendering = (attrs) => {
  if (attrs.listNumFmt === "none" && attrs.listIsLegal !== true) {
    return false;
  }
  return attrs.listMarker != null || attrs.listMarkerTemplate != null || attrs.listIsBullet === true || attrs.listNumFmt != null;
};
var listRenderingFromAttrs = ({
  attrs,
  numId
}) => {
  const optional = {
    markerTemplate: attrs.listMarkerTemplate ?? undefined,
    foldedMarkerSuffix: attrs.listFoldedMarkerSuffix ?? undefined,
    isLegal: attrs.listIsLegal ?? undefined,
    numFmt: attrs.listNumFmt ?? undefined,
    markerHidden: attrs.listMarkerHidden ?? undefined,
    markerFormatting: attrs.listMarkerFormatting ?? undefined,
    markerAlignment: attrs.listMarkerAlignment ?? undefined,
    markerAllCaps: attrs.listMarkerAllCaps ?? undefined,
    markerSuffix: attrs.listMarkerSuffix ?? undefined,
    levelTabs: attrs.listLevelTabs ?? undefined,
    levelNumFmts: attrs.listLevelNumFmts ?? undefined,
    levelStarts: attrs.listLevelStarts ?? undefined,
    abstractNumId: attrs.listAbstractNumId ?? undefined,
    startOverride: attrs.listStartOverride ?? undefined,
    implicitChildLevelAdvances: attrs.listImplicitChildLevelAdvances ?? undefined,
    markerSecondSlotOffsetTwips: attrs.listMarkerSecondSlotOffsetTwips ?? undefined
  };
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  return {
    marker: attrs.listMarker ?? "",
    level: numbering?.ilvl ?? 0,
    numId,
    isBullet: attrs.listIsBullet ?? false,
    ...definedFields(optional)
  };
};
export {
  LIST_RENDERING_ATTR_BY_FIELD,
  LIST_RENDERING_ATTR_KEYS,
  hasListRendering,
  listRenderingAttrPatch,
  listRenderingFromAttrs
};
