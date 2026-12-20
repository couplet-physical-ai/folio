// src/docx/borderParser.ts
import {
  borderStyleFrom,
  isBorderStyle,
  PARSE_WARNING_CODES
} from "@stll/docx-core/model";
import { readAttributeBag } from "./attributeRemainder.js";
import { BORDER_ATTRIBUTES } from "./propertyElementAttributes.js";
import { parseThemeColorAttribute } from "./themeColorAttribute.js";
import {
  getAttribute,
  parseNumericAttribute,
  parseOnOffAttribute
} from "./xmlParser.js";
var AUTOMATIC_COLOR = "auto";
var parseBorderColor = (border, context) => {
  const rgb = getAttribute(border, "w", "color");
  const themeColor = getAttribute(border, "w", "themeColor");
  const themeTint = getAttribute(border, "w", "themeTint");
  const themeShade = getAttribute(border, "w", "themeShade");
  if (rgb === null && themeColor === null && themeTint === null && themeShade === null) {
    return;
  }
  const color = {};
  if (rgb === AUTOMATIC_COLOR) {
    color.auto = true;
  } else if (rgb) {
    color.rgb = rgb;
  }
  const parsedThemeColor = parseThemeColorAttribute({
    raw: themeColor,
    element: border.name ?? "border",
    context
  });
  if (parsedThemeColor !== undefined) {
    color.themeColor = parsedThemeColor;
  }
  if (themeTint) {
    color.themeTint = themeTint;
  }
  if (themeShade) {
    color.themeShade = themeShade;
  }
  return color;
};
function parseBorderSpec(border, context) {
  if (!border) {
    return;
  }
  const rawStyle = getAttribute(border, "w", "val");
  if (!rawStyle) {
    context?.warn({
      code: PARSE_WARNING_CODES.borderWithoutValue,
      element: border.name ?? "border"
    });
    return;
  }
  if (!isBorderStyle(rawStyle)) {
    context?.warn({
      code: PARSE_WARNING_CODES.borderStyleOutsideEnum,
      element: border.name ?? "border",
      value: rawStyle
    });
  }
  const spec = { style: borderStyleFrom(rawStyle) };
  const color = parseBorderColor(border, context);
  if (color) {
    spec.color = color;
  }
  const size = parseNumericAttribute(border, "w", "sz");
  if (size !== undefined) {
    spec.size = size;
  }
  const space = parseNumericAttribute(border, "w", "space");
  if (space !== undefined) {
    spec.space = space;
  }
  const shadow = parseOnOffAttribute(border, "w", "shadow");
  if (shadow !== undefined) {
    spec.shadow = shadow;
  }
  const frame = parseOnOffAttribute(border, "w", "frame");
  if (frame !== undefined) {
    spec.frame = frame;
  }
  const artRelationshipId = getAttribute(border, "r", "id")?.trim();
  if (artRelationshipId) {
    spec.artRelationshipId = artRelationshipId;
  }
  const topLeftArtRelationshipId = getAttribute(border, "r", "topLeft")?.trim();
  if (topLeftArtRelationshipId) {
    spec.topLeftArtRelationshipId = topLeftArtRelationshipId;
  }
  const topRightArtRelationshipId = getAttribute(border, "r", "topRight")?.trim();
  if (topRightArtRelationshipId) {
    spec.topRightArtRelationshipId = topRightArtRelationshipId;
  }
  const bottomLeftArtRelationshipId = getAttribute(border, "r", "bottomLeft")?.trim();
  if (bottomLeftArtRelationshipId) {
    spec.bottomLeftArtRelationshipId = bottomLeftArtRelationshipId;
  }
  const bottomRightArtRelationshipId = getAttribute(border, "r", "bottomRight")?.trim();
  if (bottomRightArtRelationshipId) {
    spec.bottomRightArtRelationshipId = bottomRightArtRelationshipId;
  }
  const preservedAttributes = readAttributeBag(border, BORDER_ATTRIBUTES);
  if (preservedAttributes) {
    spec.preservedAttributes = preservedAttributes;
  }
  return spec;
}
export {
  parseBorderSpec
};
