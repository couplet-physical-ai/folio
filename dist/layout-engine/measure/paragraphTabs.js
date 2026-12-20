// src/layout-engine/measure/paragraphTabs.ts
import { inlineImageBoundingBox } from "../../utils/rotationBoundingBox.js";
import { isFloatingImageRun } from "../types.js";
import { automaticRunGap } from "./automaticTextSpacing.js";
import { measureMathRun } from "./mathRunMetrics.js";
import { measureTextWidth } from "./measureProvider.js";
import {
  fieldMeasureText,
  isBlockLayoutImageRun,
  isFieldRun,
  isImageRun,
  isLineBreakRun,
  isMathRun,
  isTabRun,
  isTextRun,
  measureFieldWidth,
  runToFontStyle,
  WIDTH_TOLERANCE
} from "./paragraphMeasureShared.js";
function measureInlineWidthAfterTab(runs, tabIndex, fieldValues) {
  let width = 0;
  for (let i = tabIndex + 1;i < runs.length; i++) {
    const next = runs[i];
    if (!next || isTabRun(next) || isLineBreakRun(next)) {
      break;
    }
    if (isImageRun(next)) {
      if (isBlockLayoutImageRun(next)) {
        break;
      }
      if (!isFloatingImageRun(next)) {
        width += inlineImageBoundingBox(next).width || 0;
      }
      continue;
    }
    if (isTextRun(next)) {
      width += automaticRunGap(runs[i - 1], next);
      width += measureTextWidth(next.text || "", runToFontStyle(next));
    } else if (isFieldRun(next)) {
      width += measureFieldWidth(next, fieldMeasureText(next, fieldValues));
    } else if (isMathRun(next)) {
      width += measureMathRun(next).width;
    }
  }
  return width;
}
function hasFollowingTabOnLine(runs, tabIndex) {
  for (let i = tabIndex + 1;i < runs.length; i++) {
    const next = runs[i];
    if (!next || isLineBreakRun(next)) {
      break;
    }
    if (isImageRun(next) && isBlockLayoutImageRun(next)) {
      break;
    }
    if (isTabRun(next)) {
      return true;
    }
  }
  return false;
}
function hasPriorTabOnLine(runs, tabIndex) {
  for (let i = tabIndex - 1;i >= 0; i--) {
    const prior = runs[i];
    if (!prior || isLineBreakRun(prior) || isImageRun(prior) && isBlockLayoutImageRun(prior)) {
      break;
    }
    if (isTabRun(prior)) {
      return true;
    }
  }
  return false;
}
function defaultTabStopPastLineEnd(tab, stopX, lineRightEdgeX) {
  return (tab.alignment === "start" || tab.alignment === "default") && tab.explicit !== true && stopX > lineRightEdgeX + WIDTH_TOLERANCE;
}
function leadingSpaceWidthAfterTab(runs, tabIndex) {
  let width = 0;
  for (let i = tabIndex + 1;i < runs.length; i++) {
    const next = runs[i];
    if (!next || !isTextRun(next))
      break;
    const spaces = next.text.match(/^ +/u)?.[0] ?? "";
    if (spaces)
      width += measureTextWidth(spaces, runToFontStyle(next));
    if (spaces.length !== next.text.length)
      break;
  }
  return width;
}
function canClampTabToRightEdge(alignment, currentLineWidth, hasPriorTab, followingWidth, availableWidth) {
  if (alignment === "start" || alignment === "default") {
    return currentLineWidth > WIDTH_TOLERANCE && (hasPriorTab || followingWidth <= availableWidth);
  }
  return true;
}
function measureDecimalPrefixWidthAfterTab(runs, tabIndex, fieldValues) {
  let width = 0;
  for (let i = tabIndex + 1;i < runs.length; i++) {
    const next = runs[i];
    if (!next || isTabRun(next) || isLineBreakRun(next)) {
      break;
    }
    let text;
    if (isTextRun(next))
      text = next.text;
    else if (isFieldRun(next))
      text = fieldMeasureText(next, fieldValues);
    else if (isMathRun(next))
      text = next.plainText || "[equation]";
    else
      continue;
    const decimalIndex = text.indexOf(".");
    width += automaticRunGap(runs[i - 1], next);
    width += measureTextWidth(decimalIndex === -1 ? text : text.slice(0, decimalIndex), runToFontStyle(next));
    if (decimalIndex !== -1)
      return width;
  }
  return;
}
export {
  canClampTabToRightEdge,
  defaultTabStopPastLineEnd,
  hasFollowingTabOnLine,
  hasPriorTabOnLine,
  leadingSpaceWidthAfterTab,
  measureDecimalPrefixWidthAfterTab,
  measureInlineWidthAfterTab
};
