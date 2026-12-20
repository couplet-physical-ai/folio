// src/prosemirror/commands/table.ts
import { getTableContext, isInTable } from "../extensions/nodes/TableExtension.js";
import { singletonManager } from "../schema/index.js";
var cmds = singletonManager;
function insertTable(rows, cols) {
  return cmds.requireCommand("insertTable")(rows, cols);
}
function addRowAbove(state, dispatch) {
  return cmds.requireCommand("addRowAbove")()(state, dispatch);
}
function addRowBelow(state, dispatch) {
  return cmds.requireCommand("addRowBelow")()(state, dispatch);
}
function deleteRow(state, dispatch) {
  return cmds.requireCommand("deleteRow")()(state, dispatch);
}
function addColumnLeft(state, dispatch) {
  return cmds.requireCommand("addColumnLeft")()(state, dispatch);
}
function addColumnRight(state, dispatch) {
  return cmds.requireCommand("addColumnRight")()(state, dispatch);
}
function deleteColumn(state, dispatch) {
  return cmds.requireCommand("deleteColumn")()(state, dispatch);
}
function deleteTable(state, dispatch) {
  return cmds.requireCommand("deleteTable")()(state, dispatch);
}
function selectTable(state, dispatch) {
  return cmds.requireCommand("selectTable")()(state, dispatch);
}
function selectRow(state, dispatch) {
  return cmds.requireCommand("selectRow")()(state, dispatch);
}
function selectColumn(state, dispatch) {
  return cmds.requireCommand("selectColumn")()(state, dispatch);
}
function mergeCells(state, dispatch) {
  return cmds.requireCommand("mergeCells")()(state, dispatch);
}
function splitCell(state, dispatch) {
  return cmds.requireCommand("splitCell")()(state, dispatch);
}
function setCellBorder(side, spec, clearOthers) {
  return cmds.requireCommand("setCellBorder")(side, spec, clearOthers);
}
function setTableBorderPreset(preset) {
  return cmds.requireCommand("setTableBorderPreset")(preset);
}
function setTableBorders(preset, borderSpec) {
  return cmds.requireCommand("setTableBorders")(preset, borderSpec);
}
function removeTableBorders(state, dispatch) {
  return cmds.requireCommand("removeTableBorders")()(state, dispatch);
}
function setAllTableBorders(state, dispatch, borderSpec) {
  return cmds.requireCommand("setAllTableBorders")(borderSpec)(state, dispatch);
}
function setOutsideTableBorders(state, dispatch, borderSpec) {
  return cmds.requireCommand("setOutsideTableBorders")(borderSpec)(state, dispatch);
}
function setInsideTableBorders(state, dispatch, borderSpec) {
  return cmds.requireCommand("setInsideTableBorders")(borderSpec)(state, dispatch);
}
function setCellVerticalAlign(align) {
  return cmds.requireCommand("setCellVerticalAlign")(align);
}
function setCellMargins(margins) {
  return cmds.requireCommand("setCellMargins")(margins);
}
function setCellTextDirection(direction) {
  return cmds.requireCommand("setCellTextDirection")(direction);
}
function toggleNoWrap() {
  return cmds.requireCommand("toggleNoWrap")();
}
function setRowHeight(height, rule) {
  return cmds.requireCommand("setRowHeight")(height, rule);
}
function toggleHeaderRow() {
  return cmds.requireCommand("toggleHeaderRow")();
}
function distributeColumns() {
  return cmds.requireCommand("distributeColumns")();
}
function autoFitContents() {
  return cmds.requireCommand("autoFitContents")();
}
function setTableProperties(props) {
  return cmds.requireCommand("setTableProperties")(props);
}
function applyTableStyle(styleData) {
  return cmds.requireCommand("applyTableStyle")(styleData);
}
function setCellFillColor(color) {
  return cmds.requireCommand("setCellFillColor")(color);
}
function setTableBorderColor(color) {
  return cmds.requireCommand("setTableBorderColor")(color);
}
function setTableBorderWidth(size) {
  return cmds.requireCommand("setTableBorderWidth")(size);
}
export {
  addColumnLeft,
  addColumnRight,
  addRowAbove,
  addRowBelow,
  applyTableStyle,
  autoFitContents,
  deleteColumn,
  deleteRow,
  deleteTable,
  distributeColumns,
  getTableContext,
  insertTable,
  isInTable,
  mergeCells,
  removeTableBorders,
  selectColumn,
  selectRow,
  selectTable,
  setAllTableBorders,
  setCellBorder,
  setCellFillColor,
  setCellMargins,
  setCellTextDirection,
  setCellVerticalAlign,
  setInsideTableBorders,
  setOutsideTableBorders,
  setRowHeight,
  setTableBorderColor,
  setTableBorderPreset,
  setTableBorderWidth,
  setTableBorders,
  setTableProperties,
  splitCell,
  toggleHeaderRow,
  toggleNoWrap
};
