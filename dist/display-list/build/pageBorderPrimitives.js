// src/display-list/build/pageBorderPrimitives.ts
import { cssBorderStyle } from "../../utils/borderCss.js";
import { resolveColor } from "../../utils/colorResolver.js";
import { eighthsToPixels, pointsToPixels } from "../../utils/units.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { resolveBorderStroke } from "./strokes.js";
var HAIRLINE_WIDTH_PX = 1;
var SIDES = ["top", "right", "bottom", "left"];
var shouldRender = (pageNumber, display) => {
  const rule = display ?? "allPages";
  switch (rule) {
    case "firstPage":
      return pageNumber === 1;
    case "notFirstPage":
      return pageNumber !== 1;
    case "allPages":
      return true;
    default:
      return true;
  }
};
var spacePx = (border) => border?.space === undefined ? 0 : pointsToPixels(border.space);
var strokeOf = (border, theme, context) => {
  if (!border) {
    return;
  }
  const { stroke, unresolvedColor } = resolveBorderStroke({
    width: border.size === undefined || border.size === 0 ? HAIRLINE_WIDTH_PX : eighthsToPixels(border.size),
    style: cssBorderStyle(border.style),
    color: resolveColor(border.color, theme)
  });
  if (unresolvedColor !== undefined) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
      pageIndex: context.pageIndex,
      detail: `page border colour ${unresolvedColor}`
    });
  }
  return stroke;
};
var paintPageBorders = ({
  page,
  borders,
  theme,
  context
}) => {
  if (!shouldRender(page.number, borders.display)) {
    return [];
  }
  const strokes = {
    top: strokeOf(borders.top, theme, context),
    right: strokeOf(borders.right, theme, context),
    bottom: strokeOf(borders.bottom, theme, context),
    left: strokeOf(borders.left, theme, context)
  };
  if (SIDES.every((side) => strokes[side] === undefined)) {
    return [];
  }
  const insetPx = (side) => {
    const border = borders[side];
    if ((borders.offsetFrom ?? "text") === "page") {
      return spacePx(border);
    }
    const marginPx = page.margins[side];
    return Math.max(0, marginPx - spacePx(border) - (strokes[side]?.thicknessPx ?? 0));
  };
  const leftPx = insetPx("left");
  const topPx = insetPx("top");
  const rightPx = page.size.w - insetPx("right");
  const bottomPx = page.size.h - insetPx("bottom");
  const primitives = [];
  for (const side of SIDES) {
    const stroke = strokes[side];
    if (stroke === undefined) {
      continue;
    }
    const half = stroke.thicknessPx / 2;
    switch (side) {
      case "top":
        primitives.push({
          kind: "line",
          x1Px: leftPx,
          y1Px: topPx + half,
          x2Px: rightPx,
          y2Px: topPx + half,
          stroke
        });
        break;
      case "bottom":
        primitives.push({
          kind: "line",
          x1Px: leftPx,
          y1Px: bottomPx - half,
          x2Px: rightPx,
          y2Px: bottomPx - half,
          stroke
        });
        break;
      case "left":
        primitives.push({
          kind: "line",
          x1Px: leftPx + half,
          y1Px: topPx,
          x2Px: leftPx + half,
          y2Px: bottomPx,
          stroke
        });
        break;
      case "right":
        primitives.push({
          kind: "line",
          x1Px: rightPx - half,
          y1Px: topPx,
          x2Px: rightPx - half,
          y2Px: bottomPx,
          stroke
        });
        break;
      default:
    }
  }
  return primitives;
};
export {
  paintPageBorders
};
