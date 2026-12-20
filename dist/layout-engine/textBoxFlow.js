// src/layout-engine/textBoxFlow.ts
import { emuToPixels } from "../utils/units.js";
function isPageFrameRelativeAnchor(relativeTo) {
  switch (relativeTo) {
    case "page":
    case "margin":
    case "topMargin":
    case "bottomMargin":
    case "insideMargin":
    case "outsideMargin":
      return true;
    case "paragraph":
    case "line":
    case undefined:
      return false;
    default:
      return false;
  }
}
function bandVerticalFrame(relativeTo, geometry) {
  const { pageHeight, marginTop, marginBottom } = geometry;
  switch (relativeTo) {
    case "page":
      return { top: 0, bottom: pageHeight };
    case "topMargin":
    case "insideMargin":
      return { top: 0, bottom: marginTop };
    case "bottomMargin":
    case "outsideMargin":
      return { top: pageHeight - marginBottom, bottom: pageHeight };
    case "margin":
    case "paragraph":
    case "line":
    case undefined:
      return { top: marginTop, bottom: pageHeight - marginBottom };
    default:
      return { top: marginTop, bottom: pageHeight - marginBottom };
  }
}
function alignedFrameTop(align, frame, boxHeight) {
  switch (align) {
    case "center":
      return frame.top + (frame.bottom - frame.top - boxHeight) / 2;
    case "bottom":
    case "outside":
      return frame.bottom - boxHeight;
    case "top":
    case "inside":
    case undefined:
      return frame.top;
    default:
      return frame.top;
  }
}
function bandTopContentY(vertical, geometry) {
  const frame = bandVerticalFrame(vertical?.relativeTo, geometry);
  const pageTop = vertical?.posOffset !== undefined ? frame.top + emuToPixels(vertical.posOffset) : alignedFrameTop(vertical?.align, frame, geometry.boxHeight);
  return pageTop - geometry.marginTop;
}
function bandHorizontalFrame(relativeTo, geometry) {
  const {
    pageWidth,
    marginLeft,
    marginRight,
    activeColumnLeft,
    activeColumnWidth
  } = geometry;
  switch (relativeTo) {
    case "page":
      return { left: 0, right: pageWidth };
    case "leftMargin":
    case "insideMargin":
      return { left: 0, right: marginLeft };
    case "rightMargin":
    case "outsideMargin":
      return { left: pageWidth - marginRight, right: pageWidth };
    case "column":
    case undefined:
      return {
        left: activeColumnLeft,
        right: activeColumnLeft + activeColumnWidth
      };
    case "margin":
    case "character":
      return { left: marginLeft, right: pageWidth - marginRight };
    default:
      return { left: marginLeft, right: pageWidth - marginRight };
  }
}
function alignedFrameLeft(align, frame, boxWidth) {
  switch (align) {
    case "center":
      return frame.left + (frame.right - frame.left - boxWidth) / 2;
    case "right":
    case "outside":
      return frame.right - boxWidth;
    case "left":
    case "inside":
    case undefined:
      return frame.left;
    default:
      return frame.left;
  }
}
function bandFragmentX(horizontal, geometry) {
  const frame = bandHorizontalFrame(horizontal?.relativeTo, geometry);
  if (horizontal?.posOffset !== undefined) {
    return frame.left + emuToPixels(horizontal.posOffset);
  }
  return alignedFrameLeft(horizontal?.align, frame, geometry.boxWidth);
}
export {
  bandFragmentX,
  bandTopContentY,
  isPageFrameRelativeAnchor
};
