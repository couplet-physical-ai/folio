// src/layout-engine/measure/floatingTablePosition.ts
import { largestSideMargins } from "./floatingZones.js";
import { resolveLegacyTableLeadingCellInset } from "./tableInlinePlacement.js";
var hasRaisedTableWrap = (block) => {
  if (block.kind !== "table" || block.floating?.vertAnchor !== "text") {
    return false;
  }
  const { tblpY, tblpYSpec, topFromText } = block.floating;
  return (tblpYSpec === undefined ? tblpY ?? 0 : 0) < (topFromText ?? 0);
};
var isFacingTable = (block) => block.kind === "table" && (block.floating?.tblpXSpec === "inside" || block.floating?.tblpXSpec === "outside");
var isTextAnchoredTable = (block) => block?.kind === "table" && block.floating?.vertAnchor === "text";
function resolveFloatingTableX(anchor, justification, tableWidth, contentWidth, pageNumber = 1) {
  const spec = anchor.tblpXSpec;
  if (spec === "inside" || spec === "outside") {
    const isInsideLeft = pageNumber % 2 !== 0;
    return spec === "inside" === isInsideLeft ? 0 : contentWidth - tableWidth;
  }
  if (spec === "left") {
    return 0;
  }
  if (spec === "right") {
    return contentWidth - tableWidth;
  }
  if (spec === "center") {
    return (contentWidth - tableWidth) / 2;
  }
  if (anchor.tblpX !== undefined) {
    return anchor.tblpX;
  }
  if (justification === "center") {
    return (contentWidth - tableWidth) / 2;
  }
  if (justification === "right") {
    return contentWidth - tableWidth;
  }
  return 0;
}
function resolveFloatingTablePageX({
  anchor,
  table,
  tableWidth,
  marginWidth,
  pageWidth,
  marginLeft,
  textFrameWidth,
  textFrameLeft,
  pageNumber
}) {
  let frameWidth = marginWidth;
  let frameLeft = marginLeft;
  switch (anchor.horzAnchor) {
    case "page":
      frameWidth = pageWidth;
      frameLeft = 0;
      break;
    case "text":
      frameWidth = textFrameWidth;
      frameLeft = textFrameLeft;
      break;
    case "margin":
    case undefined:
      break;
    default:
      anchor.horzAnchor;
  }
  const resolvedX = frameLeft + resolveFloatingTableX(anchor, table.justification, tableWidth, frameWidth, pageNumber);
  const leadingCellInset = (anchor.horzAnchor === "margin" || anchor.horzAnchor === undefined) && anchor.tblpXSpec === undefined && anchor.tblpX === undefined && (table.justification ?? "left") === "left" && table.bidi !== true ? resolveLegacyTableLeadingCellInset(table) : 0;
  const maxX = Math.max(0, pageWidth - tableWidth);
  return Math.max(0, Math.min(resolvedX - leadingCellInset, maxX));
}
function resolveFloatingTableWrapMargins({
  exclusionLeft,
  exclusionRight,
  frameWidth
}) {
  if (exclusionRight <= 0 || exclusionLeft >= frameWidth) {
    return { leftMargin: 0, rightMargin: 0 };
  }
  const margins = largestSideMargins(exclusionLeft, exclusionRight, frameWidth);
  return {
    leftMargin: Math.min(margins.leftMargin, frameWidth),
    rightMargin: Math.min(margins.rightMargin, frameWidth)
  };
}
function resolveFloatingTableY({
  anchor,
  tableHeight,
  pageHeight,
  marginTop,
  marginBottom
}) {
  if (!anchor) {
    return;
  }
  const spec = anchor.tblpYSpec;
  const frameTop = anchor.vertAnchor === "page" ? 0 : marginTop;
  if (spec === undefined) {
    const offset = anchor.tblpY;
    if (offset === undefined) {
      return;
    }
    return anchor.vertAnchor === "text" ? { frame: "anchor", top: offset } : { frame: "page", top: frameTop + offset };
  }
  if (anchor.vertAnchor === "text") {
    return { frame: "anchor", top: 0 };
  }
  const contentHeight = Math.max(0, pageHeight - marginTop - marginBottom);
  switch (spec) {
    case "top":
      return { frame: "page", top: frameTop };
    case "center":
      return {
        frame: "page",
        top: frameTop + (contentHeight - tableHeight) / 2
      };
    case "bottom":
      return { frame: "page", top: frameTop + contentHeight - tableHeight };
    case "inside":
    case "outside":
    case "inline":
      return { frame: "anchor", top: 0 };
    default:
      return spec;
  }
}
export {
  hasRaisedTableWrap,
  isFacingTable,
  isTextAnchoredTable,
  resolveFloatingTablePageX,
  resolveFloatingTableWrapMargins,
  resolveFloatingTableX,
  resolveFloatingTableY
};
