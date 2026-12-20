// src/display-list/build/strokes.ts
import { resolveCssBorderStroke } from "../../layout-painter/borderStroke.js";
import { paintedStrokeWidth } from "../../utils/borderCss.js";
import { parseDisplayColor } from "./colors.js";
import {
  HEAVY_UNDERLINE_WEIGHT,
  PLAIN_UNDERLINE_WEIGHT
} from "./textDecorations.js";
var CSS_BORDER_STROKE_PATTERNS = {
  none: "none",
  solid: "solid",
  double: "double",
  dotted: "dotted",
  dashed: "dashed",
  groove: "solid",
  ridge: "solid",
  inset: "solid",
  outset: "solid"
};
var PRESET_DASH_STROKE_PATTERNS = {
  solid: "solid",
  dot: "dotted",
  dash: "dashed",
  lgDash: "dashed",
  dashDot: "dashed",
  lgDashDot: "dashed",
  lgDashDotDot: "dashed",
  sysDash: "dashed",
  sysDot: "dotted",
  sysDashDot: "dashed",
  sysDashDotDot: "dashed"
};
var UNDERLINE_STROKES = {
  none: { pattern: "none", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  single: { pattern: "solid", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  words: { pattern: "solid", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  double: { pattern: "double", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  thick: { pattern: "solid", weight: HEAVY_UNDERLINE_WEIGHT, strokes: 1 },
  dotted: { pattern: "dotted", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  dottedHeavy: {
    pattern: "dotted",
    weight: HEAVY_UNDERLINE_WEIGHT,
    strokes: 1
  },
  dash: { pattern: "dashed", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  dashedHeavy: {
    pattern: "dashed",
    weight: HEAVY_UNDERLINE_WEIGHT,
    strokes: 1
  },
  dashLong: { pattern: "dashed", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  dashLongHeavy: {
    pattern: "dashed",
    weight: HEAVY_UNDERLINE_WEIGHT,
    strokes: 1
  },
  dotDash: { pattern: "dashed", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  dashDotHeavy: {
    pattern: "dashed",
    weight: HEAVY_UNDERLINE_WEIGHT,
    strokes: 1
  },
  dotDotDash: { pattern: "dashed", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  dashDotDotHeavy: {
    pattern: "dashed",
    weight: HEAVY_UNDERLINE_WEIGHT,
    strokes: 1
  },
  wave: { pattern: "wavy", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 1 },
  wavyHeavy: { pattern: "wavy", weight: HEAVY_UNDERLINE_WEIGHT, strokes: 1 },
  wavyDouble: { pattern: "wavy", weight: PLAIN_UNDERLINE_WEIGHT, strokes: 2 }
};
var DEFAULT_PATTERN = "solid";
var strokeWith = (border, pattern) => {
  if (pattern === "none") {
    return {};
  }
  const css = resolveCssBorderStroke(border);
  const isSubPixelEncoded = css.color.startsWith("color-mix");
  const thicknessPx = paintedStrokeWidth(border.width);
  const colorSource = isSubPixelEncoded ? border.color ?? "#000000" : css.color;
  const color = parseDisplayColor(colorSource);
  if (!color) {
    return { unresolvedColor: colorSource };
  }
  return { stroke: { color, thicknessPx, pattern } };
};
var resolveBorderStroke = (border) => strokeWith(border, border.style === undefined ? DEFAULT_PATTERN : CSS_BORDER_STROKE_PATTERNS[border.style]);
var resolveOutlineStroke = (outline) => strokeWith({ color: outline.color, width: outline.width }, outline.dash === undefined ? DEFAULT_PATTERN : PRESET_DASH_STROKE_PATTERNS[outline.dash]);
var underlineStrokes = (style) => style === undefined ? UNDERLINE_STROKES.single : UNDERLINE_STROKES[style];
var underlinePattern = (style) => underlineStrokes(style).pattern;
var underlineWeight = (style) => underlineStrokes(style).weight;
var underlineStrokeCount = (style) => underlineStrokes(style).strokes;
export {
  CSS_BORDER_STROKE_PATTERNS,
  PRESET_DASH_STROKE_PATTERNS,
  UNDERLINE_STROKES,
  resolveBorderStroke,
  resolveOutlineStroke,
  underlinePattern,
  underlineStrokeCount,
  underlineWeight
};
