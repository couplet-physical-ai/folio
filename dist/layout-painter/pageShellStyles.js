// src/layout-painter/pageShellStyles.ts
import { DEFAULT_FONT_FAMILY } from "../layout-engine/measure/measureHelpers.js";
import { resolveFontFamily } from "../utils/fontResolver.js";
import {
  MEASURED_TEXT_STYLES
} from "../utils/measuredTextStyles.js";
var pageShellStyles = (width, height, options) => ({
  position: "relative",
  width: `${width}px`,
  height: `${height}px`,
  backgroundColor: options.backgroundColor ?? "var(--doc-canvas, #ffffff)",
  color: "var(--doc-canvas-text, #000)",
  overflow: "hidden",
  border: "none",
  boxShadow: "none",
  outline: "none",
  fontFamily: resolveFontFamily(DEFAULT_FONT_FAMILY, options).cssFallback,
  fontSize: `${11 * 96 / 72}px`,
  ...MEASURED_TEXT_STYLES
});
var applyPageShellStyles = (element, width, height, options) => {
  const styles = pageShellStyles(width, height, options);
  for (const property of Object.keys(styles))
    element.style[property] = styles[property];
};
export {
  applyPageShellStyles,
  pageShellStyles
};
