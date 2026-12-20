// src/layout-engine/measure/measureHelpers.ts
import { documentFontFactsCacheIdentity } from "../../fonts/documentFontFacts.js";
import {
  parseFontFamilyList,
  resolveFontFamily
} from "../../utils/fontResolver.js";
import { DOCX_BOLD_FONT_WEIGHT } from "../../utils/fontWeights.js";
import {
  getHorizontalScaleFactor,
  normalizeHorizontalScalePercent
} from "../../utils/horizontalScale.js";
import { eastAsiaHintApplies } from "../../utils/scriptSegments.js";
import {
  FONT_KERNING_MODE,
  getFontKerningMode,
  getRunFontKerningMode
} from "./textMeasurementPolicy.js";
var TWIPS_PER_INCH = 1440;
var PX_PER_INCH = 96;
var TWIPS_PER_PX = TWIPS_PER_INCH / PX_PER_INCH;
var DEFAULT_FONT_SIZE = 11;
var DEFAULT_FONT_FAMILY = "Times New Roman";
function docxScriptFontSize(fontSize) {
  return Math.max(1, Math.floor(fontSize * 2 * 2 / 3)) / 2;
}
function capsStyleOf(run) {
  if (run.allCaps) {
    return { textTransform: "uppercase" };
  }
  if (run.smallCaps) {
    return { fontVariant: "small-caps" };
  }
  return {};
}
function buildRunFontStyle(run, fallbackFontFamily, fallbackFontSize) {
  const baseFontSize = run.fontSize ?? fallbackFontSize;
  const fontSize = run.superscript || run.subscript ? docxScriptFontSize(baseFontSize) : baseFontSize;
  const horizontalScale = normalizeHorizontalScalePercent(run.horizontalScale);
  return {
    fontFamily: run.fontFamily ?? fallbackFontFamily,
    ...run.automaticTextSpacing === undefined || run.rtl || run.bidiWrapper !== undefined || run.hidden || run.superscript || run.subscript || (run.positionPx ?? 0) !== 0 || run.footnoteRefId !== undefined || run.endnoteRefId !== undefined || run.templatePreview !== undefined ? {} : {
      automaticTextSpacing: {
        ...run.automaticTextSpacing,
        reverseFontFamily: run.fontFamily ?? null
      }
    },
    ...run.embeddedFontFamilyMap ? { embeddedFontFamilyMap: run.embeddedFontFamilyMap } : {},
    ...run.documentFontFacts ? { documentFontFacts: run.documentFontFacts } : {},
    ...run.alternateFontFamily !== undefined ? { alternateFontFamily: run.alternateFontFamily } : {},
    ...run.hAnsiFontFamily !== undefined ? { hAnsiFontFamily: run.hAnsiFontFamily } : {},
    ...run.hAnsiAlternateFontFamily !== undefined ? { hAnsiAlternateFontFamily: run.hAnsiAlternateFontFamily } : {},
    ...run.eastAsiaFontFamily !== undefined ? { eastAsiaFontFamily: run.eastAsiaFontFamily } : {},
    ...run.eastAsiaAlternateFontFamily !== undefined ? { eastAsiaAlternateFontFamily: run.eastAsiaAlternateFontFamily } : {},
    ...eastAsiaHintApplies(run) ? { eastAsiaHint: true } : {},
    ...run.complexScriptFontFamily !== undefined ? { complexScriptFontFamily: run.complexScriptFontFamily } : {},
    ...run.complexScriptAlternateFontFamily !== undefined ? {
      complexScriptAlternateFontFamily: run.complexScriptAlternateFontFamily
    } : {},
    ...run.complexScriptFontSize !== undefined ? { complexScriptFontSize: run.complexScriptFontSize } : {},
    ...run.complexScriptBold !== undefined ? { complexScriptBold: run.complexScriptBold } : {},
    ...run.complexScriptItalic !== undefined ? { complexScriptItalic: run.complexScriptItalic } : {},
    ...run.forceComplexScript !== undefined ? { forceComplexScript: run.forceComplexScript } : {},
    fontSize,
    ...run.bold !== undefined ? { bold: run.bold } : {},
    ...run.italic !== undefined ? { italic: run.italic } : {},
    ...run.letterSpacing !== undefined ? { letterSpacing: run.letterSpacing } : {},
    ...capsStyleOf(run),
    ...horizontalScale !== undefined ? { horizontalScale } : {},
    kerning: getRunFontKerningMode(run, fallbackFontSize) === FONT_KERNING_MODE.enabled
  };
}
var fontResolvedCache = new Map;
var embeddedFontResolvedCaches = new WeakMap;
function getResolvedData(fontFamily, options = {}) {
  const { alternateFontFamily, embeddedFontFamilyMap, documentFontFacts } = options;
  let cache = fontResolvedCache;
  if (embeddedFontFamilyMap) {
    const owned = embeddedFontResolvedCaches.get(embeddedFontFamilyMap);
    cache = owned ?? new Map;
    if (!owned)
      embeddedFontResolvedCaches.set(embeddedFontFamilyMap, cache);
  }
  const cacheKey = `${fontFamily}\x00${alternateFontFamily ?? ""}\x00${documentFontFactsCacheIdentity(documentFontFacts) ?? ""}`;
  let cached = cache.get(cacheKey);
  if (cached === undefined) {
    const resolved = resolveFontFamily(fontFamily, {
      alternateFontName: alternateFontFamily,
      embeddedFontFamilyMap,
      documentFontFacts
    });
    cached = {
      cssFallback: resolved.cssFallback,
      singleLineRatio: resolved.singleLineRatio
    };
    cache.set(cacheKey, cached);
    for (const family of parseFontFamilyList(resolved.cssFallback)) {
      layoutFontFamilies.add(normalizeFontFamilyName(family));
    }
  }
  return cached;
}
var layoutFontFamilies = new Set;
var normalizeFontFamilyName = (family) => family.trim().replace(/^(["'])(.*)\1$/u, "$2").toLowerCase();
function isLayoutFontFamily(family) {
  return layoutFontFamilies.has(normalizeFontFamilyName(family));
}
function clearFontResolvedCache() {
  lastMeasurementFont = undefined;
  fontResolvedCache.clear();
  embeddedFontResolvedCaches = new WeakMap;
}
function buildFontString(style) {
  return getMeasurementFont(style).font;
}
var lastMeasurementFont;
function getMeasurementFont(style) {
  const stack = getResolvedData(style.fontFamily ?? DEFAULT_FONT_FAMILY, style).cssFallback;
  const size = ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE);
  const bold = style.bold === true;
  const italic = style.italic === true;
  const horizontalScale = getHorizontalScaleFactor(style.horizontalScale);
  const fontKerning = getFontKerningMode(style);
  const previous = lastMeasurementFont;
  if (previous && previous.stack === stack && previous.size === size && previous.bold === bold && previous.italic === italic && previous.horizontalScale === horizontalScale && previous.fontKerning === fontKerning) {
    return previous;
  }
  const weight = bold ? `${DOCX_BOLD_FONT_WEIGHT} ` : "";
  const font = `${italic ? "italic " : ""}${weight}${size}px ${stack}`;
  const fontCacheKey = fontKerning === FONT_KERNING_MODE.enabled ? `${font}|kerning:normal|scale:${horizontalScale}` : `${font}|scale:${horizontalScale}`;
  lastMeasurementFont = {
    stack,
    size,
    bold,
    italic,
    horizontalScale,
    fontKerning,
    font,
    fontCacheKey
  };
  return lastMeasurementFont;
}
function findCharacterAtX(x, charWidths) {
  if (charWidths.length === 0) {
    return 0;
  }
  if (x <= 0) {
    return 0;
  }
  let accumulatedWidth = 0;
  for (let i = 0;i < charWidths.length; i++) {
    const charWidth = charWidths[i];
    const charMidpoint = accumulatedWidth + charWidth / 2;
    if (x <= charMidpoint) {
      return i;
    }
    accumulatedWidth += charWidth;
  }
  return charWidths.length;
}
function getXForCharacter(offset, charWidths) {
  if (offset <= 0 || charWidths.length === 0) {
    return 0;
  }
  const clampedOffset = Math.min(offset, charWidths.length);
  let x = 0;
  for (let i = 0;i < clampedOffset; i++) {
    x += charWidths[i];
  }
  return x;
}
function twipsToPx(twips) {
  return twips / TWIPS_PER_PX;
}
function pxToTwips(px) {
  return Math.round(px * TWIPS_PER_PX);
}
function ptToPx(pt) {
  return pt * PX_PER_INCH / 72;
}
function pxToPt(px) {
  return px * 72 / PX_PER_INCH;
}
function halfPtToPx(halfPt) {
  return ptToPx(halfPt / 2);
}
function pxToHalfPt(px) {
  return pxToPt(px) * 2;
}
export {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  buildFontString,
  buildRunFontStyle,
  clearFontResolvedCache,
  docxScriptFontSize,
  findCharacterAtX,
  getMeasurementFont,
  getResolvedData,
  getXForCharacter,
  halfPtToPx,
  isLayoutFontFamily,
  ptToPx,
  pxToHalfPt,
  pxToPt,
  pxToTwips,
  twipsToPx
};
