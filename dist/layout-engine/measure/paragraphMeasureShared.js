// src/layout-engine/measure/paragraphMeasureShared.ts
import { getHorizontalScaleFactor } from "../../utils/horizontalScale.js";
import { isFloatingImageRun } from "../types.js";
import { getListMarkerInlineWidth } from "./listMarkerWidth.js";
import {
  buildRunFontStyle,
  DEFAULT_FONT_FAMILY,
  ptToPx
} from "./measureHelpers.js";
import { getFontMetrics, measureTextWidth } from "./measureProvider.js";
var DEFAULT_FONT_SIZE = 11;
var DEFAULT_LINE_HEIGHT_MULTIPLIER = 1;
var WIDTH_TOLERANCE = 0.5;
var getParagraphLineGeometry = (block, maxWidth) => {
  const indent = block.attrs?.indent;
  const indentLeft = indent?.left ?? 0;
  const indentRight = indent?.right ?? 0;
  const firstLineOffset = (indent?.firstLine ?? 0) - (indent?.hanging ?? 0);
  const bodyContentWidth = Math.max(1, maxWidth - indentLeft - indentRight);
  let baseFirstLineWidth = Math.max(1, bodyContentWidth - firstLineOffset);
  const markerInlineWidth = getListMarkerInlineWidth(block);
  if (markerInlineWidth > 0) {
    baseFirstLineWidth = Math.max(1, baseFirstLineWidth - markerInlineWidth);
  }
  return {
    indentLeft,
    firstLineOffset,
    bodyContentWidth,
    baseFirstLineWidth,
    markerInlineWidth
  };
};
var LINE_WIDTH_GRID = 1024;
var canonicalLineWidth = (width) => Math.round(Math.max(0, width) * LINE_WIDTH_GRID) / LINE_WIDTH_GRID;
function runToFontStyle(run) {
  return buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE);
}
function isTextRun(run) {
  return run.kind === "text";
}
function isTabRun(run) {
  return run.kind === "tab";
}
function isImageRun(run) {
  return run.kind === "image";
}
function isLineBreakRun(run) {
  return run.kind === "lineBreak";
}
function isFieldRun(run) {
  return run.kind === "field";
}
function measuredFieldText(run, fieldValues) {
  const resolved = run.pmStart === undefined ? undefined : fieldValues.get(run.pmStart);
  return resolved ?? { type: "fixed", text: run.fallback ?? "" };
}
function fieldMeasureText(run, fieldValues) {
  const measured = measuredFieldText(run, fieldValues);
  return measured.type === "fixed" ? measured.text : measured.measureText;
}
var checkboxSide = (style) => ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE) * getFontMetrics(style).singleLineRatio;
var measureFieldWidth = (run, text, style = runToFontStyle(run)) => run.resultShape === "checkbox" ? checkboxSide(style) * getHorizontalScaleFactor(run.horizontalScale) : measureTextWidth(text, style);
function isMathRun(run) {
  return run.kind === "math";
}
function isEmptyTextRun(run) {
  return !run.text || run.text.replace(/\u00a0/gu, " ").trim().length === 0;
}
function isBlockLayoutImageRun(run) {
  if (isFloatingImageRun(run)) {
    return false;
  }
  return run.wrapType === "topAndBottom" || run.displayMode === "block";
}
function isSpaceOrTab(char) {
  return char === " " || char === "\t";
}
export {
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT_MULTIPLIER,
  WIDTH_TOLERANCE,
  canonicalLineWidth,
  checkboxSide,
  fieldMeasureText,
  getParagraphLineGeometry,
  isBlockLayoutImageRun,
  isEmptyTextRun,
  isFieldRun,
  isImageRun,
  isLineBreakRun,
  isMathRun,
  isSpaceOrTab,
  isTabRun,
  isTextRun,
  measureFieldWidth,
  measuredFieldText,
  runToFontStyle
};
