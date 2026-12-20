// src/prosemirror/listLabels.ts
import { panic } from "better-result";
import {
  bulletMarkerFontName,
  convertBulletToUnicode
} from "../docx/bulletMarkers.js";
import {
  advanceVisibleListMarker,
  CLEARED_LIST_RENDERING_ATTRS,
  createListCounterState
} from "./listMarker.js";
import {
  listRenderingAttrPatch,
  listRenderingFromAttrs
} from "./listRenderingAttrs.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
import { resolveParagraphList } from "./paragraphList.js";
var foldedFieldSuffix = (attrs) => {
  const marker = attrs.listMarker;
  const template = attrs.listMarkerTemplate;
  if (!marker || !template || template.includes("\t")) {
    return "";
  }
  const tab = marker.indexOf("\t");
  return tab === -1 ? "" : marker.slice(tab);
};
var staticMarker = (attrs) => {
  const marker = attrs.listMarker;
  if (!marker) {
    return;
  }
  const text = (attrs.listIsBullet ? convertBulletToUnicode(marker, bulletMarkerFontName(attrs.listMarkerFormatting)) : marker).trim();
  return text || undefined;
};
var visibleLabel = (counterAttrs, marker) => {
  if (counterAttrs.listMarkerHidden === true)
    return;
  const counted = marker?.trim();
  if (counted) {
    return `${counted}${foldedFieldSuffix(counterAttrs)}`;
  }
  if (counterAttrs.listMarker === "" || counterAttrs.listMarkerTemplate === "") {
    return "";
  }
  return staticMarker(counterAttrs);
};
var projectedListRendering = (attrs, numId) => attrs.listMarker != null || attrs.listMarkerTemplate != null || attrs.listIsBullet === true || attrs.listNumFmt != null ? listRenderingFromAttrs({ attrs, numId }) : undefined;
var listLabelAttrsFromRendering = (rendering, { numPr, numPrFromStyle }) => {
  const attrs = {
    ...numPr === undefined ? {} : { numPr: paragraphNumberingAttr(numPr) },
    ...numPrFromStyle === undefined ? {} : { numPrFromStyle: paragraphNumberingAttr(numPrFromStyle) }
  };
  if (rendering === undefined)
    return attrs;
  if (rendering.marker !== undefined)
    attrs.listMarker = rendering.marker;
  if (rendering.markerTemplate !== undefined)
    attrs.listMarkerTemplate = rendering.markerTemplate;
  if (rendering.isBullet)
    attrs.listIsBullet = true;
  if (rendering.isLegal)
    attrs.listIsLegal = true;
  if (rendering.numFmt)
    attrs.listNumFmt = rendering.numFmt;
  if (rendering.markerHidden)
    attrs.listMarkerHidden = true;
  if (rendering.markerFormatting)
    attrs.listMarkerFormatting = rendering.markerFormatting;
  if (rendering.levelNumFmts)
    attrs.listLevelNumFmts = rendering.levelNumFmts;
  if (rendering.levelStarts)
    attrs.listLevelStarts = rendering.levelStarts;
  if (rendering.abstractNumId !== undefined)
    attrs.listAbstractNumId = rendering.abstractNumId;
  if (rendering.startOverride !== undefined)
    attrs.listStartOverride = rendering.startOverride;
  if (rendering.implicitChildLevelAdvances !== undefined) {
    attrs.listImplicitChildLevelAdvances = rendering.implicitChildLevelAdvances;
  }
  return attrs;
};
var createListLabelCounter = (numberingOrStreams = null, suppliedStreams) => {
  const numbering = numberingOrStreams && "definitions" in numberingOrStreams ? numberingOrStreams : null;
  const readsProjectedStreams = numberingOrStreams !== null && !("definitions" in numberingOrStreams);
  const streams = suppliedStreams ?? (numberingOrStreams && !("definitions" in numberingOrStreams) ? numberingOrStreams : {
    final: createListCounterState(),
    original: createListCounterState()
  });
  return (attrs, standaloneRendering) => {
    const sources = paragraphNumberingSourcesFromBoundary({
      numPr: attrs.numPr,
      numPrFromStyle: attrs.numPrFromStyle
    });
    const effective = effectiveParagraphNumberingReference(sources);
    const projectedRendering = standaloneRendering ?? projectedListRendering(attrs, effective?.numId ?? 1);
    const list = resolveParagraphList(sources, numbering, projectedRendering);
    const counterInput = { ...attrs };
    Object.assign(counterInput, CLEARED_LIST_RENDERING_ATTRS);
    const contentDerived = {
      listImplicitChildLevelAdvances: attrs.listImplicitChildLevelAdvances,
      listMarkerSecondSlotOffsetTwips: attrs.listMarkerSecondSlotOffsetTwips,
      listFoldedMarkerSuffix: attrs.listFoldedMarkerSuffix
    };
    if (list.kind === "marker") {
      Object.assign(counterInput, listRenderingAttrPatch(list.rendering));
    } else if (list.kind === "markerless" && list.rendering !== undefined) {
      Object.assign(counterInput, listRenderingAttrPatch(list.rendering));
    } else if (list.kind === "markerless" && projectedRendering?.markerHidden === true) {
      Object.assign(counterInput, listRenderingAttrPatch(projectedRendering));
    }
    Object.assign(counterInput, Object.fromEntries(Object.entries(contentDerived).filter(([, value]) => value !== undefined)));
    if (counterInput._propertyChanges) {
      counterInput._propertyChanges = counterInput._propertyChanges.map((change) => {
        const previous = change.previousFormatting;
        if (!previous)
          return change;
        const previousSources = paragraphNumberingSourcesFromBoundary({
          numPr: previous.numPr,
          numPrFromStyle: previous.numPrFromStyle
        });
        const previousReference = effectiveParagraphNumberingReference(previousSources);
        const previousProjected = projectedListRendering(previous, previousReference?.numId ?? 1);
        const previousList = resolveParagraphList(previousSources, numbering, previousProjected);
        const previousFormatting = { ...previous };
        Object.assign(previousFormatting, CLEARED_LIST_RENDERING_ATTRS);
        if (previousList.kind === "marker" || previousList.kind === "markerless" && previousList.rendering !== undefined) {
          const rendering = previousList.rendering;
          if (rendering)
            Object.assign(previousFormatting, listRenderingAttrPatch(rendering));
        } else if (previousProjected?.markerHidden === true) {
          Object.assign(previousFormatting, listRenderingAttrPatch(previousProjected));
        }
        return { ...change, previousFormatting };
      });
    }
    const { counterAttrs, marker } = advanceVisibleListMarker(counterInput, streams);
    const projectedLabel = visibleLabel(counterAttrs, marker);
    if (readsProjectedStreams && projectedLabel !== undefined) {
      return {
        kind: "marker",
        label: projectedLabel,
        numbering: effective
      };
    }
    const countedSources = paragraphNumberingSourcesFromBoundary({
      numPr: counterAttrs.numPr,
      numPrFromStyle: counterAttrs.numPrFromStyle
    });
    const countedNumbering = effectiveParagraphNumberingReference(countedSources);
    const revisionSelectedRendering = counterInput._propertyChanges?.length && counterAttrs !== counterInput && numbering === null && countedNumbering !== undefined ? listRenderingFromAttrs({
      attrs: counterAttrs,
      numId: countedNumbering?.numId ?? 1
    }) : undefined;
    const revisionSelected = counterInput._propertyChanges?.length && counterAttrs !== counterInput && numbering === null;
    const countedList = resolveParagraphList(countedSources, numbering, revisionSelected ? revisionSelectedRendering : revisionSelectedRendering ?? projectedRendering);
    switch (countedList.kind) {
      case "none":
        return {
          kind: "none",
          label: undefined,
          numbering: undefined
        };
      case "markerless":
        return {
          kind: "markerless",
          label: undefined,
          numbering: countedList.source === "authored" ? countedList.reference : undefined
        };
      case "marker":
        return {
          kind: "marker",
          label: projectedLabel,
          numbering: countedList.source === "authored" ? countedList.reference : undefined
        };
      default: {
        const unhandled = countedList;
        return panic(`Unhandled paragraph list ${JSON.stringify(unhandled)}`);
      }
    }
  };
};
export {
  createListLabelCounter,
  listLabelAttrsFromRendering
};
