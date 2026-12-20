// src/prosemirror/schema/marks.ts
var TRACKED_CHANGE_PROVENANCE_VALUES = ["user", "suggested"];
var COMPLEX_SCRIPT_RUN_PROPERTY_KEYS = [
  "boldCs",
  "italicCs",
  "fontSizeCs"
];
var RUN_FORMATTING_BOOLEAN_PROPERTIES = [
  "bold",
  "boldCs",
  "italic",
  "italicCs",
  "strike",
  "doubleStrike",
  "smallCaps",
  "allCaps",
  "hidden",
  "noProof",
  "emboss",
  "imprint",
  "outline",
  "shadow",
  "rtl",
  "cs"
];
var RUN_FORMATTING_VALUE_PROPERTIES = [
  "underline",
  "vertAlign",
  "color",
  "highlight",
  "shading",
  "fontSize",
  "fontSizeCs",
  "fontFamily",
  "language",
  "spacing",
  "position",
  "scale",
  "kerning",
  "effect",
  "emphasisMark"
];
var RUN_FORMATTING_PROPERTY_SPECS = {
  bold: "boolean",
  boldCs: "boolean",
  italic: "boolean",
  italicCs: "boolean",
  underline: "value",
  strike: "boolean",
  doubleStrike: "boolean",
  vertAlign: "value",
  smallCaps: "boolean",
  allCaps: "boolean",
  hidden: "boolean",
  noProof: "boolean",
  color: "value",
  highlight: "value",
  shading: "value",
  fontSize: "value",
  fontSizeCs: "value",
  fontFamily: "value",
  language: "value",
  spacing: "value",
  position: "value",
  scale: "value",
  kerning: "value",
  effect: "value",
  emphasisMark: "value",
  emboss: "boolean",
  imprint: "boolean",
  outline: "boolean",
  shadow: "boolean",
  rtl: "boolean",
  cs: "boolean",
  styleId: "style"
};
export {
  COMPLEX_SCRIPT_RUN_PROPERTY_KEYS,
  RUN_FORMATTING_BOOLEAN_PROPERTIES,
  RUN_FORMATTING_PROPERTY_SPECS,
  RUN_FORMATTING_VALUE_PROPERTIES,
  TRACKED_CHANGE_PROVENANCE_VALUES
};
