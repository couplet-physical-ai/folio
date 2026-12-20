// src/docx/serializer/borderSerializer.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { borderStyleToken, themeColorToken } from "@stll/docx-core/model";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import { intAttr } from "./xmlUtils.js";
function serializeBorder(input, elementName) {
  if (!input) {
    return "";
  }
  const border = input;
  const {
    style,
    color,
    size,
    space,
    shadow,
    frame,
    artRelationshipId,
    topLeftArtRelationshipId,
    topRightArtRelationshipId,
    bottomLeftArtRelationshipId,
    bottomRightArtRelationshipId,
    preservedAttributes
  } = border;
  const attrs = [
    `w:val="${escapeXmlAttribute(borderStyleToken(style))}"`
  ];
  if (size !== undefined) {
    attrs.push(`w:sz="${intAttr(size)}"`);
  }
  if (space !== undefined) {
    attrs.push(`w:space="${intAttr(space)}"`);
  }
  if (color) {
    const exhaustiveColor = color;
    const { auto, rgb, themeColor, themeTint, themeShade } = exhaustiveColor;
    if (auto) {
      attrs.push('w:color="auto"');
    } else if (rgb) {
      attrs.push(`w:color="${escapeXmlAttribute(rgb)}"`);
    }
    if (themeColor) {
      attrs.push(`w:themeColor="${escapeXmlAttribute(themeColorToken(themeColor))}"`);
    }
    if (themeTint) {
      attrs.push(`w:themeTint="${escapeXmlAttribute(themeTint)}"`);
    }
    if (themeShade) {
      attrs.push(`w:themeShade="${escapeXmlAttribute(themeShade)}"`);
    }
  }
  if (shadow !== undefined) {
    attrs.push(`w:shadow="${shadow ? "1" : "0"}"`);
  }
  if (frame !== undefined) {
    attrs.push(`w:frame="${frame ? "1" : "0"}"`);
  }
  if (artRelationshipId) {
    attrs.push(`r:id="${escapeXmlAttribute(artRelationshipId)}"`);
  }
  if (topLeftArtRelationshipId) {
    attrs.push(`r:topLeft="${escapeXmlAttribute(topLeftArtRelationshipId)}"`);
  }
  if (topRightArtRelationshipId) {
    attrs.push(`r:topRight="${escapeXmlAttribute(topRightArtRelationshipId)}"`);
  }
  if (bottomLeftArtRelationshipId) {
    attrs.push(`r:bottomLeft="${escapeXmlAttribute(bottomLeftArtRelationshipId)}"`);
  }
  if (bottomRightArtRelationshipId) {
    attrs.push(`r:bottomRight="${escapeXmlAttribute(bottomRightArtRelationshipId)}"`);
  }
  return `<w:${elementName} ${serializePreservedAttributes(attrs, preservedAttributes).join(" ")}/>`;
}
export {
  serializeBorder
};
