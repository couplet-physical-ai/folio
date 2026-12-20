// src/utils/textFormattingMerge.ts
import { mergeFontFamily } from "./fontFamilyMerge.js";
var STYLE_TOGGLE_KEYS = [
  "bold",
  "boldCs",
  "italic",
  "italicCs",
  "allCaps",
  "emboss",
  "imprint",
  "outline",
  "shadow",
  "smallCaps",
  "strike",
  "hidden"
];
function mergeStyleTextFormatting(target, source) {
  return mergeTextFormatting(target, source);
}
var withoutPreserved = (formatting) => {
  if (formatting.preserved === undefined) {
    return formatting;
  }
  const { preserved: _preserved, ...values } = formatting;
  return values;
};
function mergeTextFormatting(target, source) {
  if (!source && !target) {
    return;
  }
  if (!source) {
    return target && withoutPreserved(target);
  }
  if (!target) {
    return withoutPreserved({ ...source });
  }
  const result = { ...withoutPreserved(target) };
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (value === undefined || key === "preserved") {
      continue;
    }
    if (key === "fontFamily" && typeof value === "object") {
      result["fontFamily"] = mergeFontFamily(target.fontFamily, value);
      continue;
    }
    if (key === "color" && typeof value === "object") {
      result["color"] = value;
      continue;
    }
    if (typeof value === "object" && !Array.isArray(value)) {
      result[key] = {
        ...target[key],
        ...value
      };
      continue;
    }
    result[key] = value;
  }
  return result;
}
export {
  STYLE_TOGGLE_KEYS,
  mergeStyleTextFormatting,
  mergeTextFormatting
};
