// src/layout-engine/measure/tableInlinePlacement.ts
import { resolveTablePlacementAlignment } from "../../utils/tablePlacement.js";
import { resolveTableCellPadding } from "../types.js";
var resolveLegacyTableLeadingCellInset = (table) => {
  if (table.indentCompatibility?.type !== "legacy") {
    return 0;
  }
  const padding = resolveTableCellPadding(table.rows.at(0)?.cells.at(0));
  return table.bidi === true ? padding.right : padding.left;
};
var resolveTableInlinePlacement = (table, rowJustification) => {
  const logicalJustification = rowJustification ?? table.justification ?? "left";
  if (logicalJustification === "center") {
    return { alignment: "center" };
  }
  const offset = logicalJustification === "left" ? (table.indent ?? 0) - resolveLegacyTableLeadingCellInset(table) : 0;
  return {
    alignment: resolveTablePlacementAlignment(logicalJustification, table.bidi === true),
    offset
  };
};
var resolveTableInlineAvailableWidth = (table, frameWidth) => {
  if (table.floating !== undefined) {
    return frameWidth;
  }
  const placement = resolveTableInlinePlacement(table);
  if (placement.alignment === "center" || !Number.isFinite(placement.offset) || placement.offset <= 0) {
    return frameWidth;
  }
  return Math.max(0, frameWidth - placement.offset);
};
var resolveTableInlineOffset = ({
  table,
  rowJustification,
  frameWidth,
  tableWidth
}) => {
  const placement = resolveTableInlinePlacement(table, rowJustification);
  if (placement.alignment === "center") {
    return (frameWidth - tableWidth) / 2;
  }
  if (placement.alignment === "right") {
    return frameWidth - tableWidth - placement.offset;
  }
  return placement.offset;
};
export {
  resolveLegacyTableLeadingCellInset,
  resolveTableInlineAvailableWidth,
  resolveTableInlineOffset,
  resolveTableInlinePlacement
};
