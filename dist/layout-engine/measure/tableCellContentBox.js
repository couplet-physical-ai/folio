// src/layout-engine/measure/tableCellContentBox.ts
import { panic } from "better-result";
import { resolveTableCellPadding } from "../types.js";
var alignmentOffset = (verticalAlign, spare) => {
  switch (verticalAlign) {
    case "bottom":
      return spare;
    case "center":
      return spare / 2;
    case "top":
    case undefined:
      return 0;
    default:
      return panic(`Unknown cell vertical alignment: ${String(verticalAlign)}`);
  }
};
var tableCellContentBox = ({
  cell,
  measuredHeight,
  boxHeight,
  insets
}) => {
  const padding = resolveTableCellPadding(cell);
  const innerTop = insets.top + padding.top;
  const innerBottom = Math.max(innerTop, boxHeight - insets.bottom - padding.bottom);
  const spare = Math.max(0, boxHeight - insets.top - insets.bottom - measuredHeight);
  const clipTop = Math.min(insets.top, boxHeight);
  return {
    contentTop: innerTop + alignmentOffset(cell?.verticalAlign, Math.max(0, spare)),
    innerTop,
    innerBottom,
    clip: {
      top: clipTop,
      bottom: Math.max(clipTop, boxHeight - insets.bottom)
    }
  };
};
var tableCellTurnCentre = ({
  boxWidth,
  boxHeight,
  bands
}) => ({
  x: (boxWidth + bands.left - bands.right) / 2,
  y: (boxHeight + bands.top - bands.bottom) / 2
});
export {
  tableCellContentBox,
  tableCellTurnCentre
};
