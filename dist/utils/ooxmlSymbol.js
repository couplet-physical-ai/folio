// src/utils/ooxmlSymbol.ts
import { isOoxmlSymbolCharacter } from "@stll/docx-core/model";
var SYMBOL_BULLET_MAP = new Map([
  [183, "•"],
  [111, "○"],
  [167, "■"],
  [252, "✓"],
  [110, "■"],
  [113, "○"],
  [117, "◆"],
  [118, "❖"],
  [168, "✓"],
  [251, "✓"],
  [254, "✓"],
  [61623, "•"],
  [61550, "■"],
  [61551, "○"],
  [61607, "■"],
  [61692, "✓"],
  [8226, "•"],
  [9679, "●"],
  [9675, "○"],
  [9632, "■"],
  [9633, "□"],
  [9670, "◆"],
  [9671, "◇"],
  [8211, "–"],
  [8212, "—"],
  [62, ">"],
  [45, "-"]
]);
var SYMBOL_FONT_NAMES = new Set([
  "symbol",
  "wingdings",
  "wingdings 2",
  "wingdings 3",
  "webdings"
]);
var SYMBOL_DISPLAY_TWIN_CODES = new Map([
  ["symbol", new Set([61623])],
  ["wingdings", new Set([61550, 61607, 61692])]
]);
var SYMBOL_EMPTY_SQUARE_CODES = new Map([
  ["wingdings", new Set([111, 61551, 168, 61608])],
  ["wingdings 2", new Set([163, 61603])]
]);
var SYMBOL_SPACE_QUAD_BY_FONT = new Map([
  ["wingdings", " "],
  ["wingdings 2", " "],
  ["wingdings 3", " "],
  ["webdings", " "]
]);
var SYMBOL_SPACE_CODE_POINTS = new Set([
  32,
  61472
]);
var SYMBOL_SPACE_PATTERN = /[ \uF020]/gu;
var isOoxmlSymbolFont = (font) => SYMBOL_FONT_NAMES.has(font.trim().toLowerCase());
var lookupOoxmlSymbolUnicodeTwin = (codePoint) => SYMBOL_BULLET_MAP.get(codePoint);
var decodeOoxmlSymbolCharacter = (value) => isOoxmlSymbolCharacter(value) ? String.fromCodePoint(Number.parseInt(value, 16)) : null;
var displayOoxmlSymbolText = (font, text) => {
  if (!font) {
    return text;
  }
  const normalizedFont = font.trim().toLowerCase();
  const spaceQuad = SYMBOL_SPACE_QUAD_BY_FONT.get(normalizedFont);
  if (spaceQuad === undefined) {
    return text;
  }
  const spaced = text.replace(SYMBOL_SPACE_PATTERN, spaceQuad);
  const squares = SYMBOL_EMPTY_SQUARE_CODES.get(normalizedFont);
  return squares ? spaced.replace(/[\uF000-\uF0FF]/gu, (char) => squares.has(char.charCodeAt(0)) ? "◻" : char) : spaced;
};
var displayOoxmlSymbolCharacter = (font, value) => {
  if (!isOoxmlSymbolCharacter(value))
    return null;
  const codePoint = Number.parseInt(value, 16);
  const normalizedFont = font.trim().toLowerCase();
  if (SYMBOL_SPACE_CODE_POINTS.has(codePoint)) {
    const spaceQuad = SYMBOL_SPACE_QUAD_BY_FONT.get(normalizedFont);
    if (spaceQuad !== undefined) {
      return spaceQuad;
    }
  }
  if (SYMBOL_EMPTY_SQUARE_CODES.get(normalizedFont)?.has(codePoint)) {
    return "◻";
  }
  const displayTwinCodes = SYMBOL_DISPLAY_TWIN_CODES.get(normalizedFont);
  if (!displayTwinCodes?.has(codePoint)) {
    return decodeOoxmlSymbolCharacter(value);
  }
  return lookupOoxmlSymbolUnicodeTwin(codePoint) ?? decodeOoxmlSymbolCharacter(value);
};
export {
  decodeOoxmlSymbolCharacter,
  displayOoxmlSymbolCharacter,
  displayOoxmlSymbolText,
  isOoxmlSymbolFont,
  lookupOoxmlSymbolUnicodeTwin
};
