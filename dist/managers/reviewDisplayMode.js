// src/managers/reviewDisplayMode.ts
var REVIEW_DISPLAY_MODES = [
  "all-markup",
  "final",
  "original"
];
var REVIEW_DISPLAY_MODE_VIEWS = {
  "all-markup": "all-markup",
  final: "no-markup",
  original: "original"
};
var reviewDisplayModeToDisplayMode = (mode) => REVIEW_DISPLAY_MODE_VIEWS[mode];
export {
  REVIEW_DISPLAY_MODES,
  reviewDisplayModeToDisplayMode
};
