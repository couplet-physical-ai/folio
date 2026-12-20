// src/layout-painter/borderStroke.ts
import { pointsToPixels } from "../utils/units.js";
var DEFAULT_BORDER_COLOR = "#000000";
var DEFAULT_BORDER_STYLE = "solid";
var CSS_HAIRLINE_WIDTH = 1;
var PARAGRAPH_RULE_ENDPOINT_OUTSET = pointsToPixels(1.5);
var resolveCssBorderStroke = (border) => {
  const authoredWidth = border.width ?? CSS_HAIRLINE_WIDTH;
  if (authoredWidth <= 0 || authoredWidth >= CSS_HAIRLINE_WIDTH) {
    return {
      color: border.color ?? DEFAULT_BORDER_COLOR,
      style: border.style ?? DEFAULT_BORDER_STYLE,
      width: Math.max(CSS_HAIRLINE_WIDTH, authoredWidth)
    };
  }
  const coveragePercent = Number((authoredWidth * 100).toFixed(4));
  const color = border.color ?? DEFAULT_BORDER_COLOR;
  return {
    color: `color-mix(in srgb, ${color} ${coveragePercent}%, transparent)`,
    style: border.style ?? DEFAULT_BORDER_STYLE,
    width: CSS_HAIRLINE_WIDTH
  };
};
var borderStrokeToCss = (border) => {
  const stroke = resolveCssBorderStroke(border);
  return `${stroke.width}px ${stroke.style} ${stroke.color}`;
};
var resolveParagraphBorderHorizontalOutsets = (borders, hasHorizontalRule) => {
  const ruleOutset = hasHorizontalRule ? PARAGRAPH_RULE_ENDPOINT_OUTSET : 0;
  return {
    left: borders.left ? (borders.left.space ?? 0) + (borders.left.width ?? 0) : ruleOutset,
    right: borders.right ? (borders.right.space ?? 0) + (borders.right.width ?? 0) : ruleOutset
  };
};
export {
  borderStrokeToCss,
  resolveCssBorderStroke,
  resolveParagraphBorderHorizontalOutsets
};
