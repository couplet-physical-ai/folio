// src/docx/serializer/fontTableSerializer.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import { serializePreservedAttributes } from "../attributeRemainder.js";
import { serializeWithPreservedChildren } from "../containerChildren.js";
import { serializePartElement } from "./partNamespaces.js";
var serializeFontTableXml = (fontTable) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + serializePartElement({
  partPath: "word/fontTable.xml",
  rootName: "w:fonts",
  rootAttributes: serializePreservedAttributes([], fontTable.preservedAttributes).join(" "),
  baselinePrefixes: ["w"],
  sourceBindings: undefined,
  body: serializeWithPreservedChildren(fontTable.fonts.map(serializeFont), fontTable.preserved)
});
var serializeFont = (font) => {
  const parts = [];
  if (font.altName) {
    parts.push(`<w:altName w:val="${escapeXmlAttribute(font.altName)}"/>`);
  }
  if (font.panose1) {
    parts.push(`<w:panose1 w:val="${escapeXmlAttribute(font.panose1)}"/>`);
  }
  if (font.charset) {
    const attributes = [];
    if (font.charset.val !== undefined) {
      attributes.push(`w:val="${escapeXmlAttribute(font.charset.val)}"`);
    }
    if (font.charset.characterSet !== undefined) {
      attributes.push(`w:characterSet="${escapeXmlAttribute(font.charset.characterSet)}"`);
    }
    parts.push(attributes.length === 0 ? "<w:charset/>" : `<w:charset ${attributes.join(" ")}/>`);
  }
  if (font.family) {
    parts.push(`<w:family w:val="${font.family}"/>`);
  }
  if (font.pitch) {
    parts.push(`<w:pitch w:val="${font.pitch}"/>`);
  }
  if (font.sig) {
    const attrs = [];
    for (const [key, value] of Object.entries(font.sig)) {
      if (value === undefined) {
        continue;
      }
      attrs.push(`w:${key}="${escapeXmlAttribute(value)}"`);
    }
    if (attrs.length > 0) {
      parts.push(`<w:sig ${attrs.join(" ")}/>`);
    }
  }
  pushEmbed(parts, "embedRegular", font.embedRegular);
  pushEmbed(parts, "embedBold", font.embedBold);
  pushEmbed(parts, "embedItalic", font.embedItalic);
  pushEmbed(parts, "embedBoldItalic", font.embedBoldItalic);
  const attributes = serializePreservedAttributes([`w:name="${escapeXmlAttribute(font.name)}"`], font.preservedAttributes);
  const body = serializeWithPreservedChildren(parts, font.preserved);
  return `<w:font ${attributes.join(" ")}>${body}</w:font>`;
};
var pushEmbed = (parts, element, embed) => {
  if (embed === undefined) {
    return;
  }
  const attributes = [`r:id="${escapeXmlAttribute(embed.id)}"`];
  if (embed.fontKey !== undefined) {
    attributes.push(`w:fontKey="${escapeXmlAttribute(embed.fontKey)}"`);
  }
  if (embed.subsetted !== undefined) {
    attributes.push(`w:subsetted="${embed.subsetted ? "1" : "0"}"`);
  }
  parts.push(`<w:${element} ${attributes.join(" ")}/>`);
};
export {
  serializeFontTableXml
};
