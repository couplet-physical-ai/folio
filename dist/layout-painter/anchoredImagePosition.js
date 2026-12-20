// src/layout-painter/anchoredImagePosition.ts
import { emuToPixels } from "./renderUtils.js";
var authoredMargins = (geometry) => geometry.authoredMargins ?? {
  top: geometry.marginTop,
  right: geometry.marginRight,
  bottom: geometry.marginBottom,
  left: geometry.marginLeft
};
function resolveHorizontalBand(relativeTo, geometry) {
  const margins = authoredMargins(geometry);
  switch (relativeTo) {
    case "page":
      return { baseX: -geometry.marginLeft, bandWidth: geometry.pageWidth };
    case "leftMargin":
    case "insideMargin":
      return { baseX: -geometry.marginLeft, bandWidth: margins.left };
    case "rightMargin":
    case "outsideMargin":
      return {
        baseX: geometry.pageWidth - geometry.marginLeft - margins.right,
        bandWidth: margins.right
      };
    case "character":
      return { baseX: 0, bandWidth: 0 };
    default:
      return { baseX: 0, bandWidth: geometry.contentWidth };
  }
}
function resolveVerticalBand(relativeTo, fragmentY, geometry) {
  const margins = authoredMargins(geometry);
  switch (relativeTo) {
    case "page":
      return { baseY: -geometry.marginTop, bandHeight: geometry.pageHeight };
    case "topMargin":
      return { baseY: -geometry.marginTop, bandHeight: margins.top };
    case "bottomMargin":
      return {
        baseY: geometry.pageHeight - geometry.marginTop - margins.bottom,
        bandHeight: margins.bottom
      };
    case "paragraph":
    case "line":
      return { baseY: fragmentY, bandHeight: 0 };
    default:
      return { baseY: 0, bandHeight: geometry.contentHeight };
  }
}
function resolveAnchoredImagePosition(imgRun, fragmentY, geometry) {
  const position = imgRun.position;
  const contentWidth = geometry.contentWidth;
  let side = "left";
  let x = 0;
  if (position?.horizontal) {
    const h = position.horizontal;
    const { baseX, bandWidth } = resolveHorizontalBand(h.relativeTo, geometry);
    const horizontalHasBand = h.relativeTo !== "character";
    if (h.align === "right" || h.align === "outside") {
      side = "right";
      x = horizontalHasBand ? baseX + bandWidth - imgRun.width : 0;
    } else if (h.align === "left" || h.align === "inside") {
      x = baseX;
    } else if (h.align === "center") {
      x = horizontalHasBand ? baseX + (bandWidth - imgRun.width) / 2 : 0;
    } else if (h.posOffset !== undefined) {
      x = baseX + emuToPixels(h.posOffset);
      side = x > contentWidth / 2 ? "right" : "left";
    } else {
      x = baseX;
    }
  } else if (imgRun.cssFloat === "right") {
    side = "right";
    x = contentWidth - imgRun.width;
  }
  let y;
  if (position?.vertical) {
    const v = position.vertical;
    const { baseY, bandHeight } = resolveVerticalBand(v.relativeTo, fragmentY, geometry);
    const verticalHasBand = v.relativeTo !== "paragraph" && v.relativeTo !== "line";
    if (v.align === "top" || v.align === "inside") {
      y = baseY;
    } else if (v.align === "center") {
      y = verticalHasBand ? baseY + (bandHeight - imgRun.height) / 2 : fragmentY;
    } else if (v.align === "bottom" || v.align === "outside") {
      y = verticalHasBand ? baseY + bandHeight - imgRun.height : fragmentY;
    } else if (v.posOffset !== undefined) {
      y = baseY + emuToPixels(v.posOffset);
    } else {
      y = verticalHasBand ? baseY : fragmentY;
    }
  } else {
    y = fragmentY;
  }
  return { x, y, side };
}
export {
  resolveAnchoredImagePosition
};
