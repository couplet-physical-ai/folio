// src/docx/storyPlainText.ts
import { blockPlainText } from "./blockPlainText.js";
var getDocumentText = (body) => blockPlainText(body.content);
var getWordCount = (body) => {
  const words = getDocumentText(body).trim().split(/\s+/u);
  return words.length > 0 && words[0] !== "" ? words.length : 0;
};
var getCharacterCount = (body) => getDocumentText(body).length;
var getTableText = (table) => blockPlainText([table]);
var getTextBoxText = (textBox) => blockPlainText(textBox.content);
var getHeaderFooterText = (headerFooter) => blockPlainText(headerFooter.content);
var getFootnoteText = (footnote) => blockPlainText(footnote.content);
var getEndnoteText = (endnote) => blockPlainText(endnote.content);
export {
  getCharacterCount,
  getDocumentText,
  getEndnoteText,
  getFootnoteText,
  getHeaderFooterText,
  getTableText,
  getTextBoxText,
  getWordCount
};
