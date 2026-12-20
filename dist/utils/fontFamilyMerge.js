// src/utils/fontFamilyMerge.ts
var FONT_FAMILY_PAIRS = [
  ["ascii", "asciiTheme"],
  ["hAnsi", "hAnsiTheme"],
  ["eastAsia", "eastAsiaTheme"],
  ["cs", "csTheme"]
];
var isFontFamilyPairKey = (key) => key === "ascii" || key === "asciiTheme" || key === "hAnsi" || key === "hAnsiTheme" || key === "eastAsia" || key === "eastAsiaTheme" || key === "cs" || key === "csTheme";
function mergeFontFamily(target, source) {
  const result = {};
  const src = source;
  const replacesAscii = source.ascii !== undefined || source.asciiTheme !== undefined;
  const replacesHAnsi = source.hAnsi !== undefined || source.hAnsiTheme !== undefined;
  const replacesEastAsia = source.eastAsia !== undefined || source.eastAsiaTheme !== undefined;
  const replacesCs = source.cs !== undefined || source.csTheme !== undefined;
  if (target) {
    for (const key of Object.keys(target)) {
      if (replacesAscii && (key === "ascii" || key === "asciiTheme") || replacesHAnsi && (key === "hAnsi" || key === "hAnsiTheme") || replacesEastAsia && (key === "eastAsia" || key === "eastAsiaTheme") || replacesCs && (key === "cs" || key === "csTheme")) {
        continue;
      }
      result[key] = target[key];
    }
  }
  for (const [explicit, theme] of FONT_FAMILY_PAIRS) {
    if (src[explicit] === undefined && src[theme] === undefined) {
      continue;
    }
    if (src[explicit] !== undefined) {
      result[explicit] = src[explicit];
    }
    if (src[theme] !== undefined) {
      result[theme] = src[theme];
    }
  }
  for (const key of Object.keys(src)) {
    if (!isFontFamilyPairKey(key) && src[key] !== undefined) {
      result[key] = src[key];
    }
  }
  return result;
}
export {
  mergeFontFamily
};
