// src/display-list/build/colors.ts
import { BLACK, WHITE } from "../primitives.js";
var DOC_CANVAS = WHITE;
var DOC_CANVAS_TEXT = BLACK;
var SUGGESTION_COLOR = {
  r: 109,
  g: 59,
  b: 214,
  a: 1
};
var TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };
var AUTOMATIC_COLOR_VALUES = new Set([
  "auto",
  "windowtext",
  "currentcolor",
  "inherit"
]);
var NAMED_COLORS = new Map([
  ["black", "#000000"],
  ["blue", "#0000ff"],
  ["cyan", "#00ffff"],
  ["darkblue", "#000080"],
  ["darkcyan", "#008080"],
  ["darkgray", "#808080"],
  ["darkgrey", "#808080"],
  ["darkgreen", "#008000"],
  ["darkmagenta", "#800080"],
  ["darkred", "#800000"],
  ["darkyellow", "#808000"],
  ["gray", "#808080"],
  ["grey", "#808080"],
  ["green", "#00ff00"],
  ["lightgray", "#c0c0c0"],
  ["lightgrey", "#c0c0c0"],
  ["magenta", "#ff00ff"],
  ["red", "#ff0000"],
  ["silver", "#c0c0c0"],
  ["white", "#ffffff"],
  ["yellow", "#ffff00"]
]);
var DOC_CUSTOM_PROPERTIES = {
  "--doc-canvas": DOC_CANVAS,
  "--doc-canvas-text": DOC_CANVAS_TEXT,
  "--suggestion-color": SUGGESTION_COLOR
};
var HEX_PATTERN = /^#?(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/iu;
var RGB_PATTERN = /^rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/iu;
var VAR_PATTERN = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/iu;
var clampChannel = (value) => Math.min(255, Math.max(0, Math.round(value)));
var clampAlpha = (value) => Math.min(1, Math.max(0, value));
var parseHex = (raw) => {
  const hex = raw.replace(/^#/u, "");
  const expand = (part) => Number.parseInt(part.repeat(2), 16);
  if (hex.length === 3 || hex.length === 4) {
    const r = expand(hex[0]);
    const g = expand(hex[1]);
    const b = expand(hex[2]);
    const a = hex.length === 4 ? expand(hex[3]) / 255 : 1;
    return { r, g, b, a };
  }
  if (hex.length === 6 || hex.length === 8) {
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return;
};
var parseComponent = (raw, scale) => raw.endsWith("%") ? Number.parseFloat(raw) / 100 * scale : Number.parseFloat(raw);
var parseRgb = (raw) => {
  const match = RGB_PATTERN.exec(raw);
  if (!match) {
    return;
  }
  const r = clampChannel(parseComponent(match[1], 255));
  const g = clampChannel(parseComponent(match[2], 255));
  const b = clampChannel(parseComponent(match[3], 255));
  const alphaRaw = match[4];
  const a = alphaRaw === undefined ? 1 : clampAlpha(parseComponent(alphaRaw, 1));
  return { r, g, b, a };
};
var parseDisplayColor = (color) => {
  if (color === undefined) {
    return;
  }
  const trimmed = color.trim();
  if (trimmed.length === 0) {
    return;
  }
  const lower = trimmed.toLowerCase();
  if (lower === "transparent" || lower === "none") {
    return TRANSPARENT;
  }
  if (AUTOMATIC_COLOR_VALUES.has(lower)) {
    return DOC_CANVAS_TEXT;
  }
  const varMatch = VAR_PATTERN.exec(trimmed);
  if (varMatch) {
    const known = DOC_CUSTOM_PROPERTIES[varMatch[1].toLowerCase()];
    if (known) {
      return known;
    }
    return parseDisplayColor(varMatch[2]);
  }
  const named = NAMED_COLORS.get(lower);
  if (named !== undefined) {
    return parseHex(named);
  }
  if (HEX_PATTERN.test(trimmed)) {
    return parseHex(trimmed);
  }
  return parseRgb(lower);
};
export {
  DOC_CANVAS,
  DOC_CANVAS_TEXT,
  SUGGESTION_COLOR,
  TRANSPARENT,
  parseDisplayColor
};
