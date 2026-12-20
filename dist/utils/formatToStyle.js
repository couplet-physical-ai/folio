// src/utils/formatToStyle.ts
import { statesNoBorder } from "@stll/docx-core/model";
import { UNDERLINE_STROKES } from "../display-list/build/strokes.js";
import {
  PLAIN_UNDERLINE_WEIGHT,
  UNDERLINE_THICKNESS_RATIO
} from "../display-list/build/textDecorations.js";
import { UNDERLINE_STYLE_VALUES } from "../types/documentEnumValues.js";
import { cssBorderStyle } from "./borderCss.js";
import {
  resolveColor,
  resolveHighlightToCss,
  resolveShadingColor
} from "./colorResolver.js";
import { resolveFontFamily, resolveThemeFont } from "./fontResolver.js";
import {
  getHorizontalScaleFactor,
  resolveTextScalePercent
} from "./horizontalScale.js";
import { textFlowCss } from "./textDirectionFlow.js";
import {
  AUTO_PARAGRAPH_SPACING_PX,
  eighthsToPixels,
  formatPx,
  halfPointsToPixels,
  halfPointsToPoints,
  hangingFirstLineIndent,
  twipsToPixels
} from "./units.js";
function textToStyle(formatting, theme) {
  if (!formatting) {
    return {};
  }
  const style = {};
  if (formatting.fontFamily) {
    let fontName = null;
    if (formatting.fontFamily.asciiTheme && theme?.fontScheme) {
      fontName = resolveThemeFont(formatting.fontFamily.asciiTheme, theme.fontScheme);
    }
    if (!fontName) {
      fontName = formatting.fontFamily.ascii || formatting.fontFamily.hAnsi || formatting.fontFamily.eastAsia || formatting.fontFamily.cs || null;
    }
    if (fontName) {
      const resolved = resolveFontFamily(fontName);
      style.fontFamily = resolved.cssFallback;
    }
  }
  if (formatting.fontSize !== undefined) {
    style.fontSize = `${halfPointsToPoints(formatting.fontSize)}pt`;
  }
  if (formatting.bold) {
    style.fontWeight = "bold";
  }
  if (formatting.italic) {
    style.fontStyle = "italic";
  }
  if (formatting.color) {
    style.color = resolveColor(formatting.color, theme);
  }
  if (formatting.highlight && formatting.highlight !== "none") {
    style.backgroundColor = resolveHighlightToCss(formatting.highlight);
  }
  if (formatting.shading) {
    const shadingBg = resolveShadingFill(formatting.shading, theme);
    if (shadingBg && style.backgroundColor === undefined) {
      style.backgroundColor = shadingBg;
    }
  }
  const decorations = [];
  const decorationStyles = [];
  const decorationColors = [];
  let decorationThickness;
  if (formatting.underline && formatting.underline.style !== "none") {
    decorations.push("underline");
    const underline = underlineDecorationCss(formatting.underline.style);
    if (underline.decorationStyle !== undefined && underline.decorationStyle !== "solid") {
      decorationStyles.push(underline.decorationStyle);
    }
    decorationThickness = underline.decorationThickness;
    if (formatting.underline.color) {
      decorationColors.push(resolveColor(formatting.underline.color, theme));
    }
  }
  if (formatting.strike) {
    decorations.push("line-through");
  }
  if (formatting.doubleStrike) {
    decorations.push("line-through");
  }
  if (decorations.length > 0) {
    style.textDecoration = decorations.join(" ");
    if (decorationStyles.length > 0) {
      style.textDecorationStyle = decorationStyles[0];
    }
    if (decorationColors.length > 0) {
      style.textDecorationColor = decorationColors[0];
    }
    if (decorationThickness !== undefined) {
      style.textDecorationThickness = decorationThickness;
    }
  }
  if (formatting.vertAlign) {
    switch (formatting.vertAlign) {
      case "superscript":
        style.verticalAlign = "super";
        style.fontSize ??= "0.83em";
        break;
      case "subscript":
        style.verticalAlign = "sub";
        style.fontSize ??= "0.83em";
        break;
      case "baseline":
        break;
      default:
        break;
    }
  }
  if (formatting.position !== undefined && formatting.position !== 0) {
    const positionPx = halfPointsToPixels(formatting.position);
    style.position = "relative";
    style.top = formatPx(-positionPx);
  }
  if (formatting.allCaps) {
    style.textTransform = "uppercase";
  } else if (formatting.smallCaps) {
    style.fontVariant = "small-caps";
  }
  if (formatting.spacing !== undefined && formatting.spacing !== 0) {
    style.letterSpacing = formatPx(twipsToPixels(formatting.spacing));
  }
  const horizontalScale = resolveTextScalePercent(formatting.scale);
  if (horizontalScale !== undefined && horizontalScale !== 100) {
    style.transform = `scaleX(${getHorizontalScaleFactor(horizontalScale)})`;
    style.display = "inline-block";
  }
  if (formatting.hidden) {
    style.display = "none";
  }
  if (formatting.emboss) {
    style.textShadow = "1px 1px 1px rgba(255,255,255,0.5), -1px -1px 1px rgba(0,0,0,0.3)";
  }
  if (formatting.imprint) {
    style.textShadow = "-1px -1px 1px rgba(255,255,255,0.5), 1px 1px 1px rgba(0,0,0,0.3)";
  }
  if (formatting.outline) {
    style.WebkitTextStroke = "1px currentColor";
    style.WebkitTextFillColor = "transparent";
  }
  if (formatting.shadow && !formatting.emboss && !formatting.imprint) {
    style.textShadow = "1px 1px 2px rgba(0,0,0,0.3)";
  }
  if (formatting.rtl) {
    style.direction = "rtl";
  }
  return style;
}
function paragraphToStyle(formatting, theme) {
  if (!formatting) {
    return {};
  }
  const style = {};
  if (formatting.alignment) {
    style.textAlign = CSS_TEXT_ALIGN_BY_PARAGRAPH_ALIGNMENT[formatting.alignment];
  }
  if (formatting.beforeAutospacing) {
    style.marginTop = formatPx(AUTO_PARAGRAPH_SPACING_PX);
  } else if (formatting.spaceBefore !== undefined) {
    style.marginTop = formatPx(twipsToPixels(formatting.spaceBefore));
  }
  if (formatting.afterAutospacing) {
    style.marginBottom = formatPx(AUTO_PARAGRAPH_SPACING_PX);
  } else if (formatting.spaceAfter !== undefined) {
    style.marginBottom = formatPx(twipsToPixels(formatting.spaceAfter));
  }
  if (formatting.lineSpacing !== undefined && formatting.lineSpacing > 0) {
    if (formatting.lineSpacingRule === "exact") {
      const exactPx = twipsToPixels(formatting.lineSpacing);
      if (exactPx > 0) {
        style.lineHeight = formatPx(exactPx);
      }
    } else if (formatting.lineSpacingRule === "atLeast") {
      const atLeastPx = twipsToPixels(formatting.lineSpacing);
      if (atLeastPx > 0) {
        style.minHeight = formatPx(atLeastPx);
        style.lineHeight = formatPx(atLeastPx);
      }
    } else {
      const lineMultiplier = formatting.lineSpacing / 240;
      if (lineMultiplier > 0) {
        style.lineHeight = lineMultiplier.toString();
      }
    }
  }
  if (formatting.indentLeft !== undefined) {
    style.marginLeft = formatPx(twipsToPixels(formatting.indentLeft));
  }
  if (formatting.indentRight !== undefined) {
    style.marginRight = formatPx(twipsToPixels(formatting.indentRight));
  }
  if (formatting.indentFirstLine !== undefined) {
    const textIndent = formatting.hangingIndent ? hangingFirstLineIndent(formatting.indentFirstLine) : formatting.indentFirstLine;
    style.textIndent = formatPx(twipsToPixels(textIndent));
  }
  if (formatting.borders) {
    if (formatting.borders.top) {
      Object.assign(style, borderToStyle(formatting.borders.top, "Top", theme));
    }
    if (formatting.borders.bottom) {
      Object.assign(style, borderToStyle(formatting.borders.bottom, "Bottom", theme));
    }
    if (formatting.borders.left) {
      Object.assign(style, borderToStyle(formatting.borders.left, "Left", theme));
    }
    if (formatting.borders.right) {
      Object.assign(style, borderToStyle(formatting.borders.right, "Right", theme));
    }
  }
  if (formatting.shading) {
    const bgColor = resolveShadingFill(formatting.shading, theme);
    if (bgColor) {
      style.backgroundColor = bgColor;
    }
  }
  if (formatting.bidi) {
    style.direction = "rtl";
  }
  if (formatting.pageBreakBefore) {
    style.breakBefore = "page";
  }
  if (formatting.keepNext) {
    style.breakAfter = "avoid";
  }
  if (formatting.keepLines) {
    style.breakInside = "avoid";
  }
  return style;
}
function borderToStyle(border, side = "", theme) {
  if (!border || statesNoBorder(border.style)) {
    return {};
  }
  const style = {};
  const widthPx = border.size !== undefined && border.size !== 0 ? eighthsToPixels(border.size) : 1;
  const color = border.color ? resolveColor(border.color, theme) : "#000000";
  const cssStyle = cssBorderStyle(border.style);
  const widthKey = `border${side}Width`;
  const styleKey = `border${side}Style`;
  const colorKey = `border${side}Color`;
  Object.assign(style, {
    [colorKey]: color,
    [styleKey]: cssStyle,
    [widthKey]: formatPx(Math.max(1, widthPx))
  });
  return style;
}
var HALF_STEP_SHADING_PATTERNS = new Set([
  "pct12",
  "pct37",
  "pct62",
  "pct87"
]);
var AUTO_PATTERN_COLOR = "000000";
var AUTO_PATTERN_BACKGROUND = "FFFFFF";
function percentageShadingRatio(pattern) {
  if (!pattern?.startsWith("pct")) {
    return;
  }
  const percentage = Number.parseInt(pattern.slice(3), 10);
  if (!Number.isFinite(percentage)) {
    return;
  }
  return (percentage + (HALF_STEP_SHADING_PATTERNS.has(pattern) ? 0.5 : 0)) / 100;
}
function resolvePatternHex({
  color,
  fallback,
  theme
}) {
  const resolved = resolveShadingColor(color, theme);
  const match = /^#(?<hex>[0-9A-F]{6})$/iu.exec(resolved);
  return match?.groups?.["hex"]?.toUpperCase() ?? fallback;
}
function blendShadingColors({
  foreground,
  background,
  ratio
}) {
  const channels = [];
  for (let offset = 0;offset < 6; offset += 2) {
    const foregroundChannel = Number.parseInt(foreground.slice(offset, offset + 2), 16);
    const backgroundChannel = Number.parseInt(background.slice(offset, offset + 2), 16);
    channels.push(Math.round(foregroundChannel * ratio + backgroundChannel * (1 - ratio)).toString(16).padStart(2, "0"));
  }
  return `#${channels.join("").toUpperCase()}`;
}
function resolveShadingFill(shading, theme) {
  if (!shading) {
    return "";
  }
  if (shading.pattern === "nil") {
    return "";
  }
  const percentageRatio = percentageShadingRatio(shading.pattern);
  if (percentageRatio !== undefined) {
    return blendShadingColors({
      foreground: resolvePatternHex({
        color: shading.color,
        fallback: AUTO_PATTERN_COLOR,
        theme
      }),
      background: resolvePatternHex({
        color: shading.fill,
        fallback: AUTO_PATTERN_BACKGROUND,
        theme
      }),
      ratio: percentageRatio
    });
  }
  if (shading.fill) {
    if (shading.fill.auto || !shading.fill.themeColor && shading.fill.rgb === "auto") {
      return "";
    }
    const fill = resolveShadingColor(shading.fill, theme);
    return fill === "#FFFFFF" ? "" : fill;
  }
  if (shading.pattern === "solid" && shading.color) {
    return resolveShadingColor(shading.color, theme);
  }
  return "";
}
var PLAIN_UNDERLINE = "single";
var UNDERLINE_DECORATION_STYLES = {
  none: undefined,
  single: "solid",
  words: "solid",
  double: "double",
  thick: "solid",
  dotted: "dotted",
  dottedHeavy: "dotted",
  dash: "dashed",
  dashedHeavy: "dashed",
  dashLong: "dashed",
  dashLongHeavy: "dashed",
  dotDash: "dashed",
  dashDotHeavy: "dashed",
  dotDotDash: "dashed",
  dashDotDotHeavy: "dashed",
  wave: "wavy",
  wavyHeavy: "wavy",
  wavyDouble: "double"
};
var underlineDecorationCss = (style) => {
  const decorationStyle = UNDERLINE_DECORATION_STYLES[style];
  if (decorationStyle === undefined) {
    return {};
  }
  const { weight } = UNDERLINE_STROKES[style];
  if (weight === PLAIN_UNDERLINE_WEIGHT) {
    return { decorationStyle };
  }
  return {
    decorationStyle,
    decorationThickness: `${(UNDERLINE_THICKNESS_RATIO * weight).toFixed(4)}em`
  };
};
var CANONICAL_UNDERLINE_STYLE_BY_CSS = (() => {
  const canonical = new Map;
  for (const style of UNDERLINE_STYLE_VALUES) {
    const { decorationStyle, decorationThickness } = underlineDecorationCss(style);
    if (decorationStyle === undefined || decorationThickness !== undefined) {
      continue;
    }
    if (!canonical.has(decorationStyle)) {
      canonical.set(decorationStyle, style);
    }
  }
  return canonical;
})();
var underlineStyleFromCssDecoration = (value) => {
  for (const token of value.toLowerCase().split(/[\s,]+/u)) {
    const style = CANONICAL_UNDERLINE_STYLE_BY_CSS.get(token);
    if (style !== undefined) {
      return style;
    }
  }
  return PLAIN_UNDERLINE;
};
var CSS_TEXT_ALIGN_BY_PARAGRAPH_ALIGNMENT = {
  start: "start",
  end: "end",
  numTab: "start",
  left: "left",
  center: "center",
  right: "right",
  both: "justify",
  distribute: "justify",
  mediumKashida: "justify",
  highKashida: "justify",
  lowKashida: "justify",
  thaiDistribute: "justify"
};
function mergeStyles(...styles) {
  const result = {};
  for (const style of styles) {
    if (style) {
      Object.assign(result, style);
    }
  }
  return result;
}
function tableCellToStyle(formatting, theme) {
  if (!formatting) {
    return {};
  }
  const style = {};
  if (formatting.verticalAlign) {
    style.verticalAlign = formatting.verticalAlign;
  }
  if (formatting.textDirection) {
    const flow = textFlowCss(formatting.textDirection);
    if (flow.writingMode !== "horizontal-tb") {
      style.writingMode = flow.writingMode;
    }
    if (flow.rotateDegrees !== undefined) {
      style.transform = `rotate(${String(flow.rotateDegrees)}deg)`;
    }
  }
  if (formatting.shading) {
    const bgColor = resolveShadingFill(formatting.shading, theme);
    if (bgColor) {
      style.backgroundColor = bgColor;
    }
  }
  if (formatting.borders) {
    if (formatting.borders.top) {
      Object.assign(style, borderToStyle(formatting.borders.top, "Top", theme));
    }
    if (formatting.borders.bottom) {
      Object.assign(style, borderToStyle(formatting.borders.bottom, "Bottom", theme));
    }
    if (formatting.borders.left) {
      Object.assign(style, borderToStyle(formatting.borders.left, "Left", theme));
    }
    if (formatting.borders.right) {
      Object.assign(style, borderToStyle(formatting.borders.right, "Right", theme));
    }
  }
  if (formatting.margins) {
    if (formatting.margins.top?.value !== undefined && formatting.margins.top.value !== 0) {
      style.paddingTop = formatPx(twipsToPixels(formatting.margins.top.value));
    }
    if (formatting.margins.bottom?.value !== undefined && formatting.margins.bottom.value !== 0) {
      style.paddingBottom = formatPx(twipsToPixels(formatting.margins.bottom.value));
    }
    if (formatting.margins.left?.value !== undefined && formatting.margins.left.value !== 0) {
      style.paddingLeft = formatPx(twipsToPixels(formatting.margins.left.value));
    }
    if (formatting.margins.right?.value !== undefined && formatting.margins.right.value !== 0) {
      style.paddingRight = formatPx(twipsToPixels(formatting.margins.right.value));
    }
  }
  return style;
}
function sectionToStyle(sectionProps, theme) {
  if (!sectionProps) {
    return {};
  }
  const style = {};
  if (sectionProps.pageWidth !== undefined && sectionProps.pageWidth !== 0) {
    style.width = formatPx(twipsToPixels(sectionProps.pageWidth));
  }
  if (sectionProps.pageHeight !== undefined && sectionProps.pageHeight !== 0) {
    style.minHeight = formatPx(twipsToPixels(sectionProps.pageHeight));
  }
  if (sectionProps.marginTop !== undefined && sectionProps.marginTop !== 0) {
    style.paddingTop = formatPx(twipsToPixels(sectionProps.marginTop));
  }
  if (sectionProps.marginBottom !== undefined && sectionProps.marginBottom !== 0) {
    style.paddingBottom = formatPx(twipsToPixels(sectionProps.marginBottom));
  }
  if (sectionProps.marginLeft !== undefined && sectionProps.marginLeft !== 0) {
    style.paddingLeft = formatPx(twipsToPixels(sectionProps.marginLeft));
  }
  if (sectionProps.marginRight !== undefined && sectionProps.marginRight !== 0) {
    style.paddingRight = formatPx(twipsToPixels(sectionProps.marginRight));
  }
  if (sectionProps.background?.color) {
    const bgColor = resolveColor(sectionProps.background.color, theme);
    if (bgColor) {
      style.backgroundColor = bgColor;
    }
  }
  return style;
}
export {
  PLAIN_UNDERLINE,
  UNDERLINE_DECORATION_STYLES,
  borderToStyle,
  mergeStyles,
  paragraphToStyle,
  resolveShadingFill,
  sectionToStyle,
  tableCellToStyle,
  textToStyle,
  underlineDecorationCss,
  underlineStyleFromCssDecoration
};
