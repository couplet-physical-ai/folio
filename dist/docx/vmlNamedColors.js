// src/docx/vmlNamedColors.ts
var VML_NAMED_COLOR_HEX = {
  black: "000000",
  white: "FFFFFF",
  red: "FF0000",
  green: "008000",
  blue: "0000FF",
  yellow: "FFFF00",
  gray: "808080",
  grey: "808080",
  silver: "C0C0C0",
  maroon: "800000",
  purple: "800080",
  fuchsia: "FF00FF",
  lime: "00FF00",
  olive: "808000",
  navy: "000080",
  teal: "008080",
  aqua: "00FFFF"
};
var VML_NAMED_COLOR_MAP = new Map(Object.entries(VML_NAMED_COLOR_HEX));
var resolveVmlNamedColor = (value) => VML_NAMED_COLOR_MAP.get(value.trim().toLowerCase());
var isSupportedVmlNamedColor = (value) => VML_NAMED_COLOR_MAP.has(value.trim().toLowerCase());
export {
  VML_NAMED_COLOR_HEX,
  isSupportedVmlNamedColor,
  resolveVmlNamedColor
};
