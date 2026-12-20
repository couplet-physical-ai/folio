// src/utils/cssString.ts
var cssString = (value) => `"${value.replaceAll("\\", "\\\\").replaceAll('"', "\\\"").replaceAll(`
`, "\\A ").replaceAll("\r", "\\D ").replaceAll("\f", "\\C ")}"`;
export {
  cssString
};
