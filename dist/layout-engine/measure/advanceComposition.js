// src/layout-engine/measure/advanceComposition.ts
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
  applyComplexScriptFormatting,
  hasComplexScriptFormatting
} from "./complexScriptFormatting.js";
import { DEFAULT_FONT_SIZE } from "./measureHelpers.js";
import {
  SMALL_CAPS_SCALE,
  smallCapsMask,
  smallCapsSegments
} from "./smallCapsCasing.js";
var applyMeasurementTextTransform = (text, style) => style.textTransform === "uppercase" ? text.toLocaleUpperCase() : text;
var countCodePoints = (text) => [...text].length;
var scriptStyle = (style, script) => {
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
};
var glyphAdvanceStyle = (style) => {
  const result = {};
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
};
var needsPerScriptFonts = (style, text) => style.eastAsiaFontFamily !== undefined && hasEastAsiaSlotText(text, style.eastAsiaHint) || hasDistinctHAnsiFont(style) && hasHAnsiSlotText(text, { eastAsiaHint: style.eastAsiaHint }) || hasComplexScriptFormatting(style) && hasComplexScript(text);
var smallCapsGlyphWidth = (text, style, advanceOf) => {
  const segmentStyle = { ...style };
  delete segmentStyle.fontVariant;
  delete segmentStyle.letterSpacing;
  delete segmentStyle.horizontalScale;
  const smallSegmentStyle = {
    ...segmentStyle,
    fontSize: (segmentStyle.fontSize ?? DEFAULT_FONT_SIZE) * SMALL_CAPS_SCALE
  };
  let total = 0;
  for (const segment of smallCapsSegments(text)) {
    const activeStyle = segment.small ? smallSegmentStyle : segmentStyle;
    total += needsPerScriptFonts(activeStyle, segment.text) ? segmentByScript(segment.text, {
      eastAsiaHint: activeStyle.eastAsiaHint,
      hasHAnsiFont: hasDistinctHAnsiFont(activeStyle)
    }).reduce((sum, scriptSegment) => sum + advanceOf(scriptSegment.text, glyphAdvanceStyle(scriptStyle(activeStyle, scriptSegment.script))), 0) : advanceOf(segment.text, activeStyle);
  }
  return total;
};
var glyphWidthOf = ({
  source,
  style,
  transformed,
  letterSpacing,
  advanceOf
}) => {
  if (!source.forceComplexScript && style.fontVariant === "small-caps") {
    return smallCapsGlyphWidth(transformed, style, advanceOf);
  }
  if (!source.forceComplexScript && !letterSpacing && needsPerScriptFonts(style, transformed)) {
    return segmentByScript(transformed, {
      eastAsiaHint: style.eastAsiaHint,
      hasHAnsiFont: hasDistinctHAnsiFont(style)
    }).reduce((sum, segment) => sum + advanceOf(segment.text, glyphAdvanceStyle(scriptStyle(style, segment.script))), 0);
  }
  return advanceOf(transformed, style);
};
var composeTextWidth = ({
  text,
  style: source,
  advanceOf
}) => {
  if (!text) {
    return 0;
  }
  const style = source.forceComplexScript ? applyComplexScriptFormatting(source, source) : source;
  const transformed = applyMeasurementTextTransform(text, style);
  const letterSpacing = style.letterSpacing ?? 0;
  const horizontalScale = getHorizontalScaleFactor(style.horizontalScale);
  const glyphWidth = glyphWidthOf({
    source,
    style,
    transformed,
    letterSpacing,
    advanceOf
  });
  const codePoints = countCodePoints(transformed);
  const spaced = letterSpacing && codePoints > 1 ? glyphWidth + letterSpacing * (codePoints - 1) : glyphWidth;
  return spaced * horizontalScale;
};
var composeRunMeasurement = ({
  text,
  style: source,
  metrics,
  advanceOf,
  advancesOf
}) => {
  const style = source.forceComplexScript ? applyComplexScriptFormatting(source, source) : source;
  if (!text) {
    return { width: 0, charWidths: [], metrics };
  }
  const perScript = !style.letterSpacing;
  const letterSpacing = style.letterSpacing ?? 0;
  const scale = getHorizontalScaleFactor(style.horizontalScale);
  const charWidths = [];
  let totalWidth = 0;
  let offset = 0;
  const shaped = shapedAdvances({ text, style, advancesOf, perScript });
  let codePointIndex = 0;
  const smallCapsAt = style.fontVariant === "small-caps" ? smallCapsMask(text) : undefined;
  const classify = createScriptClassifier({
    eastAsiaHint: style.eastAsiaHint,
    hasHAnsiFont: hasDistinctHAnsiFont(style)
  });
  for (const char of text) {
    const cp = char.codePointAt(0);
    const isSmallCap = smallCapsAt?.[codePointIndex] ?? false;
    const scriptedStyle = perScript ? scriptStyle(style, classify(cp)) : style;
    const charStyle = isSmallCap ? {
      ...scriptedStyle,
      fontSize: (scriptedStyle.fontSize ?? DEFAULT_FONT_SIZE) * SMALL_CAPS_SCALE
    } : scriptedStyle;
    let charWidth = shaped.get(codePointIndex) ?? advanceOf(isSmallCap ? char.toLocaleUpperCase() : applyMeasurementTextTransform(char, style), charStyle);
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
  return { width: totalWidth, charWidths, metrics };
};
var shapedAdvances = ({
  text,
  style,
  advancesOf,
  perScript
}) => {
  const byIndex = new Map;
  if (advancesOf === undefined || !hasComplexScript(text)) {
    return byIndex;
  }
  const characters = [...text];
  const classify = createScriptClassifier();
  const scripts = characters.map((character) => classify(character.codePointAt(0)));
  const shapingStyle = perScript ? scriptStyle(style, SCRIPT_CLASS.complex) : style;
  let start = 0;
  while (start < characters.length) {
    if (scripts[start] !== SCRIPT_CLASS.complex) {
      start += 1;
      continue;
    }
    let end = start + 1;
    while (end < characters.length && scripts[end] === SCRIPT_CLASS.complex) {
      end += 1;
    }
    const segment = characters.slice(start, end).join("");
    const transformed = applyMeasurementTextTransform(segment, style);
    if (transformed === segment) {
      const advances = advancesOf(segment, shapingStyle);
      for (const [offset, advance] of advances.entries()) {
        byIndex.set(start + offset, advance);
      }
    }
    start = end;
  }
  return byIndex;
};
export {
  applyMeasurementTextTransform,
  composeRunMeasurement,
  composeTextWidth,
  glyphAdvanceStyle,
  scriptStyle
};
