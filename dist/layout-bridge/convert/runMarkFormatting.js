// src/layout-bridge/convert/runMarkFormatting.ts
import { panic } from "better-result";
import {
  getFontAlternate
} from "../../fonts/fontAlternates.js";
import { setHyperlinkInstanceIndex } from "../../layout-engine/measure/hyperlinkInstance.js";
import {
  expectCharacterSpacingMarkAttrs,
  expectCommentMarkAttrs,
  expectEmphasisMarkAttrs,
  expectFontFamilyMarkAttrs,
  expectFontSizeMarkAttrs,
  expectFootnoteRefMarkAttrs,
  expectHighlightMarkAttrs,
  expectHyperlinkMarkAttrs,
  expectInlineWrapperMarkAttrs,
  expectLanguageMarkAttrs,
  expectRunFormattingOverrideMarkAttrs,
  expectRunShadingMarkAttrs,
  expectTextColorMarkAttrs,
  expectTextEffectMarkAttrs,
  expectTrackedChangeMarkAttrs,
  expectUnderlineMarkAttrs
} from "../../prosemirror/attrs/index.js";
import { runShadingAttrsToShading } from "../../prosemirror/conversion/runShadingMark.js";
import { resolveColor, resolveHighlightToCss } from "../../utils/colorResolver.js";
import { resolveShadingFill } from "../../utils/formatToStyle.js";
import { resolveTextScalePercent } from "../../utils/horizontalScale.js";
import { halfPointsToPixels, halfPointsToPoints } from "../../utils/units.js";
import { twipsToPixels } from "./flowConversionShared.js";
import { applyRunFormattingOverrides } from "./runFormattingMerge.js";
import {
  isAutomaticTextColorValue,
  resolveComplexScriptThemeFont,
  resolveEastAsiaThemeFont,
  resolveHAnsiThemeFont,
  resolveWesternThemeFont
} from "./textFormattingConversion.js";
var MARK_PAINT_DISPOSITIONS = {
  bold: "runFormatting",
  italic: "runFormatting",
  underline: "runFormatting",
  strike: "runFormatting",
  textColor: "runFormatting",
  runShading: "runFormatting",
  highlight: "runFormatting",
  fontSize: "runFormatting",
  fontFamily: "runFormatting",
  language: "runFormatting",
  superscript: "runFormatting",
  subscript: "runFormatting",
  hyperlink: "runFormatting",
  allCaps: "runFormatting",
  smallCaps: "runFormatting",
  footnoteRef: "runFormatting",
  characterSpacing: "runFormatting",
  emboss: "runFormatting",
  imprint: "runFormatting",
  hidden: "runFormatting",
  textShadow: "runFormatting",
  emphasisMark: "runFormatting",
  textOutline: "runFormatting",
  rtl: "runFormatting",
  textEffect: "runFormatting",
  runFormattingOverride: "runFormatting",
  comment: "runFormatting",
  insertion: "runFormatting",
  deletion: "runFormatting",
  inlineWrapper: "runFormatting",
  characterStyle: "resolvedElsewhere",
  hyphenElement: "notPainted",
  runIdentity: "notPainted",
  runPropertyChange: "notPainted"
};
var markPaintDisposition = (name) => {
  const byName = MARK_PAINT_DISPOSITIONS;
  return byName[name];
};
var paintedDirection = (layer) => {
  switch (layer.kind) {
    case "bidi":
      return layer.direction === undefined ? { control: layer.control } : { control: layer.control, direction: layer.direction };
    case "smartTag":
    case "customXml":
      return;
    default:
      return;
  }
};
var innermostBidiWrapper = (stack) => {
  for (const layer of stack.toReversed()) {
    const direction = paintedDirection(layer);
    if (direction !== undefined) {
      return direction;
    }
  }
  return;
};
function extractRunFormatting(marks, theme, fontAlternates) {
  const formatting = {};
  let hasNoteRef = false;
  let runFormattingOverride;
  for (const mark of marks) {
    switch (mark.type.name) {
      case "bold":
        formatting.bold = true;
        break;
      case "italic":
        formatting.italic = true;
        break;
      case "underline": {
        const attrs = expectUnderlineMarkAttrs(mark);
        if (attrs.style || attrs.color) {
          const underlineObj = {};
          if (attrs.style) {
            underlineObj.style = attrs.style;
          }
          if (attrs.color) {
            underlineObj.color = resolveColor(attrs.color, theme);
          }
          formatting.underline = underlineObj;
        } else {
          formatting.underline = true;
        }
        break;
      }
      case "strike":
        formatting.strike = true;
        break;
      case "textColor": {
        const attrs = expectTextColorMarkAttrs(mark);
        if (attrs.themeColor || attrs.rgb) {
          const colorArg = {};
          if (attrs.rgb) {
            colorArg.rgb = attrs.rgb;
          }
          if (attrs.themeColor) {
            colorArg.themeColor = attrs.themeColor;
          }
          if (attrs.themeTint) {
            colorArg.themeTint = attrs.themeTint;
          }
          if (attrs.themeShade) {
            colorArg.themeShade = attrs.themeShade;
          }
          if (!isAutomaticTextColorValue(colorArg)) {
            formatting.color = resolveColor(colorArg, theme);
            formatting.textColorSource = "direct";
          }
        }
        break;
      }
      case "highlight":
        formatting.highlight = resolveHighlightToCss(expectHighlightMarkAttrs(mark).color);
        break;
      case "runShading": {
        const shadingCss = resolveShadingFill(runShadingAttrsToShading(expectRunShadingMarkAttrs(mark)), theme);
        if (shadingCss) {
          formatting.shading = shadingCss;
        }
        break;
      }
      case "fontSize": {
        const attrs = expectFontSizeMarkAttrs(mark);
        formatting.fontSize = attrs.size / 2;
        break;
      }
      case "fontFamily": {
        const attrs = expectFontFamilyMarkAttrs(mark);
        const font = resolveWesternThemeFont(attrs, theme);
        if (font) {
          formatting.fontFamily = font;
          const alternate = getFontAlternate(font, fontAlternates);
          if (alternate) {
            formatting.alternateFontFamily = alternate;
          }
        }
        const hAnsiFont = resolveHAnsiThemeFont(attrs, theme);
        if (hAnsiFont) {
          formatting.hAnsiFontFamily = hAnsiFont;
          const alternate = getFontAlternate(hAnsiFont, fontAlternates);
          if (alternate)
            formatting.hAnsiAlternateFontFamily = alternate;
        }
        const eastAsiaFont = resolveEastAsiaThemeFont(attrs, theme);
        if (eastAsiaFont) {
          formatting.eastAsiaFontFamily = eastAsiaFont;
          const alternate = getFontAlternate(eastAsiaFont, fontAlternates);
          if (alternate) {
            formatting.eastAsiaAlternateFontFamily = alternate;
          }
        }
        if (attrs.hint) {
          formatting.eastAsiaHint = attrs.hint === "eastAsia";
        }
        const complexScriptFont = resolveComplexScriptThemeFont(attrs, theme);
        if (complexScriptFont) {
          formatting.complexScriptFontFamily = complexScriptFont;
          const alternate = getFontAlternate(complexScriptFont, fontAlternates);
          if (alternate) {
            formatting.complexScriptAlternateFontFamily = alternate;
          }
        }
        break;
      }
      case "language": {
        const attrs = expectLanguageMarkAttrs(mark);
        formatting.language = {
          ...attrs.val ? { val: attrs.val } : {},
          ...attrs.eastAsia ? { eastAsia: attrs.eastAsia } : {},
          ...attrs.bidi ? { bidi: attrs.bidi } : {}
        };
        break;
      }
      case "characterSpacing": {
        const attrs = expectCharacterSpacingMarkAttrs(mark);
        if (attrs.spacing !== undefined) {
          formatting.letterSpacing = twipsToPixels(attrs.spacing);
        }
        if (attrs.position !== undefined && attrs.position !== 0) {
          formatting.positionPx = halfPointsToPixels(attrs.position);
        }
        const horizontalScale = resolveTextScalePercent(attrs.scale);
        if (horizontalScale !== undefined) {
          formatting.horizontalScale = horizontalScale;
        }
        if (attrs.kerning !== undefined && attrs.kerning > 0) {
          formatting.kerningMinPt = halfPointsToPoints(attrs.kerning);
        }
        break;
      }
      case "allCaps":
        formatting.allCaps = true;
        break;
      case "smallCaps":
        formatting.smallCaps = true;
        break;
      case "emboss":
        formatting.emboss = true;
        break;
      case "imprint":
        formatting.imprint = true;
        break;
      case "hidden":
        formatting.hidden = true;
        break;
      case "textShadow":
        formatting.textShadow = true;
        break;
      case "textOutline":
        formatting.textOutline = true;
        break;
      case "rtl":
        formatting.rtl = true;
        break;
      case "textEffect":
        formatting.textEffect = expectTextEffectMarkAttrs(mark).effect;
        break;
      case "runFormattingOverride":
        runFormattingOverride = expectRunFormattingOverrideMarkAttrs(mark);
        break;
      case "emphasisMark": {
        formatting.emphasisMark = expectEmphasisMarkAttrs(mark).type ?? "dot";
        break;
      }
      case "superscript":
        formatting.superscript = true;
        break;
      case "subscript":
        formatting.subscript = true;
        break;
      case "hyperlink": {
        const attrs = expectHyperlinkMarkAttrs(mark);
        const link = {
          href: attrs.href
        };
        if (attrs.tooltip !== undefined) {
          link.tooltip = attrs.tooltip;
        }
        if (attrs._docxHyperlinkIndex !== undefined) {
          setHyperlinkInstanceIndex(link, attrs._docxHyperlinkIndex);
        }
        formatting.hyperlink = link;
        break;
      }
      case "footnoteRef": {
        hasNoteRef = true;
        const attrs = expectFootnoteRefMarkAttrs(mark);
        if (attrs.vertAlign === "superscript") {
          formatting.superscript = true;
        }
        const id = typeof attrs.id === "string" ? Number.parseInt(attrs.id, 10) : attrs.id;
        if (attrs.noteType === "endnote") {
          formatting.endnoteRefId = id;
        } else {
          formatting.footnoteRefId = id;
        }
        break;
      }
      case "comment": {
        const { commentId } = expectCommentMarkAttrs(mark);
        if (!formatting.commentIds) {
          formatting.commentIds = [];
        }
        formatting.commentIds.push(commentId);
        break;
      }
      case "insertion": {
        const attrs = expectTrackedChangeMarkAttrs(mark);
        formatting.isInsertion = true;
        formatting.changeAuthor = attrs.author;
        if (attrs.date !== undefined) {
          formatting.changeDate = attrs.date;
        }
        formatting.changeRevisionId = attrs.revisionId;
        if (attrs.provenance === "suggested") {
          formatting.isSuggestion = true;
          if (attrs.suggestionId) {
            formatting.suggestionId = attrs.suggestionId;
          }
        }
        break;
      }
      case "deletion": {
        const attrs = expectTrackedChangeMarkAttrs(mark);
        formatting.isDeletion = true;
        if (attrs._historicalFormatting) {
          formatting.usesHistoricalFormatting = true;
        }
        formatting.changeAuthor = attrs.author;
        if (attrs.date !== undefined) {
          formatting.changeDate = attrs.date;
        }
        formatting.changeRevisionId = attrs.revisionId;
        if (attrs.provenance === "suggested") {
          formatting.isSuggestion = true;
          if (attrs.suggestionId) {
            formatting.suggestionId = attrs.suggestionId;
          }
        }
        break;
      }
      case "inlineWrapper": {
        const bidiWrapper = innermostBidiWrapper(expectInlineWrapperMarkAttrs(mark).stack);
        if (bidiWrapper) {
          formatting.bidiWrapper = bidiWrapper;
        }
        break;
      }
      default:
        if (markPaintDisposition(mark.type.name) === "runFormatting") {
          panic(`Mark ${mark.type.name} is painted as run formatting but has no branch here`);
        }
        break;
    }
  }
  if (runFormattingOverride) {
    applyRunFormattingOverrides(formatting, runFormattingOverride);
  }
  if (hasNoteRef && formatting.subscript) {
    delete formatting.superscript;
  }
  return formatting;
}
export {
  extractRunFormatting
};
