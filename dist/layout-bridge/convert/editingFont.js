// src/layout-bridge/convert/editingFont.ts
import {
  buildDocumentFontFacts
} from "../../fonts/documentFontFacts.js";
import {
  buildFontAlternates
} from "../../fonts/fontAlternates.js";
import {
  readModel
} from "../../types/documentModel.js";
import { resolveFontFamily } from "../../utils/fontResolver.js";
import { extractRunFormatting } from "./runMarkFormatting.js";
var editingFontContextOf = (document, embeddedFontFamilyMap) => {
  const fontTable = document && readModel(document).package.fontTable;
  return {
    theme: document?.package.theme,
    fontAlternates: buildFontAlternates(fontTable),
    embeddedFontFamilyMap,
    documentFontFacts: buildDocumentFontFacts(fontTable)
  };
};
var GENERIC_FAMILIES = new Set([
  "sans-serif",
  "serif",
  "monospace",
  "cursive"
]);
var editingFontFamily = (mark, context) => {
  const run = extractRunFormatting([mark], context.theme, context.fontAlternates);
  const stack = (family, alternateFontName) => family === undefined ? [] : resolveFontFamily(family, {
    alternateFontName,
    embeddedFontFamilyMap: context.embeddedFontFamilyMap,
    documentFontFacts: context.documentFontFacts
  }).cssFallback.split(",").map((entry) => entry.trim()).filter((entry) => entry.length > 0);
  const families = [
    ...stack(run.fontFamily, run.alternateFontFamily),
    ...stack(run.eastAsiaFontFamily, run.eastAsiaAlternateFontFamily)
  ];
  if (families.length === 0)
    return null;
  const named = [
    ...new Set(families.filter((family) => !GENERIC_FAMILIES.has(family)))
  ];
  const generic = families.find((family) => GENERIC_FAMILIES.has(family));
  return [...named, ...generic === undefined ? [] : [generic]].join(", ");
};
export {
  editingFontContextOf,
  editingFontFamily
};
