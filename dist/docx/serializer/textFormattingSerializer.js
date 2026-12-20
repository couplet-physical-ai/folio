// src/docx/serializer/textFormattingSerializer.ts
import { escapeXmlAttribute, serializeOnOffElement } from "@stll/docx-core";
import { themeColorToken } from "@stll/docx-core/model";
import { serializeSequenceChildren } from "@stll/docx-core/schema";
import { HIGHLIGHT_COLOR_VALUES } from "../../types/documentEnumValues.js";
import { isValidHexColor } from "../../utils/colorResolver.js";
import { roundHorizontalScalePercentForSerialization } from "../../utils/horizontalScale.js";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import { intAttr } from "./xmlUtils.js";
var VALID_HIGHLIGHT_COLORS = new Set(HIGHLIGHT_COLOR_VALUES);
function serializeColorElement(color) {
  if (!color) {
    return "";
  }
  const { auto, rgb, themeColor, themeTint, themeShade } = color;
  const attrs = [];
  if (auto) {
    attrs.push('w:val="auto"');
  } else if (rgb && isValidHexColor(rgb)) {
    attrs.push(`w:val="${escapeXmlAttribute(rgb)}"`);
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
  return attrs.length === 0 ? "" : `<w:color ${attrs.join(" ")}/>`;
}
function serializeShading(shading) {
  if (!shading) {
    return "";
  }
  const { pattern, color, fill, preservedAttributes } = shading;
  const attrs = [];
  if (pattern) {
    attrs.push(`w:val="${escapeXmlAttribute(pattern)}"`);
  } else {
    attrs.push('w:val="clear"');
  }
  if (color) {
    const patternColor = color;
    const { rgb, auto, themeColor, themeTint, themeShade } = patternColor;
    if (rgb && isValidHexColor(rgb)) {
      attrs.push(`w:color="${escapeXmlAttribute(rgb)}"`);
    } else if (auto) {
      attrs.push('w:color="auto"');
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
  if (fill) {
    const fillColor = fill;
    const { rgb, auto, themeColor, themeTint, themeShade } = fillColor;
    if (rgb && isValidHexColor(rgb)) {
      attrs.push(`w:fill="${escapeXmlAttribute(rgb)}"`);
    } else if (auto) {
      attrs.push('w:fill="auto"');
    }
    if (themeColor) {
      attrs.push(`w:themeFill="${escapeXmlAttribute(themeColorToken(themeColor))}"`);
    }
    if (themeTint) {
      attrs.push(`w:themeFillTint="${escapeXmlAttribute(themeTint)}"`);
    }
    if (themeShade) {
      attrs.push(`w:themeFillShade="${escapeXmlAttribute(themeShade)}"`);
    }
  }
  const written = serializePreservedAttributes(attrs, preservedAttributes);
  return written.length === 0 ? "" : `<w:shd ${written.join(" ")}/>`;
}
var numberTag = (name, value) => value === undefined ? "" : `<w:${name} w:val="${intAttr(value)}"/>`;
var serializeFontFamily = (fontFamily) => {
  if (!fontFamily) {
    return "";
  }
  const exhaustiveFontFamily = fontFamily;
  const {
    ascii,
    hAnsi,
    eastAsia,
    cs: complexScript,
    hint,
    asciiTheme,
    hAnsiTheme,
    eastAsiaTheme,
    csTheme
  } = exhaustiveFontFamily;
  const attrs = [];
  if (ascii) {
    attrs.push(`w:ascii="${escapeXmlAttribute(ascii)}"`);
  }
  if (hAnsi) {
    attrs.push(`w:hAnsi="${escapeXmlAttribute(hAnsi)}"`);
  }
  if (eastAsia) {
    attrs.push(`w:eastAsia="${escapeXmlAttribute(eastAsia)}"`);
  }
  if (complexScript) {
    attrs.push(`w:cs="${escapeXmlAttribute(complexScript)}"`);
  }
  if (hint) {
    attrs.push(`w:hint="${escapeXmlAttribute(hint)}"`);
  }
  if (asciiTheme) {
    attrs.push(`w:asciiTheme="${escapeXmlAttribute(asciiTheme)}"`);
  }
  if (hAnsiTheme) {
    attrs.push(`w:hAnsiTheme="${escapeXmlAttribute(hAnsiTheme)}"`);
  }
  if (eastAsiaTheme) {
    attrs.push(`w:eastAsiaTheme="${escapeXmlAttribute(eastAsiaTheme)}"`);
  }
  if (csTheme) {
    attrs.push(`w:cstheme="${escapeXmlAttribute(csTheme)}"`);
  }
  return attrs.length === 0 ? "" : `<w:rFonts ${attrs.join(" ")}/>`;
};
var serializeUnderline = (underline) => {
  if (!underline) {
    return "";
  }
  const exhaustiveUnderline = underline;
  const { style, color } = exhaustiveUnderline;
  const attrs = [`w:val="${style}"`];
  if (color) {
    const exhaustiveColor = color;
    const {
      rgb,
      themeColor,
      themeTint,
      themeShade,
      auto: _auto
    } = exhaustiveColor;
    if (rgb && isValidHexColor(rgb)) {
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
  return `<w:u ${attrs.join(" ")}/>`;
};
var serializeLanguage = (language) => {
  if (!language) {
    return "";
  }
  const exhaustiveLanguage = language;
  const { val, eastAsia, bidi } = exhaustiveLanguage;
  const attrs = [];
  if (val) {
    attrs.push(`w:val="${escapeXmlAttribute(val)}"`);
  }
  if (eastAsia) {
    attrs.push(`w:eastAsia="${escapeXmlAttribute(eastAsia)}"`);
  }
  if (bidi) {
    attrs.push(`w:bidi="${escapeXmlAttribute(bidi)}"`);
  }
  return attrs.length === 0 ? "" : `<w:lang ${attrs.join(" ")}/>`;
};
function serializeTextFormatting(input, owned = []) {
  const formatting = input ?? {};
  const {
    bold,
    boldCs,
    italic,
    italicCs,
    underline,
    strike,
    doubleStrike,
    vertAlign,
    smallCaps,
    allCaps,
    hidden,
    noProof,
    color,
    highlight,
    shading,
    fontSize,
    fontSizeCs,
    fontFamily,
    language,
    spacing,
    position,
    scale,
    kerning,
    effect,
    emphasisMark,
    emboss,
    imprint,
    outline,
    shadow,
    rtl,
    cs,
    styleId,
    preserved
  } = formatting;
  const namedHighlight = highlight && VALID_HIGHLIGHT_COLORS.has(highlight) ? highlight : undefined;
  const customHighlightHex = highlight && !namedHighlight && !shading ? highlight.replace(/^#/u, "") : "";
  const customHighlightShadingXml = /^[0-9a-fA-F]{6}$/u.test(customHighlightHex) ? `<w:shd w:val="clear" w:color="auto" w:fill="${customHighlightHex}"/>` : "";
  const parts = serializeSequenceChildren({
    container: "run-properties",
    modelled: [
      ...owned,
      [
        "rStyle",
        styleId ? `<w:rStyle w:val="${escapeXmlAttribute(styleId)}"/>` : ""
      ],
      ["rFonts", serializeFontFamily(fontFamily)],
      ["b", serializeOnOffElement(bold, "b")],
      ["bCs", serializeOnOffElement(boldCs, "bCs")],
      ["i", serializeOnOffElement(italic, "i")],
      ["iCs", serializeOnOffElement(italicCs, "iCs")],
      ["caps", serializeOnOffElement(allCaps, "caps")],
      ["smallCaps", serializeOnOffElement(smallCaps, "smallCaps")],
      ["strike", serializeOnOffElement(strike, "strike")],
      ["dstrike", serializeOnOffElement(doubleStrike, "dstrike")],
      ["outline", serializeOnOffElement(outline, "outline")],
      ["shadow", serializeOnOffElement(shadow, "shadow")],
      ["emboss", serializeOnOffElement(emboss, "emboss")],
      ["imprint", serializeOnOffElement(imprint, "imprint")],
      ["noProof", serializeOnOffElement(noProof, "noProof")],
      ["vanish", serializeOnOffElement(hidden, "vanish")],
      ["color", serializeColorElement(color)],
      ["spacing", numberTag("spacing", spacing)],
      ["w", numberTag("w", roundHorizontalScalePercentForSerialization(scale))],
      ["kern", numberTag("kern", kerning)],
      ["position", numberTag("position", position)],
      ["sz", numberTag("sz", fontSize)],
      ["szCs", numberTag("szCs", fontSizeCs)],
      [
        "highlight",
        namedHighlight ? `<w:highlight w:val="${namedHighlight}"/>` : ""
      ],
      ["u", serializeUnderline(underline)],
      ["effect", effect ? `<w:effect w:val="${effect}"/>` : ""],
      ["shd", serializeShading(shading) || customHighlightShadingXml],
      ["vertAlign", vertAlign ? `<w:vertAlign w:val="${vertAlign}"/>` : ""],
      ["rtl", serializeOnOffElement(rtl, "rtl")],
      ["cs", serializeOnOffElement(cs, "cs")],
      ["em", emphasisMark ? `<w:em w:val="${emphasisMark}"/>` : ""],
      ["lang", serializeLanguage(language)]
    ],
    preserved
  });
  if (parts.length === 0) {
    return input !== undefined && Object.keys(input).length === 0 ? "<w:rPr/>" : "";
  }
  return `<w:rPr>${parts.join("")}</w:rPr>`;
}
export {
  serializeShading,
  serializeTextFormatting
};
