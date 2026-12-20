// src/content-controls/checkboxDisplay.ts
import {
  findChildByNamespaceUri,
  getAttributeByNamespaceUri,
  NAMESPACES,
  OOXML_NAMESPACE_SCOPE,
  parseXml,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "../docx/xmlParser.js";
var CHECKBOX_NAMESPACE_URIS = new Set([
  NAMESPACES.w14,
  ...WORDPROCESSINGML_NAMESPACE_URIS
]);
var DEFAULT_CHECKED_CHARACTER = "2612";
var DEFAULT_UNCHECKED_CHARACTER = "2610";
var DEFAULT_CHECKBOX_FONT = "MS Gothic";
var HEX_CODE_POINT = /^[\dA-Fa-f]{1,6}$/u;
var MAX_CHECKBOX_PROPERTIES_CHARACTERS = 65536;
var defaultDisplay = (checked) => ({
  type: "symbol",
  char: checked ? DEFAULT_CHECKED_CHARACTER : DEFAULT_UNCHECKED_CHARACTER,
  font: DEFAULT_CHECKBOX_FONT
});
var checkboxDisplayContent = (checkboxXml, checked) => {
  if (!checkboxXml || checkboxXml.length > MAX_CHECKBOX_PROPERTIES_CHARACTERS) {
    return defaultDisplay(checked);
  }
  let root;
  try {
    root = parseXml(checkboxXml, OOXML_NAMESPACE_SCOPE);
  } catch {
    return defaultDisplay(checked);
  }
  const checkbox = findChildByNamespaceUri(root, CHECKBOX_NAMESPACE_URIS, "checkbox");
  const state = findChildByNamespaceUri(checkbox, CHECKBOX_NAMESPACE_URIS, checked ? "checkedState" : "uncheckedState");
  const rawCharacter = getAttributeByNamespaceUri(state, CHECKBOX_NAMESPACE_URIS, "val");
  if (!rawCharacter || !HEX_CODE_POINT.test(rawCharacter)) {
    return defaultDisplay(checked);
  }
  const codePoint = Number.parseInt(rawCharacter, 16);
  if (!Number.isInteger(codePoint) || codePoint > 1114111 || codePoint >= 55296 && codePoint <= 57343) {
    return defaultDisplay(checked);
  }
  const font = getAttributeByNamespaceUri(state, CHECKBOX_NAMESPACE_URIS, "font") ?? DEFAULT_CHECKBOX_FONT;
  if (codePoint <= 65535) {
    return {
      type: "symbol",
      char: codePoint.toString(16).toUpperCase().padStart(4, "0"),
      font
    };
  }
  return { type: "text", text: String.fromCodePoint(codePoint) };
};
export {
  checkboxDisplayContent
};
