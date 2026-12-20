// src/layout-painter/documentColors.ts
var HEX_COLOR_RE = /^#?[0-9a-f]{6}$/iu;
var BLACK_TEXT_COLOR = "#000000";
var WHITE_TEXT_COLOR = "#FFFFFF";
var BLACK_LUMINANCE = 0;
var WHITE_LUMINANCE = 1;
var CONTRAST_OFFSET = 0.05;
var AUTHORED_BACKGROUND_COLOR_VAR = "--doc-authored-background-color";
var AUTHORED_TEXT_COLOR_VAR = "--doc-run-color";
var setAuthoredTextColor = (style, color) => {
  style.color = color;
  style.setProperty(AUTHORED_TEXT_COLOR_VAR, color);
};
var setAuthoredBackgroundColor = (style, color) => {
  style.backgroundColor = color;
  style.setProperty(AUTHORED_BACKGROUND_COLOR_VAR, color);
};
function normalizeHexColor(color) {
  const trimmed = color.trim();
  if (!HEX_COLOR_RE.test(trimmed)) {
    return null;
  }
  return `#${trimmed.replace(/^#/u, "").toUpperCase()}`;
}
function relativeLuminance(hexColor) {
  const normalized = normalizeHexColor(hexColor);
  if (!normalized) {
    return null;
  }
  const hex = normalized.slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [red, green, blue] = channels;
  if (red === undefined || green === undefined || blue === undefined) {
    return null;
  }
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrastRatio(luminanceA, luminanceB) {
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + CONTRAST_OFFSET) / (darker + CONTRAST_OFFSET);
}
function getAutomaticTextColorForBackground(backgroundColor) {
  if (!backgroundColor) {
    return;
  }
  const luminance = relativeLuminance(backgroundColor);
  if (luminance === null) {
    return;
  }
  const blackContrast = contrastRatio(luminance, BLACK_LUMINANCE);
  const whiteContrast = contrastRatio(luminance, WHITE_LUMINANCE);
  return blackContrast >= whiteContrast ? BLACK_TEXT_COLOR : WHITE_TEXT_COLOR;
}
export {
  AUTHORED_BACKGROUND_COLOR_VAR,
  AUTHORED_TEXT_COLOR_VAR,
  getAutomaticTextColorForBackground,
  setAuthoredBackgroundColor,
  setAuthoredTextColor
};
