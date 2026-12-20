// src/layout-bridge/convert/flowBorders.ts
import { statesNoBorder } from "@stll/docx-core/model";
import { hasCompoundTableBorderBands } from "../../layout-engine/measure/tableBorderBands.js";
import { cssBorderStyle } from "../../utils/borderCss.js";
import { resolveColor } from "../../utils/colorResolver.js";
import { pointsToPixels } from "../../utils/units.js";
function borderWidthToPixels(eighthsOfPoint) {
  return pointsToPixels(eighthsOfPoint / 8);
}
function convertBorderSpecToLayout(border, theme) {
  if (border.style === undefined || statesNoBorder(border.style)) {
    return;
  }
  const result = {
    style: cssBorderStyle(border.style),
    width: border.size === undefined ? 1 : borderWidthToPixels(border.size),
    color: border.color ? resolveColor(border.color, theme) : "#000000"
  };
  if (border.space !== undefined) {
    result.space = pointsToPixels(border.space);
  }
  return result;
}
function convertCellBorderSpecToLayout(border, theme) {
  const converted = convertBorderSpecToLayout(border, theme);
  if (!converted)
    return;
  const { style } = border;
  if (hasCompoundTableBorderBands(style) || style === "dotDash" || style === "dashSmallGap" || style === "dotDotDash" || style === "dashed" || style === "dashDotStroked")
    return { ...converted, authoredStyle: style };
  return converted;
}
export {
  convertBorderSpecToLayout,
  convertCellBorderSpecToLayout
};
