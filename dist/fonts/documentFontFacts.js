// src/fonts/documentFontFacts.ts
import { boundedContentIdentity } from "../utils/boundedContentIdentity.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var normalizeFontName = (name) => name.trim().toLowerCase();

class OwnedDocumentFontFacts {
  #fontsByName;
  cacheIdentity;
  constructor(fontsByName) {
    this.#fontsByName = fontsByName;
    this.cacheIdentity = cacheIdentityForEntries(fontsByName);
    Object.freeze(this);
  }
  fontInfoOf(name) {
    return this.#fontsByName.get(normalizeFontName(name));
  }
}
var BASIC_LATIN = 1;
var LATIN_EXTENDED_A = 1 << 2;
var REQUIRED_LATIN_RANGES = BASIC_LATIN | LATIN_EXTENDED_A;
var ANSI_CHARSET = "00";
var latinStyleOf = (font) => {
  if (font.pitch !== "variable" || font.charset?.val?.trim() !== ANSI_CHARSET)
    return;
  const ranges = font.sig?.usb0?.trim();
  const panose = font.panose1?.trim();
  if (!ranges || !/^[0-9a-f]{8}$/iu.test(ranges) || (Number.parseInt(ranges, 16) & REQUIRED_LATIN_RANGES) !== REQUIRED_LATIN_RANGES || !panose || !/^02[0-9a-f]{18}$/iu.test(panose))
    return;
  switch (panose.slice(2, 4).toUpperCase()) {
    case "0B":
      return font.family === "swiss" ? "normal-sans" : undefined;
    case "05":
      return font.family === "roman" ? "obtuse-square-cove" : undefined;
    default:
      return;
  }
};
var buildDocumentFontFacts = (fontTable) => {
  if (!fontTable?.fonts.length) {
    return;
  }
  const fontsByName = new Map;
  for (const font of fontTable.fonts) {
    const latinStyle = latinStyleOf(font);
    for (const name of [font.name, font.altName ?? ""]) {
      const normalized = normalizeFontName(name);
      if (normalized && !fontsByName.has(normalized)) {
        fontsByName.set(normalized, Object.freeze({
          ...latinStyle === undefined ? {} : { latinStyle },
          ...font.family === undefined ? {} : { family: font.family },
          ...font.pitch === undefined ? {} : { pitch: font.pitch },
          ...font.charset === undefined ? {} : { charset: Object.freeze({ ...font.charset }) }
        }));
      }
    }
  }
  return new OwnedDocumentFontFacts(fontsByName);
};
var cacheIdentityForEntries = (facts) => {
  const entries = [...facts].sort(([left], [right]) => {
    if (left < right)
      return -1;
    if (left > right)
      return 1;
    return 0;
  });
  return boundedContentIdentity(canonicalJson(entries));
};
var documentFontFactsCacheIdentity = (facts) => facts?.cacheIdentity;
var documentFontInfoOf = (fontName, facts) => facts?.fontInfoOf(fontName);
export {
  buildDocumentFontFacts,
  documentFontFactsCacheIdentity,
  documentFontInfoOf
};
