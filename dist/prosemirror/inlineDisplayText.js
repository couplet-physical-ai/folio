// src/prosemirror/inlineDisplayText.ts
import { decodeOoxmlSymbolCharacter } from "../utils/ooxmlSymbol.js";
import {
  expectFieldAttrs,
  expectPreservedXmlAttrs,
  expectSymbolAttrs
} from "./attrs/index.js";
var isNoteReferenceText = (node) => node.isText && node.marks.some((mark) => mark.type.name === "footnoteRef");
var getInlineDisplayToken = (node) => {
  if (isNoteReferenceText(node))
    return "";
  if (node.type.name === "field")
    return expectFieldAttrs(node).displayText;
  if (node.type.name === "preservedXml")
    return expectPreservedXmlAttrs(node).text;
  if (node.isText)
    return node.text ?? "";
  if (node.type.name === "tab")
    return "\t";
  if (node.type.name === "hardBreak")
    return `
`;
  if (node.type.name === "symbol")
    return decodeOoxmlSymbolCharacter(expectSymbolAttrs(node).char) ?? "";
  return null;
};
var getInlineDisplayText = (paragraph) => {
  let text = "";
  paragraph.descendants((node) => {
    const token = getInlineDisplayToken(node);
    if (token === null)
      return true;
    text += token;
    return false;
  });
  return text;
};
export {
  getInlineDisplayText,
  getInlineDisplayToken,
  isNoteReferenceText
};
