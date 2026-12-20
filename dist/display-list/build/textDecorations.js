// src/display-list/build/textDecorations.ts
var UNDERLINE_OFFSET_RATIO = 0.1;
var UNDERLINE_THICKNESS_RATIO = 1 / 14;
var MIN_DECORATION_THICKNESS_PX = 1;
var PLAIN_UNDERLINE_WEIGHT = 1;
var HEAVY_UNDERLINE_WEIGHT = 2;
var STRIKETHROUGH_OFFSET_RATIO = 0.28;
var underlineThicknessPx = (fontSizePx) => Math.max(MIN_DECORATION_THICKNESS_PX, fontSizePx * UNDERLINE_THICKNESS_RATIO);
var underlineCenterYPx = (baselineYPx, fontSizePx) => baselineYPx + fontSizePx * UNDERLINE_OFFSET_RATIO;
var strikethroughCenterYPx = (baselineYPx, fontSizePx) => baselineYPx - fontSizePx * STRIKETHROUGH_OFFSET_RATIO;
export {
  HEAVY_UNDERLINE_WEIGHT,
  MIN_DECORATION_THICKNESS_PX,
  PLAIN_UNDERLINE_WEIGHT,
  STRIKETHROUGH_OFFSET_RATIO,
  UNDERLINE_OFFSET_RATIO,
  UNDERLINE_THICKNESS_RATIO,
  strikethroughCenterYPx,
  underlineCenterYPx,
  underlineThicknessPx
};
