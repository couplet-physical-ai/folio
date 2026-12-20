// src/docx/shadingParser.ts
import { isValidHexColor } from "../utils/colorResolver.js";
import { readAttributeBag } from "./attributeRemainder.js";
import { narrowEnum, ShadingPatternSchema } from "./parserEnums.js";
import { SHADING_ATTRIBUTES } from "./propertyElementAttributes.js";
import { parseThemeColorAttribute } from "./themeColorAttribute.js";
import { getAttribute } from "./xmlParser.js";
var AUTOMATIC_COLOR = "auto";
var NO_SHADING_PATTERN = "nil";
var statesNoShading = (shading) => shading?.pattern === NO_SHADING_PATTERN;
var parseHexColor = (value) => {
  if (value === AUTOMATIC_COLOR) {
    return { auto: true };
  }
  if (value && isValidHexColor(value)) {
    return { rgb: value };
  }
  return;
};
function parseShading(shd, context) {
  if (!shd) {
    return;
  }
  const props = {};
  const color = parseHexColor(getAttribute(shd, "w", "color"));
  if (color) {
    props.color = color;
  }
  const fill = parseHexColor(getAttribute(shd, "w", "fill"));
  if (fill) {
    props.fill = fill;
  }
  const element = shd.name ?? "w:shd";
  const themeColor = parseThemeColorAttribute({
    raw: getAttribute(shd, "w", "themeColor"),
    element,
    context
  });
  if (themeColor !== undefined) {
    props.color ??= {};
    props.color.themeColor = themeColor;
  }
  const themeTint = getAttribute(shd, "w", "themeTint");
  if (themeTint) {
    props.color ??= {};
    props.color.themeTint = themeTint;
  }
  const themeShade = getAttribute(shd, "w", "themeShade");
  if (themeShade) {
    props.color ??= {};
    props.color.themeShade = themeShade;
  }
  const themeFill = parseThemeColorAttribute({
    raw: getAttribute(shd, "w", "themeFill"),
    element,
    context
  });
  if (themeFill !== undefined) {
    props.fill ??= {};
    props.fill.themeColor = themeFill;
  }
  const themeFillTint = getAttribute(shd, "w", "themeFillTint");
  if (themeFillTint) {
    props.fill ??= {};
    props.fill.themeTint = themeFillTint;
  }
  const themeFillShade = getAttribute(shd, "w", "themeFillShade");
  if (themeFillShade) {
    props.fill ??= {};
    props.fill.themeShade = themeFillShade;
  }
  const pattern = narrowEnum(getAttribute(shd, "w", "val"), ShadingPatternSchema);
  if (pattern) {
    props.pattern = pattern;
  }
  if (Object.keys(props).length === 0) {
    return;
  }
  const preservedAttributes = readAttributeBag(shd, SHADING_ATTRIBUTES);
  if (preservedAttributes) {
    props.preservedAttributes = preservedAttributes;
  }
  return props;
}
export {
  parseShading,
  statesNoShading
};
