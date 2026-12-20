// src/prosemirror/conversion/runShadingMark.ts
import { knownThemeColor } from "@stll/docx-core/model";
function shadingToRunShadingAttrs(shading) {
  if (!shading || shading.pattern === "nil") {
    return null;
  }
  const isSolid = shading.pattern === "solid";
  const fill = isSolid ? shading.color ?? shading.fill : shading.fill;
  if (!fill || fill.auto || !fill.rgb && !fill.themeColor) {
    return null;
  }
  const attrs = {};
  if (fill.rgb) {
    attrs.rgb = fill.rgb;
  }
  const themeColor = fill.themeColor && knownThemeColor(fill.themeColor);
  if (themeColor) {
    attrs.themeColor = themeColor;
  }
  if (fill.themeTint) {
    attrs.themeTint = fill.themeTint;
  }
  if (fill.themeShade) {
    attrs.themeShade = fill.themeShade;
  }
  if (!isSolid && shading.pattern && shading.pattern !== "clear") {
    attrs.pattern = shading.pattern;
    if (shading.color?.rgb) {
      attrs.patternColor = shading.color.rgb;
    }
  }
  return attrs;
}
function runShadingAttrsToShading(attrs) {
  const fill = {};
  if (attrs.rgb) {
    fill.rgb = attrs.rgb;
  }
  if (attrs.themeColor) {
    fill.themeColor = attrs.themeColor;
  }
  if (attrs.themeTint) {
    fill.themeTint = attrs.themeTint;
  }
  if (attrs.themeShade) {
    fill.themeShade = attrs.themeShade;
  }
  const shading = {};
  if (Object.keys(fill).length > 0) {
    shading.fill = fill;
  }
  if (attrs.pattern) {
    shading.pattern = attrs.pattern;
  }
  if (attrs.patternColor) {
    shading.color = { rgb: attrs.patternColor };
  }
  return shading;
}
export {
  runShadingAttrsToShading,
  shadingToRunShadingAttrs
};
