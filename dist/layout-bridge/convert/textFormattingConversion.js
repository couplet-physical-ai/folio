// src/layout-bridge/convert/textFormattingConversion.ts
import {
  getFontAlternate
} from "../../fonts/fontAlternates.js";
import { resolveColor, resolveHighlightToCss } from "../../utils/colorResolver.js";
import { resolveThemeFont } from "../../utils/fontResolver.js";
import { resolveTextScalePercent } from "../../utils/horizontalScale.js";
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
import { halfPointsToPixels, halfPointsToPoints } from "../../utils/units.js";
import { twipsToPixels } from "./flowConversionShared.js";
var resolveWesternThemeFont = (fontFamily, theme) => {
  const themeRef = fontFamily.asciiTheme ?? fontFamily.hAnsiTheme;
  const themedFont = themeRef ? resolveThemeFont(themeRef, theme?.fontScheme) : null;
  return themedFont ?? fontFamily.ascii ?? fontFamily.hAnsi ?? undefined;
};
var resolveHAnsiThemeFont = (fontFamily, theme) => {
  const themedFont = fontFamily.hAnsiTheme ? resolveThemeFont(fontFamily.hAnsiTheme, theme?.fontScheme) : null;
  return themedFont ?? fontFamily.hAnsi ?? undefined;
};
var resolveComplexScriptThemeFont = (fontFamily, theme) => {
  const themedFont = fontFamily.csTheme ? resolveThemeFont(fontFamily.csTheme, theme?.fontScheme) : null;
  return themedFont ?? fontFamily.cs ?? undefined;
};
var resolveEastAsiaThemeFont = (fontFamily, theme) => {
  const themedFont = fontFamily.eastAsiaTheme ? resolveThemeFont(fontFamily.eastAsiaTheme, theme?.fontScheme) : null;
  return themedFont ?? fontFamily.eastAsia ?? undefined;
};
function isAutomaticTextColorValue(color) {
  const rgb = color.rgb?.trim().toLowerCase();
  return color.auto === true || rgb === "auto" || !rgb && !color.themeColor;
}
function textFormattingToRunFormatting(defaultTextFormatting, theme, fontAlternates) {
  if (!defaultTextFormatting) {
    return {};
  }
  const result = {};
  const fontFamily = defaultTextFormatting.fontFamily ? resolveWesternThemeFont(defaultTextFormatting.fontFamily, theme) : undefined;
  if (fontFamily) {
    result.fontFamily = fontFamily;
    const alternate = getFontAlternate(fontFamily, fontAlternates);
    if (alternate) {
      result.alternateFontFamily = alternate;
    }
  }
  const hAnsiFontFamily = defaultTextFormatting.fontFamily ? resolveHAnsiThemeFont(defaultTextFormatting.fontFamily, theme) : undefined;
  if (hAnsiFontFamily) {
    result.hAnsiFontFamily = hAnsiFontFamily;
    const alternate = getFontAlternate(hAnsiFontFamily, fontAlternates);
    if (alternate)
      result.hAnsiAlternateFontFamily = alternate;
  }
  const eastAsiaFontFamily = defaultTextFormatting.fontFamily ? resolveEastAsiaThemeFont(defaultTextFormatting.fontFamily, theme) : undefined;
  if (eastAsiaFontFamily) {
    result.eastAsiaFontFamily = eastAsiaFontFamily;
    const alternate = getFontAlternate(eastAsiaFontFamily, fontAlternates);
    if (alternate) {
      result.eastAsiaAlternateFontFamily = alternate;
    }
  }
  if (defaultTextFormatting.fontFamily?.hint) {
    result.eastAsiaHint = defaultTextFormatting.fontFamily.hint === "eastAsia";
  }
  const complexScriptFontFamily = defaultTextFormatting.fontFamily ? resolveComplexScriptThemeFont(defaultTextFormatting.fontFamily, theme) : undefined;
  if (complexScriptFontFamily) {
    result.complexScriptFontFamily = complexScriptFontFamily;
    const alternate = getFontAlternate(complexScriptFontFamily, fontAlternates);
    if (alternate) {
      result.complexScriptAlternateFontFamily = alternate;
    }
  }
  if (defaultTextFormatting.language) {
    result.language = { ...defaultTextFormatting.language };
  }
  if (defaultTextFormatting.fontSize !== undefined) {
    result.fontSize = defaultTextFormatting.fontSize / 2;
  }
  if (defaultTextFormatting.fontSizeCs !== undefined) {
    result.complexScriptFontSize = defaultTextFormatting.fontSizeCs / 2;
  }
  if (defaultTextFormatting.bold !== undefined) {
    result.bold = defaultTextFormatting.bold;
  }
  if (defaultTextFormatting.boldCs !== undefined) {
    result.complexScriptBold = defaultTextFormatting.boldCs;
  }
  if (defaultTextFormatting.italic !== undefined) {
    result.italic = defaultTextFormatting.italic;
  }
  if (defaultTextFormatting.italicCs !== undefined) {
    result.complexScriptItalic = defaultTextFormatting.italicCs;
  }
  if (defaultTextFormatting.rtl !== undefined) {
    result.rtl = defaultTextFormatting.rtl;
  }
  if (defaultTextFormatting.cs !== undefined) {
    result.forceComplexScript = defaultTextFormatting.cs;
  }
  if (defaultTextFormatting.underline && defaultTextFormatting.underline.style !== "none") {
    result.underline = { style: defaultTextFormatting.underline.style };
    if (defaultTextFormatting.underline.color) {
      result.underline.color = resolveColor(defaultTextFormatting.underline.color, theme);
    }
  }
  if (defaultTextFormatting.strike !== undefined) {
    result.strike = defaultTextFormatting.strike;
  }
  if (defaultTextFormatting.color && !isAutomaticTextColorValue(defaultTextFormatting.color)) {
    result.color = resolveColor(defaultTextFormatting.color, theme);
    result.textColorSource = "paragraphDefault";
  }
  if (defaultTextFormatting.highlight) {
    const highlight = resolveHighlightToCss(defaultTextFormatting.highlight);
    if (highlight) {
      result.highlight = highlight;
    }
  }
  if (defaultTextFormatting.vertAlign === "superscript") {
    result.superscript = true;
  }
  if (defaultTextFormatting.vertAlign === "subscript") {
    result.subscript = true;
  }
  if (defaultTextFormatting.allCaps !== undefined) {
    result.allCaps = defaultTextFormatting.allCaps;
  }
  if (defaultTextFormatting.smallCaps !== undefined) {
    result.smallCaps = defaultTextFormatting.smallCaps;
  }
  if (defaultTextFormatting.spacing !== undefined && defaultTextFormatting.spacing !== 0) {
    result.letterSpacing = twipsToPixels(defaultTextFormatting.spacing);
  }
  if (defaultTextFormatting.position !== undefined && defaultTextFormatting.position !== 0) {
    result.positionPx = halfPointsToPixels(defaultTextFormatting.position);
  }
  const horizontalScale = resolveTextScalePercent(defaultTextFormatting.scale);
  if (horizontalScale !== undefined && horizontalScale !== 100) {
    result.horizontalScale = horizontalScale;
  }
  if (defaultTextFormatting.kerning !== undefined && defaultTextFormatting.kerning > 0) {
    result.kerningMinPt = halfPointsToPoints(defaultTextFormatting.kerning);
  }
  if (defaultTextFormatting.emboss !== undefined) {
    result.emboss = defaultTextFormatting.emboss;
  }
  if (defaultTextFormatting.imprint !== undefined) {
    result.imprint = defaultTextFormatting.imprint;
  }
  if (defaultTextFormatting.shadow !== undefined) {
    result.textShadow = defaultTextFormatting.shadow;
  }
  if (defaultTextFormatting.outline !== undefined) {
    result.textOutline = defaultTextFormatting.outline;
  }
  if (defaultTextFormatting.emphasisMark && defaultTextFormatting.emphasisMark !== "none") {
    result.emphasisMark = defaultTextFormatting.emphasisMark;
  }
  return result;
}
var LIST_MARKER_FORMATTING_KEYS = [
  "fontFamily",
  "alternateFontFamily",
  "eastAsiaFontFamily",
  "eastAsiaAlternateFontFamily",
  "complexScriptFontFamily",
  "complexScriptAlternateFontFamily",
  "fontSize",
  "complexScriptFontSize",
  "bold",
  "complexScriptBold",
  "italic",
  "complexScriptItalic",
  "rtl",
  "forceComplexScript",
  "color"
];
function listMarkerFormattingFor(levelFormatting, paragraphMarkFormatting, theme, fontAlternates) {
  const runFormatting = textFormattingToRunFormatting(mergeTextFormatting(paragraphMarkFormatting, levelFormatting), theme, fontAlternates);
  const formatting = {};
  for (const key of LIST_MARKER_FORMATTING_KEYS) {
    if (runFormatting[key] !== undefined) {
      Reflect.set(formatting, key, runFormatting[key]);
    }
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function paragraphRunDefaults(pmAttrs, theme, fontAlternates) {
  return textFormattingToRunFormatting(pmAttrs.defaultTextFormatting, theme, fontAlternates);
}
export {
  isAutomaticTextColorValue,
  listMarkerFormattingFor,
  paragraphRunDefaults,
  resolveComplexScriptThemeFont,
  resolveEastAsiaThemeFont,
  resolveHAnsiThemeFont,
  resolveWesternThemeFont
};
