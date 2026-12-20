// src/prosemirror/listMarker.ts
import {
  bulletMarkerFontName,
  convertBulletToUnicode
} from "../docx/bulletMarkers.js";
import {
  resolveListTemplate as resolveListTemplate2,
  resolveListTemplateWithComponents
} from "../docx/listTemplate.js";
import { resolveListTemplate } from "../docx/listTemplate.js";
import {
  paragraphNumberingLevel,
  paragraphNumberingReferenceId
} from "../docx/numberingReference.js";
import { formatOoxmlCounter } from "../docx/ooxmlCounterFormatter.js";
import {
  hasListRendering
} from "./listRenderingAttrs.js";
import { LIST_RENDERING_ATTR_KEYS } from "./listRenderingAttrs.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
var MAX_LIST_LEVEL = 8;
var CLEARED_LIST_RENDERING_ATTRS = Object.freeze({
  listIsBullet: null,
  listIsLegal: null,
  listNumFmt: null,
  listMarker: null,
  listMarkerTemplate: null,
  listMarkerHidden: null,
  listMarkerFormatting: null,
  listMarkerAlignment: null,
  listMarkerSuffix: null,
  listMarkerAllCaps: null,
  listImplicitChildLevelAdvances: null,
  listFoldedMarkerSuffix: null,
  listMarkerSecondSlotOffsetTwips: null,
  listLevelNumFmts: null,
  listLevelStarts: null,
  listLevelTabs: null,
  listAbstractNumId: null,
  listStartOverride: null
});
function createListCounterState() {
  return {
    counters: new Map,
    abstractCounters: new Map,
    seenLevels: new Set
  };
}
function cloneListCounterState(state) {
  const clonedArrays = new Map;
  const cloneCounters = (source) => {
    const existing = clonedArrays.get(source);
    if (existing)
      return existing;
    const cloned = [...source];
    clonedArrays.set(source, cloned);
    return cloned;
  };
  const counters = new Map;
  for (const [numId, values] of state.counters) {
    counters.set(numId, cloneCounters(values));
  }
  const abstractCounters = new Map;
  for (const [abstractNumId, values] of state.abstractCounters) {
    abstractCounters.set(abstractNumId, cloneCounters(values));
  }
  return {
    counters,
    abstractCounters,
    seenLevels: new Set(state.seenLevels),
    ...state.lastAdvancedNumId !== undefined ? { lastAdvancedNumId: state.lastAdvancedNumId } : {}
  };
}
function previousListAttrs(attrs) {
  const change = attrs._propertyChanges?.at(0);
  if (!change)
    return null;
  const previous = change.previousFormatting ?? {};
  return {
    ...previous.numPr == null ? {} : { numPr: previous.numPr },
    ...previous.numPrFromStyle == null ? {} : { numPrFromStyle: previous.numPrFromStyle },
    ...previous.listIsBullet !== undefined ? { listIsBullet: previous.listIsBullet } : {},
    ...previous.listIsLegal !== undefined ? { listIsLegal: previous.listIsLegal } : {},
    ...previous.listNumFmt !== undefined ? { listNumFmt: previous.listNumFmt } : {},
    ...previous.listMarker !== undefined ? { listMarker: previous.listMarker } : {},
    ...previous.listMarkerTemplate !== undefined ? { listMarkerTemplate: previous.listMarkerTemplate } : {},
    ...previous.listFoldedMarkerSuffix !== undefined ? { listFoldedMarkerSuffix: previous.listFoldedMarkerSuffix } : {},
    ...previous.listMarkerHidden !== undefined ? { listMarkerHidden: previous.listMarkerHidden } : {},
    ...previous.listMarkerFormatting !== undefined ? { listMarkerFormatting: previous.listMarkerFormatting } : {},
    ...previous.listMarkerAlignment !== undefined ? { listMarkerAlignment: previous.listMarkerAlignment } : {},
    ...previous.listMarkerSuffix !== undefined ? { listMarkerSuffix: previous.listMarkerSuffix } : {},
    ...previous.listMarkerAllCaps !== undefined ? { listMarkerAllCaps: previous.listMarkerAllCaps } : {},
    ...previous.listImplicitChildLevelAdvances !== undefined ? {
      listImplicitChildLevelAdvances: previous.listImplicitChildLevelAdvances
    } : {},
    ...previous.listMarkerSecondSlotOffsetTwips !== undefined ? {
      listMarkerSecondSlotOffsetTwips: previous.listMarkerSecondSlotOffsetTwips
    } : {},
    ...previous.listLevelNumFmts !== undefined ? { listLevelNumFmts: previous.listLevelNumFmts } : {},
    ...previous.listLevelStarts !== undefined ? { listLevelStarts: previous.listLevelStarts } : {},
    ...previous.listLevelTabs !== undefined ? { listLevelTabs: previous.listLevelTabs } : {},
    ...previous.listAbstractNumId !== undefined ? { listAbstractNumId: previous.listAbstractNumId } : {},
    ...previous.listStartOverride !== undefined ? { listStartOverride: previous.listStartOverride } : {}
  };
}
function advanceVisibleListMarker(attrs, streams) {
  const advances = [];
  const advance = (counterAttrs, stream) => {
    const counterState = streams[stream];
    const advanced = {
      marker: advanceListMarker(counterAttrs, counterState),
      counterAttrs,
      counterState,
      stream
    };
    advances.push(advanced);
    return advanced;
  };
  const previous = previousListAttrs(attrs);
  if (attrs.pPrMark?.kind === "del") {
    const visible = advance(previous ?? attrs, "original");
    return { ...visible, advances };
  }
  const final = advance(attrs, "final");
  const original = attrs.pPrMark?.kind === "ins" ? undefined : advance(previous ?? attrs, "original");
  const levelOnlyResolves = attrs.numPr?.kind !== "levelOnly" || effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })).kind === "reference";
  const previousNumbering = previous === null ? undefined : effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: previous.numPr,
    numPrFromStyle: previous.numPrFromStyle
  }));
  const keepsOriginalMarker = previous?.numPr?.kind === "reference" || attrs._propertyChanges?.at(0)?.resolvesWith !== undefined && previousNumbering?.kind === "reference";
  const visible = attrs.numPr?.kind !== "none" && levelOnlyResolves && final.marker === null && original && original.marker !== null && keepsOriginalMarker ? original : final;
  return { ...visible, advances };
}
function formatCounter(value, format) {
  return formatOoxmlCounter(value, format);
}
function getLastListCounters(state) {
  return state.lastAdvancedNumId === undefined ? undefined : state.counters.get(state.lastAdvancedNumId);
}
function formatNumberedMarker(counters, level) {
  const parts = [];
  for (let index = 0;index <= level; index += 1) {
    const value = counters[index] ?? 0;
    if (!Number.isFinite(value) || value <= 0) {
      break;
    }
    parts.push(value);
  }
  return parts.length === 0 ? "1." : `${parts.join(".")}.`;
}
function advanceListMarker(attrs, state) {
  const renders = hasListRendering(attrs);
  if (!renders && (attrs.listNumFmt !== "none" || attrs.listIsBullet)) {
    return null;
  }
  const markerTemplate = attrs.listMarkerTemplate ?? attrs.listMarker;
  const foldedMarkerSuffix = attrs.listFoldedMarkerSuffix ?? undefined;
  const effectiveNumbering = effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  const level = paragraphNumberingLevel(effectiveNumbering) ?? 0;
  if (!Number.isInteger(level) || level < 0 || level > MAX_LIST_LEVEL) {
    return null;
  }
  const numId = paragraphNumberingReferenceId(effectiveNumbering);
  if (numId === undefined) {
    if (!renders)
      return null;
    let marker = null;
    if (markerTemplate?.includes("%") && !attrs.listIsBullet) {
      const counters = getLastListCounters(state);
      if (counters) {
        marker = resolveListTemplate({
          template: markerTemplate,
          counters,
          levelFormats: attrs.listLevelNumFmts,
          forceDecimal: attrs.listIsLegal
        });
      }
    }
    return marker;
  }
  if (attrs.listIsBullet) {
    if (foldedMarkerSuffix !== undefined && attrs.listMarkerTemplate == null) {
      return attrs.listMarker ?? null;
    }
    const marker = convertBulletToUnicode(attrs.listMarkerTemplate ?? attrs.listMarker ?? "", bulletMarkerFontName(attrs.listMarkerFormatting));
    return foldedMarkerSuffix === undefined ? marker : `${marker}	${foldedMarkerSuffix}`;
  }
  const abstractNumId = attrs.listAbstractNumId;
  const counters = (abstractNumId === undefined ? undefined : state.abstractCounters.get(abstractNumId)) ?? state.counters.get(numId) ?? Array.from({ length: 9 }, () => Number.NaN);
  for (let index = 0;index < level; index += 1) {
    if (!Number.isFinite(counters[index])) {
      counters[index] = attrs.listLevelStarts?.[index] ?? 1;
    }
  }
  const seenKey = `${numId}:${level}`;
  const firstEncounter = !state.seenLevels.has(seenKey);
  if (firstEncounter) {
    state.seenLevels.add(seenKey);
    if (attrs.listStartOverride != null) {
      counters[level] = attrs.listStartOverride - 1;
    }
  }
  if (!Number.isFinite(counters[level])) {
    counters[level] = (attrs.listLevelStarts?.[level] ?? 1) - 1;
  }
  counters[level] = (counters[level] ?? 0) + 1;
  for (let index = level + 1;index < counters.length; index += 1) {
    counters[index] = Number.NaN;
  }
  const childAdvances = attrs.listImplicitChildLevelAdvances ?? 0;
  if (childAdvances > 0 && level + 1 < counters.length) {
    const childCounter = counters[level + 1];
    counters[level + 1] = (childCounter === undefined || !Number.isFinite(childCounter) ? 0 : childCounter) + childAdvances;
  }
  state.counters.set(numId, counters);
  state.lastAdvancedNumId = numId;
  if (abstractNumId !== undefined) {
    state.abstractCounters.set(abstractNumId, counters);
  }
  if (!renders)
    return null;
  const levelFormats = attrs.listLevelNumFmts ?? (attrs.listNumFmt ? [attrs.listNumFmt] : undefined);
  if (markerTemplate?.includes("%") && (foldedMarkerSuffix === undefined || attrs.listMarkerTemplate != null)) {
    const marker = resolveListTemplate({
      template: markerTemplate,
      counters,
      levelFormats,
      forceDecimal: attrs.listIsLegal
    });
    return foldedMarkerSuffix === undefined ? marker : `${marker}	${foldedMarkerSuffix}`;
  }
  if (foldedMarkerSuffix !== undefined && attrs.listMarkerTemplate != null) {
    return `${attrs.listMarkerTemplate}	${foldedMarkerSuffix}`;
  }
  if (attrs.listMarker) {
    return attrs.listMarker;
  }
  if (markerTemplate === "" || attrs.listMarker === "") {
    return "";
  }
  const levelFormat = levelFormats?.[level] ?? attrs.listNumFmt;
  if (levelFormat === "none")
    return "";
  return formatNumberedMarker(counters, level);
}
export {
  CLEARED_LIST_RENDERING_ATTRS,
  LIST_RENDERING_ATTR_KEYS,
  MAX_LIST_LEVEL,
  advanceListMarker,
  advanceVisibleListMarker,
  cloneListCounterState,
  createListCounterState,
  formatCounter,
  resolveListTemplate2 as resolveListTemplate,
  resolveListTemplateWithComponents
};
