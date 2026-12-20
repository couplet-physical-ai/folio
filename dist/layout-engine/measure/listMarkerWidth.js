// src/layout-engine/measure/listMarkerWidth.ts
import { isOoxmlSymbolFont } from "../../utils/ooxmlSymbol.js";
import { hasCjk, hasComplexScript } from "../../utils/scriptSegments.js";
import {
  applyComplexScriptFormatting,
  hasComplexScriptFormatting
} from "./complexScriptFormatting.js";
import { DEFAULT_FONT_FAMILY, ptToPx } from "./measureHelpers.js";
import { measureTextWidth } from "./measureProvider.js";
var DEFAULT_FONT_SIZE = 11;
var DEFAULT_TAB_STOP_TWIPS = 720;
var TWIPS_TO_PX = 96 / 1440;
var SPACE_SUFFIX_EM = 569 / 2048;
function spaceSuffixWidth(style) {
  return SPACE_SUFFIX_EM * ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE);
}
function resolveListMarkerFont(block) {
  const attrs = block.attrs;
  const markerFormatting = attrs?.listMarkerFormatting;
  let fontFamily = attrs?.defaultFontFamily ?? DEFAULT_FONT_FAMILY;
  let alternateFontFamily = attrs?.defaultAlternateFontFamily;
  if (markerFormatting?.fontFamily !== undefined) {
    fontFamily = markerFormatting.fontFamily;
    alternateFontFamily = markerFormatting.alternateFontFamily;
  }
  const base = {
    ...attrs?.embeddedFontFamilyMap ? { embeddedFontFamilyMap: attrs.embeddedFontFamilyMap } : {},
    ...attrs?.documentFontFacts ? { documentFontFacts: attrs.documentFontFacts } : {},
    fontFamily,
    ...alternateFontFamily !== undefined ? { alternateFontFamily } : {},
    ...markerFormatting?.hAnsiFontFamily === undefined ? {} : { hAnsiFontFamily: markerFormatting.hAnsiFontFamily },
    ...markerFormatting?.hAnsiAlternateFontFamily === undefined ? {} : {
      hAnsiAlternateFontFamily: markerFormatting.hAnsiAlternateFontFamily
    },
    fontSize: markerFormatting?.fontSize ?? attrs?.defaultFontSize ?? DEFAULT_FONT_SIZE,
    ...markerFormatting?.bold !== undefined ? { bold: markerFormatting.bold } : {},
    ...markerFormatting?.italic !== undefined ? { italic: markerFormatting.italic } : {},
    ...markerFormatting?.rtl !== undefined ? { rtl: markerFormatting.rtl } : {},
    ...markerFormatting?.color !== undefined ? { color: markerFormatting.color } : {}
  };
  const marker = attrs?.listMarker ?? "";
  if (markerFormatting && hasComplexScriptFormatting(markerFormatting) && (markerFormatting.forceComplexScript || hasComplexScript(marker) || markerFormatting.rtl === true && !isOoxmlSymbolFont(base.fontFamily))) {
    const result = applyComplexScriptFormatting(base, markerFormatting);
    if (markerFormatting.complexScriptFontFamily !== undefined) {
      delete result.hAnsiFontFamily;
      delete result.hAnsiAlternateFontFamily;
    }
    return result;
  }
  if (markerFormatting?.eastAsiaFontFamily && hasCjk(marker)) {
    const result = { ...base, fontFamily: markerFormatting.eastAsiaFontFamily };
    delete result.alternateFontFamily;
    if (markerFormatting.eastAsiaAlternateFontFamily !== undefined) {
      result.alternateFontFamily = markerFormatting.eastAsiaAlternateFontFamily;
    }
    return result;
  }
  return base;
}
function getListMarkerInlineWidth(block) {
  const attrs = block.attrs;
  if (attrs?.listMarker == null || attrs.listMarkerHidden) {
    return 0;
  }
  const style = resolveListMarkerFont(block);
  const naturalWidth = measureTextWidth(attrs.listMarker, style);
  const markerEndOffset = getMarkerEndOffset(naturalWidth, attrs.listMarkerAlignment);
  const suffix = attrs.listMarkerSuffix ?? "tab";
  const hanging = attrs.indent?.hanging ?? 0;
  if (suffix === "nothing") {
    return Math.max(hanging, markerEndOffset);
  }
  if (suffix === "space") {
    return Math.max(hanging, markerEndOffset + spaceSuffixWidth(style));
  }
  const indent = attrs.indent;
  const indentLeft = indent?.left ?? 0;
  const firstLine = indent?.firstLine ?? 0;
  const markerStartPx = hanging > 0 ? indentLeft - hanging : indentLeft + firstLine;
  const minBodyStart = markerStartPx + markerEndOffset;
  const customTabs = (attrs.tabs ?? []).filter((t) => t.val !== "clear" && t.val !== "bar").map((t) => t.pos * TWIPS_TO_PX).sort((a, b) => a - b);
  if (hanging > 0 && minBodyStart <= indentLeft) {
    const firstCustomStop = customTabs.find((px) => px >= minBodyStart);
    const useCustomStop = firstCustomStop !== undefined && (firstCustomStop < indentLeft || attrs.listNumberingTabIgnoresIndent === true);
    return (useCustomStop ? firstCustomStop : indentLeft) - markerStartPx;
  }
  const searchStart = hanging > 0 ? Math.max(minBodyStart, indentLeft) : minBodyStart;
  const emptyMarkerTab = naturalWidth === 0 && markerEndOffset === 0;
  const firstCustomPast = customTabs.find((px) => emptyMarkerTab ? px > searchStart : px >= searchStart);
  const defaultTabStopTwips = attrs.defaultTabStopTwips ?? DEFAULT_TAB_STOP_TWIPS;
  const defaultTabStopPx = defaultTabStopTwips * TWIPS_TO_PX;
  const firstGridPast = defaultTabStopPx > 0 ? (emptyMarkerTab ? Math.floor(searchStart / defaultTabStopPx) + 1 : Math.ceil(searchStart / defaultTabStopPx)) * defaultTabStopPx : undefined;
  let bodyStart;
  if (firstCustomPast !== undefined && firstGridPast !== undefined) {
    bodyStart = Math.min(firstCustomPast, firstGridPast);
  } else {
    bodyStart = firstCustomPast ?? firstGridPast;
  }
  if (bodyStart === undefined) {
    return naturalWidth + ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE) * 0.5;
  }
  return bodyStart - markerStartPx;
}
function getListMarkerVisualOffset(block) {
  const attrs = block.attrs;
  if (!attrs?.listMarker || attrs.listMarkerHidden) {
    return 0;
  }
  const naturalWidth = measureTextWidth(attrs.listMarker, resolveListMarkerFont(block));
  if (attrs.listMarkerAlignment === "right") {
    return -naturalWidth;
  }
  if (attrs.listMarkerAlignment === "center") {
    return -naturalWidth / 2;
  }
  return 0;
}
var getMarkerEndOffset = (naturalWidth, alignment) => {
  if (alignment === "right") {
    return 0;
  }
  if (alignment === "center") {
    return naturalWidth / 2;
  }
  return naturalWidth;
};
export {
  DEFAULT_TAB_STOP_TWIPS,
  getListMarkerInlineWidth,
  getListMarkerVisualOffset,
  resolveListMarkerFont
};
