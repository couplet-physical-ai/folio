// src/display-list/build/glyphs.ts
import { automaticTextSpacingGaps } from "../../layout-engine/measure/automaticTextSpacing.js";
import { measurePositionedRun } from "../../layout-engine/measure/measureProvider.js";
import {
  FONT_KERNING_MODE,
  getFontKerningMode
} from "../../layout-engine/measure/textMeasurementPolicy.js";
import { getHorizontalScaleFactor } from "../../utils/horizontalScale.js";
var buildGlyphs = (options) => {
  const { text, style, allCaps, spaceDeltaPx, collapsed } = options;
  const adjustments = adjustmentsOf(options);
  const { charWidths } = measurePositionedRun({
    text,
    style,
    trailingAutomaticSpacingPx: collapsed ? 0 : options.trailingAutomaticSpacingPx ?? 0
  });
  const advancesPx = [];
  let painted = "";
  let widthPx = 0;
  let unitOffset = 0;
  for (const char of text) {
    const measured = charWidths[unitOffset] ?? 0;
    unitOffset += char.length;
    const advance = collapsed ? 0 : measured + (char === " " ? spaceDeltaPx : 0);
    widthPx += advance;
    let isFirst = true;
    for (const outputChar of allCaps ? char.toLocaleUpperCase() : char) {
      painted += outputChar;
      advancesPx.push(isFirst ? advance : 0);
      isFirst = false;
    }
  }
  return {
    text: painted,
    advancesPx,
    widthPx,
    kerning: getFontKerningMode(style) === FONT_KERNING_MODE.enabled,
    smallCaps: style.fontVariant === "small-caps",
    ...adjustments === undefined ? {} : { adjustments }
  };
};
var adjustmentsOf = ({
  text,
  style,
  spaceDeltaPx,
  collapsed,
  trailingAutomaticSpacingPx = 0
}) => {
  const horizontalScale = getHorizontalScaleFactor(style.horizontalScale);
  const letterSpacingPx = collapsed ? 0 : (style.letterSpacing ?? 0) * horizontalScale;
  const wordSpacingPx = collapsed ? 0 : spaceDeltaPx;
  const gaps = collapsed ? [] : automaticTextSpacingGaps(text, style);
  if (!collapsed && trailingAutomaticSpacingPx > 0)
    gaps.push({ offset: text.length, advancePx: trailingAutomaticSpacingPx });
  if (letterSpacingPx === 0 && wordSpacingPx === 0 && horizontalScale === 1 && gaps.length === 0) {
    return;
  }
  return {
    letterSpacingPx,
    horizontalScale,
    wordSpacingPx,
    ...gaps.length === 0 ? {} : { automaticTextSpacingGaps: gaps }
  };
};
var glyphRunText = (glyphs) => ({
  text: glyphs.text,
  advancesPx: glyphs.advancesPx,
  kerning: glyphs.kerning,
  smallCaps: glyphs.smallCaps,
  ...glyphs.adjustments === undefined ? {} : { adjustments: glyphs.adjustments }
});
export {
  buildGlyphs,
  glyphRunText
};
