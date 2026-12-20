// src/prosemirror/conversion/effectiveTableCellFormatting.ts
import { resolveColor } from "../../utils/colorResolver.js";
import { resolveShadingFill } from "../../utils/formatToStyle.js";
var DEFAULT_TABLE_CELL_MARGIN_TWIPS = {
  top: 0,
  right: 108,
  bottom: 0,
  left: 108
};
var renderedCellMargins = ({
  cell,
  table
}) => ({
  top: cell?.top ?? table?.top ?? DEFAULT_TABLE_CELL_MARGIN_TWIPS.top,
  right: cell?.right ?? table?.right ?? DEFAULT_TABLE_CELL_MARGIN_TWIPS.right,
  bottom: cell?.bottom ?? table?.bottom ?? DEFAULT_TABLE_CELL_MARGIN_TWIPS.bottom,
  left: cell?.left ?? table?.left ?? DEFAULT_TABLE_CELL_MARGIN_TWIPS.left
});
var TABLE_BORDER_SIDES = [
  "top",
  "bottom",
  "left",
  "right",
  "insideH",
  "insideV",
  "topLeftToBottomRight",
  "topRightToBottomLeft"
];
var resolveEffectiveTableCellFormatting = ({
  directFormatting,
  styleFormatting,
  wholeTableStyleFormatting,
  tableBorders,
  position,
  gridWidthPercent,
  defaultMargins,
  theme
}) => {
  const width = resolveEffectiveWidth(directFormatting, gridWidthPercent);
  const background = resolveEffectiveBackground({
    directFormatting,
    styleFormatting,
    theme
  });
  const borders = resolveEffectiveBorders({
    directFormatting,
    styleFormatting,
    tableBorders,
    position,
    theme
  });
  const margins = resolveEffectiveMargins({
    directFormatting,
    styleFormatting,
    defaultMargins
  });
  const verticalAlign = resolveEffectiveVerticalAlign({
    directFormatting,
    styleFormatting,
    wholeTableStyleFormatting
  });
  return { width, background, borders, margins, verticalAlign };
};
var resolveEffectiveVerticalAlign = ({
  directFormatting,
  styleFormatting,
  wholeTableStyleFormatting
}) => {
  if (directFormatting?.verticalAlign !== undefined) {
    return directFormatting.verticalAlign;
  }
  const wholeTable = wholeTableStyleFormatting?.verticalAlign;
  if (wholeTable === "center" || wholeTable === "bottom") {
    return wholeTable;
  }
  return styleFormatting?.verticalAlign ?? wholeTable;
};
var resolveEffectiveWidth = (directFormatting, gridWidthPercent) => {
  const directWidth = directFormatting?.width;
  if (directWidth) {
    return {
      type: "value",
      source: "direct",
      value: directWidth.value,
      widthType: directWidth.type
    };
  }
  if (gridWidthPercent !== undefined) {
    return {
      type: "value",
      source: "grid",
      value: gridWidthPercent,
      widthType: "pct"
    };
  }
  return { type: "none" };
};
var resolveEffectiveBackground = ({
  directFormatting,
  styleFormatting,
  theme
}) => {
  const directShading = directFormatting?.shading;
  if (directShading !== undefined) {
    return resolveBackgroundColor({
      shading: directShading,
      source: "direct",
      theme
    });
  }
  const styleShading = styleFormatting?.shading;
  if (styleShading !== undefined) {
    return resolveBackgroundColor({
      shading: styleShading,
      source: "style",
      theme
    });
  }
  return { type: "none", source: "none" };
};
var resolveBackgroundColor = ({
  shading,
  source,
  theme
}) => {
  const rgb = resolveShadingFill(shading, theme).replace(/^#/u, "");
  if (!rgb) {
    return { type: "none", source };
  }
  return { type: "color", source, rgb };
};
var resolveEffectiveBorders = ({
  directFormatting,
  styleFormatting,
  tableBorders,
  position,
  theme
}) => {
  const baseBorders = tableBorders ? {
    top: position.isFirstRow ? tableBorders.top : tableBorders.insideH,
    bottom: position.isLastRow ? tableBorders.bottom : tableBorders.insideH,
    left: position.isFirstColumn ? tableBorders.left : tableBorders.insideV,
    right: position.isLastColumn ? tableBorders.right : tableBorders.insideV
  } : undefined;
  const styleBorders = styleFormatting?.borders;
  const directBorders = directFormatting?.borders;
  const borders = baseBorders || styleBorders || directBorders ? { ...baseBorders, ...styleBorders, ...directBorders } : undefined;
  return resolveThemedBorderColors(borders, theme);
};
var resolveEffectiveMargins = ({
  directFormatting,
  styleFormatting,
  defaultMargins
}) => {
  if (directFormatting?.margins) {
    return cellMarginsToAttrs(directFormatting.margins);
  }
  if (styleFormatting?.margins) {
    return cellMarginsToAttrs(styleFormatting.margins);
  }
  return defaultMargins;
};
var rowExceptionCellMargins = (tableDefaults, exception) => exception === undefined ? tableDefaults : { ...tableDefaults, ...cellMarginsToAttrs(exception) };
var cellMarginsToAttrs = (margins) => {
  const result = {};
  if (margins.top?.value !== undefined) {
    result.top = margins.top.value;
  }
  if (margins.bottom?.value !== undefined) {
    result.bottom = margins.bottom.value;
  }
  if (margins.left?.value !== undefined) {
    result.left = margins.left.value;
  }
  if (margins.right?.value !== undefined) {
    result.right = margins.right.value;
  }
  return result;
};
var resolveThemedBorderColors = (borders, theme) => {
  if (!borders || !theme?.colorScheme) {
    return borders;
  }
  let resolved;
  for (const side of TABLE_BORDER_SIDES) {
    const border = borders[side];
    if (!border?.color?.themeColor || border.color.auto) {
      continue;
    }
    resolved ??= { ...borders };
    resolved[side] = {
      ...border,
      color: {
        rgb: resolveColor(border.color, theme).replace(/^#/u, "")
      }
    };
  }
  return resolved ?? borders;
};
export {
  cellMarginsToAttrs,
  renderedCellMargins,
  resolveEffectiveTableCellFormatting,
  rowExceptionCellMargins
};
