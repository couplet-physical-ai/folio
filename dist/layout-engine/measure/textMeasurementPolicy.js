// src/layout-engine/measure/textMeasurementPolicy.ts
var FONT_KERNING_MODE = {
  enabled: "normal",
  disabled: "none"
};
var NO_BREAK_HYPHEN = "‑";
var PAINTED_HYPHEN = "-";
function getRunFontKerningMode(run, fallbackFontSize) {
  const threshold = run.kerningMinPt;
  const fontSize = run.fontSize ?? fallbackFontSize;
  if (threshold === undefined || fontSize < threshold) {
    return FONT_KERNING_MODE.disabled;
  }
  return FONT_KERNING_MODE.enabled;
}
function getFontKerningMode(style) {
  return style.kerning ? FONT_KERNING_MODE.enabled : FONT_KERNING_MODE.disabled;
}
function countCompressibleSpaces(text) {
  let count = 0;
  for (const char of text) {
    if (char === " ") {
      count += 1;
    }
  }
  return count;
}
function toPaintedText(text) {
  return text.replaceAll(NO_BREAK_HYPHEN, PAINTED_HYPHEN);
}
export {
  FONT_KERNING_MODE,
  countCompressibleSpaces,
  getFontKerningMode,
  getRunFontKerningMode,
  toPaintedText
};
