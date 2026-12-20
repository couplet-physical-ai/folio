// src/prosemirror/commands/paragraph.ts
import {
  getParagraphAlignment,
  getStyleId,
  getParagraphTabs,
  getParagraphBidi
} from "../extensions/core/ParagraphExtension.js";
import { isInList, getListInfo } from "../extensions/features/ListExtension.js";
import { singletonManager } from "../schema/index.js";
var cmds = singletonManager;
function setAlignment(alignment) {
  return cmds.requireCommand("setAlignment")(alignment);
}
var alignLeft = cmds.requireCommand("alignLeft")();
var alignCenter = cmds.requireCommand("alignCenter")();
var alignRight = cmds.requireCommand("alignRight")();
var alignJustify = cmds.requireCommand("alignJustify")();
function setLineSpacing(value, rule = "auto") {
  return cmds.requireCommand("setLineSpacing")(value, rule);
}
var singleSpacing = cmds.requireCommand("singleSpacing")();
var oneAndHalfSpacing = cmds.requireCommand("oneAndHalfSpacing")();
var doubleSpacing = cmds.requireCommand("doubleSpacing")();
function increaseIndent(amount = 720) {
  return cmds.requireCommand("increaseIndent")(amount);
}
function decreaseIndent(amount = 720) {
  return cmds.requireCommand("decreaseIndent")(amount);
}
function setIndentLeft(twips) {
  return cmds.requireCommand("setIndentLeft")(twips);
}
function setIndentRight(twips) {
  return cmds.requireCommand("setIndentRight")(twips);
}
function setIndentFirstLine(twips, hanging) {
  return cmds.requireCommand("setIndentFirstLine")(twips, hanging);
}
var toggleBulletList = cmds.requireCommand("toggleBulletList")();
var toggleNumberedList = cmds.requireCommand("toggleNumberedList")();
var increaseListLevel = cmds.requireCommand("increaseListLevel")();
var decreaseListLevel = cmds.requireCommand("decreaseListLevel")();
var removeList = cmds.requireCommand("removeList")();
var restartNumbering = cmds.requireCommand("restartNumbering")();
var continueNumbering = cmds.requireCommand("continueNumbering")();
function setNumberingValue(value) {
  return cmds.requireCommand("setNumberingValue")(value);
}
function setSpaceBefore(twips) {
  return cmds.requireCommand("setSpaceBefore")(twips);
}
function setSpaceAfter(twips) {
  return cmds.requireCommand("setSpaceAfter")(twips);
}
function applyStyle(styleId, resolvedAttrs) {
  return cmds.requireCommand("applyStyle")(styleId, resolvedAttrs);
}
var clearStyle = cmds.requireCommand("clearStyle")();
function insertSectionBreak(breakType) {
  return cmds.requireCommand("insertSectionBreak")(breakType);
}
var removeSectionBreak = cmds.requireCommand("removeSectionBreak")();
function addTabStop(position, alignment = "left", leader = "none") {
  return cmds.requireCommand("addTabStop")(position, alignment, leader);
}
function removeTabStop(position) {
  return cmds.requireCommand("removeTabStop")(position);
}
var toggleBidi = cmds.requireCommand("toggleBidi")();
var setRtl = cmds.requireCommand("setRtl")();
var setLtr = cmds.requireCommand("setLtr")();
var generateTableOfContents = (options) => cmds.requireCommand("generateTOC")(options);
export {
  addTabStop,
  alignCenter,
  alignJustify,
  alignLeft,
  alignRight,
  applyStyle,
  clearStyle,
  continueNumbering,
  decreaseIndent,
  decreaseListLevel,
  doubleSpacing,
  generateTableOfContents,
  getListInfo,
  getParagraphAlignment,
  getParagraphBidi,
  getParagraphTabs,
  getStyleId,
  increaseIndent,
  increaseListLevel,
  insertSectionBreak,
  isInList,
  oneAndHalfSpacing,
  removeList,
  removeSectionBreak,
  removeTabStop,
  restartNumbering,
  setAlignment,
  setIndentFirstLine,
  setIndentLeft,
  setIndentRight,
  setLineSpacing,
  setLtr,
  setNumberingValue,
  setRtl,
  setSpaceAfter,
  setSpaceBefore,
  singleSpacing,
  toggleBidi,
  toggleBulletList,
  toggleNumberedList
};
