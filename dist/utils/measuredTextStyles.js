// src/utils/measuredTextStyles.ts
var MEASURED_TEXT_STYLES = {
  fontWeight: "normal",
  fontStyle: "normal",
  fontVariant: "normal",
  fontStretch: "normal",
  fontFeatureSettings: "normal",
  fontVariationSettings: "normal",
  fontSizeAdjust: "none",
  letterSpacing: "0px",
  wordSpacing: "0px",
  textIndent: "0px",
  textTransform: "none",
  textRendering: "auto"
};
var applyMeasuredTextStyles = (element) => {
  for (const property of Object.keys(MEASURED_TEXT_STYLES))
    element.style[property] = MEASURED_TEXT_STYLES[property];
};
export {
  MEASURED_TEXT_STYLES,
  applyMeasuredTextStyles
};
