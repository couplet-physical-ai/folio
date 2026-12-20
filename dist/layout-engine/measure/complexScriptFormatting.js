// src/layout-engine/measure/complexScriptFormatting.ts
var resolveComplexScriptFormatting = (source) => ({
  ...source.complexScriptFontFamily !== undefined ? { fontFamily: source.complexScriptFontFamily } : {},
  ...source.complexScriptAlternateFontFamily !== undefined ? { alternateFontFamily: source.complexScriptAlternateFontFamily } : {},
  ...source.complexScriptFontSize !== undefined ? { fontSize: source.complexScriptFontSize } : {},
  ...source.complexScriptBold !== undefined ? { bold: source.complexScriptBold } : {},
  ...source.complexScriptItalic !== undefined ? { italic: source.complexScriptItalic } : {}
});
var applyComplexScriptFormatting = (base, source) => {
  const result = { ...base, ...resolveComplexScriptFormatting(source) };
  if (source.complexScriptFontFamily !== undefined && source.complexScriptAlternateFontFamily === undefined) {
    delete result.alternateFontFamily;
  }
  return result;
};
var hasComplexScriptFormatting = (source) => source.complexScriptFontFamily !== undefined || source.complexScriptAlternateFontFamily !== undefined || source.complexScriptFontSize !== undefined || source.complexScriptBold !== undefined || source.complexScriptItalic !== undefined;
export {
  applyComplexScriptFormatting,
  hasComplexScriptFormatting,
  resolveComplexScriptFormatting
};
