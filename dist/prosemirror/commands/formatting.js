// src/prosemirror/commands/formatting.ts
import {
  isHyperlinkActive,
  getHyperlinkAttrs,
  getSelectedText
} from "../extensions/marks/HyperlinkExtension.js";
import {
  isMarkActive,
  getMarkAttr,
  clearFormatting,
  createSetMarkCommand,
  createRemoveMarkCommand
} from "../extensions/marks/markUtils.js";
import { textFormattingToMarks as _textFormattingToMarks } from "../extensions/marks/markUtils.js";
import { schema, singletonManager } from "../schema/index.js";
function textFormattingToMarks(formatting) {
  return _textFormattingToMarks(formatting, schema);
}
var cmds = singletonManager;
var toggleBold = cmds.requireCommand("toggleBold")();
var toggleItalic = cmds.requireCommand("toggleItalic")();
var toggleUnderline = cmds.requireCommand("toggleUnderline")();
var toggleStrike = cmds.requireCommand("toggleStrike")();
var toggleSuperscript = cmds.requireCommand("toggleSuperscript")();
var toggleSubscript = cmds.requireCommand("toggleSubscript")();
function setTextColor(attrs) {
  return cmds.requireCommand("setTextColor")(attrs);
}
var clearTextColor = cmds.requireCommand("clearTextColor")();
function setHighlight(color) {
  return cmds.requireCommand("setHighlight")(color);
}
var clearHighlight = cmds.requireCommand("clearHighlight")();
function setFontSize(size) {
  return cmds.requireCommand("setFontSize")(size);
}
var clearFontSize = cmds.requireCommand("clearFontSize")();
function setFontFamily(fontName) {
  return cmds.requireCommand("setFontFamily")(fontName);
}
var clearFontFamily = cmds.requireCommand("clearFontFamily")();
function setUnderlineStyle(style, color) {
  return cmds.requireCommand("setUnderlineStyle")(style, color);
}
function setHyperlink(href, tooltip) {
  return cmds.requireCommand("setHyperlink")(href, tooltip);
}
var removeHyperlink = cmds.requireCommand("removeHyperlink")();
function insertHyperlink(text, href, tooltip) {
  return cmds.requireCommand("insertHyperlink")(text, href, tooltip);
}
export {
  clearFontFamily,
  clearFontSize,
  clearFormatting,
  clearHighlight,
  clearTextColor,
  createRemoveMarkCommand,
  createSetMarkCommand,
  getHyperlinkAttrs,
  getMarkAttr,
  getSelectedText,
  insertHyperlink,
  isHyperlinkActive,
  isMarkActive,
  removeHyperlink,
  setFontFamily,
  setFontSize,
  setHighlight,
  setHyperlink,
  setTextColor,
  setUnderlineStyle,
  textFormattingToMarks,
  toggleBold,
  toggleItalic,
  toggleStrike,
  toggleSubscript,
  toggleSuperscript,
  toggleUnderline
};
