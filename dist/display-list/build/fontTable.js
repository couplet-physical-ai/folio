// src/display-list/build/fontTable.ts
import { ptToPx } from "../../layout-engine/measure/measureHelpers.js";
import { getFontMetrics } from "../../layout-engine/measure/measureProvider.js";
import {
  parseFontFamilyList,
  resolveFontFamily
} from "../../utils/fontResolver.js";
var CSS_NORMAL_WEIGHT = 400;
var CSS_BOLD_WEIGHT = 700;
var GENERIC_FAMILIES = {
  serif: "serif",
  "sans-serif": "sans-serif",
  monospace: "monospace",
  cursive: "cursive",
  fantasy: "fantasy"
};
var DEFAULT_GENERIC = "sans-serif";
var genericOf = (stack) => {
  for (let index = stack.length - 1;index >= 0; index -= 1) {
    const generic = GENERIC_FAMILIES[stack[index].toLowerCase()];
    if (generic !== undefined) {
      return generic;
    }
  }
  return DEFAULT_GENERIC;
};
var faceKey = (family, weight, italic) => `${family.toLowerCase()} ${weight} ${italic ? "i" : "r"}`;
var indexEmbeddedFonts = (faces) => {
  const byId = new Map;
  const byKey = new Map;
  for (const face of faces) {
    const id = `${face.family}:${face.weight}:${face.style}`;
    const embedded = byId.get(id) ?? { id, bytes: face.bytes };
    byId.set(id, embedded);
    const italic = face.style === "italic";
    byKey.set(faceKey(face.family, face.weight, italic), embedded);
    byKey.set(faceKey(face.originalFamily, face.weight, italic), embedded);
  }
  return byKey;
};

class FontTable {
  faces = [];
  indexByKey = new Map;
  embeddedByKey;
  constructor(embeddedFonts = []) {
    this.embeddedByKey = indexEmbeddedFonts(embeddedFonts);
  }
  intern({
    fontFamily,
    alternateFontFamily,
    bold,
    italic,
    measureStyle
  }) {
    const stack = parseFontFamilyList(resolveFontFamily(fontFamily, {
      alternateFontName: alternateFontFamily,
      embeddedFontFamilyMap: measureStyle.embeddedFontFamilyMap,
      documentFontFacts: measureStyle.documentFontFacts
    }).cssFallback);
    const family = stack.at(0) ?? fontFamily;
    const weight = bold ? CSS_BOLD_WEIGHT : CSS_NORMAL_WEIGHT;
    const isItalic = italic === true;
    const key = faceKey(family, weight, isItalic);
    const existing = this.indexByKey.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const metrics = getFontMetrics(measureStyle);
    const fontSizePx = ptToPx(measureStyle.fontSize ?? metrics.fontSize);
    const scale = fontSizePx > 0 ? 1 / fontSizePx : 0;
    const index = this.faces.length;
    const embedded = this.embeddedByKey.get(key) ?? (weight === CSS_BOLD_WEIGHT ? this.embeddedByKey.get(faceKey(family, CSS_NORMAL_WEIGHT, isItalic)) : undefined);
    this.faces.push({
      family,
      weight,
      italic: isItalic,
      generic: genericOf(stack),
      fallbacks: stack.slice(1).filter((entry) => GENERIC_FAMILIES[entry.toLowerCase()] === undefined),
      fontBoxAscentRatio: metrics.fontBoxAscent * scale,
      fontBoxDescentRatio: metrics.fontBoxDescent * scale,
      ...embedded === undefined ? {} : { embedded }
    });
    this.indexByKey.set(key, index);
    return index;
  }
  snapshot() {
    return this.faces;
  }
}
export {
  FontTable
};
