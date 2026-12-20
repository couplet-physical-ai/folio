// src/layout-engine/measure/measureContainer.ts
import { panic } from "better-result";
import { getHorizontalScaleFactor } from "../../utils/horizontalScale.js";
import {
  createScriptClassifier,
  hasComplexScript,
  hasDistinctHAnsiFont,
  hasEastAsiaSlotText,
  hasHAnsiSlotText,
  SCRIPT_CLASS,
  segmentByScript
} from "../../utils/scriptSegments.js";
import {
  getCachedFontMetrics,
  getCachedTextWidth,
  setCachedFontMetrics,
  setCachedTextWidth
} from "./cache.js";
import {
  applyComplexScriptFormatting,
  hasComplexScriptFormatting
} from "./complexScriptFormatting.js";
import {
  buildFontString,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getMeasurementFont,
  getResolvedData,
  ptToPx
} from "./measureHelpers.js";
import { setMeasureProvider } from "./measureProvider.js";
import { canPrefetchMeasurement, prefetchMeasurement } from "./measureWorker.js";
import { countCodePoints } from "./measureWorkerProtocol.js";
import {
  SMALL_CAPS_SCALE,
  smallCapsMask,
  smallCapsSegments
} from "./smallCapsCasing.js";
import { getFontKerningMode } from "./textMeasurementPolicy.js";
var DEFAULT_LINE_HEIGHT_MULTIPLIER = 1;
var DEFAULT_ASCENT_RATIO = 0.8;
var DEFAULT_DESCENT_RATIO = 0.2;
var canvasContext = null;
function getCanvasContext() {
  if (!canvasContext) {
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    if (!canvas) {
      panic("Canvas not available. Ensure this runs in a DOM environment.");
    }
    canvasContext = canvas.getContext("2d");
    if (!canvasContext) {
      panic("Failed to get 2D context from canvas");
    }
  }
  return canvasContext;
}
function resetCanvasContext() {
  canvasContext = null;
}
function canvasGetFontMetrics(style) {
  const fontSize = style.fontSize ?? DEFAULT_FONT_SIZE;
  const fontFamily = style.fontFamily ?? DEFAULT_FONT_FAMILY;
  const bold = style.bold ?? false;
  const italic = style.italic ?? false;
  const fontVariant = style.fontVariant;
  const fontCacheFamily = getResolvedData(fontFamily, style).cssFallback;
  const cached = getCachedFontMetrics(fontCacheFamily, fontSize, bold, italic, fontVariant);
  if (cached !== undefined) {
    return {
      fontSize,
      ascent: cached.ascent,
      descent: cached.descent,
      fontBoxAscent: cached.fontBoxAscent,
      fontBoxDescent: cached.fontBoxDescent,
      lineHeight: cached.lineHeight,
      fontFamily,
      singleLineRatio: cached.singleLineRatio
    };
  }
  const fontSizePx = ptToPx(fontSize);
  let ascent = fontSizePx * DEFAULT_ASCENT_RATIO;
  let descent = fontSizePx * DEFAULT_DESCENT_RATIO;
  let fontBoxAscent = ascent;
  let fontBoxDescent = descent;
  let lineHeight = fontSizePx * DEFAULT_LINE_HEIGHT_MULTIPLIER;
  try {
    const ctx = getCanvasContext();
    ctx.font = buildFontString(style);
    ctx.fontKerning = getFontKerningMode(style);
    const metrics = ctx.measureText("Hg");
    if (typeof metrics.actualBoundingBoxAscent === "number" && typeof metrics.actualBoundingBoxDescent === "number") {
      ascent = metrics.actualBoundingBoxAscent;
      descent = metrics.actualBoundingBoxDescent;
    }
    if (typeof metrics.fontBoundingBoxAscent === "number" && typeof metrics.fontBoundingBoxDescent === "number") {
      fontBoxAscent = metrics.fontBoundingBoxAscent;
      fontBoxDescent = metrics.fontBoundingBoxDescent;
    } else {
      fontBoxAscent = ascent;
      fontBoxDescent = descent;
    }
  } catch {}
  lineHeight = Math.max(lineHeight, ascent + descent);
  const singleLineRatio = getResolvedData(fontFamily, style).singleLineRatio;
  const result = {
    fontSize,
    ascent,
    descent,
    fontBoxAscent,
    fontBoxDescent,
    lineHeight,
    fontFamily,
    singleLineRatio
  };
  setCachedFontMetrics(fontCacheFamily, fontSize, bold, italic, result, fontVariant);
  return result;
}
function canvasMeasureTextWidth(text, sourceStyle) {
  if (!text) {
    return 0;
  }
  const style = sourceStyle.forceComplexScript ? applyComplexScriptFormatting(sourceStyle, sourceStyle) : sourceStyle;
  const measuredText = applyTextTransform(text, style);
  if (!sourceStyle.forceComplexScript && style.fontVariant === "small-caps") {
    return measureSmallCapsWidth(measuredText, style);
  }
  if (!sourceStyle.forceComplexScript && !style.letterSpacing && needsPerScriptFonts(style, measuredText)) {
    return measureMixedScriptWidth(measuredText, style);
  }
  const { font, fontCacheKey, horizontalScale, fontKerning } = getMeasurementFont(style);
  const letterSpacing = style.letterSpacing ?? 0;
  const cached = getCachedTextWidth(measuredText, fontCacheKey, letterSpacing);
  if (cached !== undefined) {
    return cached;
  }
  const ctx = getCanvasContext();
  ctx.font = font;
  ctx.fontKerning = fontKerning;
  const metrics = ctx.measureText(measuredText);
  let width = metrics.width;
  if (letterSpacing) {
    const codePoints = countCodePoints(measuredText);
    if (codePoints > 1) {
      width += letterSpacing * (codePoints - 1);
    }
  }
  const scaledWidth = width * horizontalScale;
  setCachedTextWidth(measuredText, fontCacheKey, letterSpacing, scaledWidth);
  if (!canPrefetchMeasurement()) {
    return scaledWidth;
  }
  const fontFingerprintText = measuredText;
  const fontFingerprintWidth = metrics.width;
  prefetchMeasurement({
    text: measuredText,
    font,
    letterSpacing,
    horizontalScale,
    fontCacheKey,
    fontFingerprintText,
    fontFingerprintWidth,
    fontKerning
  });
  return scaledWidth;
}
function glyphAdvanceStyle(style) {
  const result = {
    ...style.embeddedFontFamilyMap ? { embeddedFontFamilyMap: style.embeddedFontFamilyMap } : {},
    ...style.documentFontFacts ? { documentFontFacts: style.documentFontFacts } : {}
  };
  if (style.fontFamily !== undefined) {
    result.fontFamily = style.fontFamily;
  }
  if (style.alternateFontFamily !== undefined) {
    result.alternateFontFamily = style.alternateFontFamily;
  }
  if (style.fontSize !== undefined) {
    result.fontSize = style.fontSize;
  }
  if (style.bold !== undefined) {
    result.bold = style.bold;
  }
  if (style.italic !== undefined) {
    result.italic = style.italic;
  }
  if (style.fontVariant !== undefined) {
    result.fontVariant = style.fontVariant;
  }
  if (style.kerning !== undefined) {
    result.kerning = style.kerning;
  }
  return result;
}
function needsPerScriptFonts(style, measuredText) {
  if (style.eastAsiaFontFamily && hasEastAsiaSlotText(measuredText, style.eastAsiaHint)) {
    return true;
  }
  if (hasDistinctHAnsiFont(style) && hasHAnsiSlotText(measuredText, { eastAsiaHint: style.eastAsiaHint })) {
    return true;
  }
  return hasComplexScriptFormatting(style) && hasComplexScript(measuredText);
}
function scriptStyle(style, script) {
  if (script === SCRIPT_CLASS.eastAsia) {
    if (style.eastAsiaFontFamily === undefined) {
      return style;
    }
    const result = { ...style, fontFamily: style.eastAsiaFontFamily };
    delete result.alternateFontFamily;
    if (style.eastAsiaAlternateFontFamily !== undefined) {
      result.alternateFontFamily = style.eastAsiaAlternateFontFamily;
    }
    return result;
  }
  if (script === SCRIPT_CLASS.hAnsi) {
    if (style.hAnsiFontFamily === undefined)
      return style;
    const result = { ...style, fontFamily: style.hAnsiFontFamily };
    delete result.alternateFontFamily;
    if (style.hAnsiAlternateFontFamily !== undefined) {
      result.alternateFontFamily = style.hAnsiAlternateFontFamily;
    }
    return result;
  }
  if (script === SCRIPT_CLASS.complex) {
    return applyComplexScriptFormatting(style, style);
  }
  return style;
}
function measureMixedScriptWidth(measuredText, style) {
  const letterSpacing = style.letterSpacing ?? 0;
  const horizontalScale = getHorizontalScaleFactor(style.horizontalScale);
  let glyphWidth = 0;
  for (const segment of segmentByScript(measuredText, {
    eastAsiaHint: style.eastAsiaHint,
    hasHAnsiFont: hasDistinctHAnsiFont(style)
  })) {
    glyphWidth += canvasMeasureTextWidth(segment.text, glyphAdvanceStyle(scriptStyle(style, segment.script)));
  }
  let width = glyphWidth;
  if (letterSpacing) {
    const codePoints = countCodePoints(measuredText);
    if (codePoints > 1) {
      width += letterSpacing * (codePoints - 1);
    }
  }
  return width * horizontalScale;
}
function measureSmallCapsWidth(measuredText, style) {
  const letterSpacing = style.letterSpacing ?? 0;
  const horizontalScale = getHorizontalScaleFactor(style.horizontalScale);
  const segmentStyle = { ...style };
  delete segmentStyle.fontVariant;
  delete segmentStyle.letterSpacing;
  delete segmentStyle.horizontalScale;
  const smallSegmentStyle = {
    ...segmentStyle,
    fontSize: (segmentStyle.fontSize ?? DEFAULT_FONT_SIZE) * SMALL_CAPS_SCALE
  };
  let glyphWidth = 0;
  for (const segment of smallCapsSegments(measuredText)) {
    glyphWidth += canvasMeasureTextWidth(segment.text, segment.small ? smallSegmentStyle : segmentStyle);
  }
  let width = glyphWidth;
  if (letterSpacing) {
    const codePoints = countCodePoints(measuredText);
    if (codePoints > 1) {
      width += letterSpacing * (codePoints - 1);
    }
  }
  return width * horizontalScale;
}
function canvasMeasureText(text, style) {
  const width = canvasMeasureTextWidth(text, style);
  const metrics = canvasGetFontMetrics(style);
  return {
    width,
    height: metrics.ascent + metrics.descent,
    ascent: metrics.ascent,
    descent: metrics.descent
  };
}
function canvasMeasureRun(text, sourceStyle) {
  const style = sourceStyle.forceComplexScript ? applyComplexScriptFormatting(sourceStyle, sourceStyle) : sourceStyle;
  const metrics = canvasGetFontMetrics(style);
  if (!text) {
    return {
      width: 0,
      charWidths: [],
      metrics
    };
  }
  const ctx = getCanvasContext();
  const baseFont = buildFontString(style);
  ctx.font = baseFont;
  ctx.fontKerning = style.kerning ? "normal" : "none";
  const eastAsiaFont = style.eastAsiaFontFamily !== undefined && !style.letterSpacing ? buildFontString({
    ...style,
    fontFamily: style.eastAsiaFontFamily,
    ...style.eastAsiaAlternateFontFamily !== undefined ? { alternateFontFamily: style.eastAsiaAlternateFontFamily } : {}
  }) : undefined;
  const complexScriptFont = hasComplexScriptFormatting(style) && !style.letterSpacing ? buildFontString(scriptStyle(style, SCRIPT_CLASS.complex)) : undefined;
  const hAnsiFont = hasDistinctHAnsiFont(style) && !style.forceComplexScript && !style.letterSpacing ? buildFontString(scriptStyle(style, SCRIPT_CLASS.hAnsi)) : undefined;
  const smallCapsFont = style.fontVariant === "small-caps" ? buildFontString({
    ...style,
    fontSize: (style.fontSize ?? DEFAULT_FONT_SIZE) * SMALL_CAPS_SCALE
  }) : undefined;
  const letterSpacing = style.letterSpacing ?? 0;
  const scale = getHorizontalScaleFactor(style.horizontalScale);
  const charWidths = [];
  let totalWidth = 0;
  const smallCapsAt = smallCapsFont !== undefined ? smallCapsMask(text) : undefined;
  const perScriptFonts = eastAsiaFont !== undefined || complexScriptFont !== undefined || hAnsiFont !== undefined;
  const classify = createScriptClassifier({
    eastAsiaHint: style.eastAsiaHint,
    hasHAnsiFont: hasDistinctHAnsiFont(style) && !style.forceComplexScript
  });
  let offset = 0;
  let codePointIndex = 0;
  for (const char of text) {
    const cp = char.codePointAt(0);
    const isSmallCap = smallCapsAt?.[codePointIndex] ?? false;
    const measured = isSmallCap ? char.toLocaleUpperCase() : applyTextTransform(char, style);
    const script = perScriptFonts ? classify(cp) : undefined;
    if (isSmallCap && smallCapsFont !== undefined) {
      ctx.font = smallCapsFont;
    } else if (script !== undefined) {
      ctx.font = (script === SCRIPT_CLASS.eastAsia ? eastAsiaFont : undefined) ?? (script === SCRIPT_CLASS.hAnsi ? hAnsiFont : undefined) ?? (script === SCRIPT_CLASS.complex ? complexScriptFont : undefined) ?? baseFont;
    } else if (smallCapsFont !== undefined) {
      ctx.font = baseFont;
    }
    let charWidth = ctx.measureText(measured).width;
    if (letterSpacing && offset + char.length < text.length) {
      charWidth += letterSpacing;
    }
    charWidth *= scale;
    charWidths.push(charWidth);
    if (char.length === 2) {
      charWidths.push(0);
    }
    totalWidth += charWidth;
    offset += char.length;
    codePointIndex += 1;
  }
  return {
    width: totalWidth,
    charWidths,
    metrics
  };
}
var canvasMeasureProvider = {
  getFontMetrics: canvasGetFontMetrics,
  measureTextWidth: canvasMeasureTextWidth,
  measureText: canvasMeasureText,
  measureRun: canvasMeasureRun
};
var installCanvasMeasureProvider = () => {
  setMeasureProvider(canvasMeasureProvider);
};
function applyTextTransform(text, style) {
  if (style.textTransform === "uppercase") {
    return text.toLocaleUpperCase();
  }
  return text;
}
export {
  canvasMeasureProvider,
  getCanvasContext,
  installCanvasMeasureProvider,
  resetCanvasContext
};
