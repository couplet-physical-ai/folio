// src/layout-engine/measure/floatingZones.ts
import { clampFloatingWrapMargins } from "./clampFloatingWrapMargins.js";
function rectsToFloatingZones(rects, contentWidth) {
  return rects.map((rect) => {
    const rectLeft = rect.x - rect.distLeft;
    const rectRight = rect.x + rect.width + rect.distRight;
    const rectTop = rect.y - rect.distTop;
    const rectBottom = rect.y + rect.height + rect.distBottom;
    if (rect.wrapType === "topAndBottom") {
      return {
        leftMargin: 0,
        rightMargin: 0,
        topY: rectTop,
        bottomY: rectBottom,
        fullWidthBlock: true
      };
    }
    let leftMargin = 0;
    let rightMargin = 0;
    if (rect.wrapText === "right") {
      leftMargin = leftObjectMargin(rectRight);
    } else if (rect.wrapText === "left") {
      rightMargin = rightObjectMargin(rectLeft, contentWidth);
    } else if (rect.wrapText === "largest" || rect.wrapText === "bothSides" && canSplitCenteredBothSidesWrap(rectLeft, rectRight, contentWidth)) {
      ({ leftMargin, rightMargin } = largestSideMargins(rectLeft, rectRight, contentWidth));
    } else if (rect.side === "left") {
      leftMargin = leftObjectMargin(rectRight);
    } else {
      rightMargin = rightObjectMargin(rectLeft, contentWidth);
    }
    const clamped = clampFloatingWrapMargins(leftMargin, rightMargin, contentWidth);
    return {
      leftMargin: clamped.leftMargin,
      rightMargin: clamped.rightMargin,
      topY: rectTop,
      bottomY: rectBottom
    };
  });
}
function getFloatingAvailableWidth(margins, baseWidth) {
  if (margins.segments?.length) {
    const leftLimit = margins.leftMargin;
    const rightLimit = baseWidth - margins.rightMargin;
    let total = 0;
    for (const segment of margins.segments) {
      const start = Math.max(segment.leftOffset, leftLimit);
      const end = Math.min(segment.leftOffset + segment.availableWidth, rightLimit);
      total += Math.max(0, end - start);
    }
    return total;
  }
  return baseWidth - margins.leftMargin - margins.rightMargin;
}
function getFloatingMargins(lineY, lineHeight, zones, paragraphYOffset) {
  if (!zones || zones.length === 0) {
    return { leftMargin: 0, rightMargin: 0 };
  }
  let leftMargin = 0;
  let rightMargin = 0;
  let segments;
  const absoluteLineTop = paragraphYOffset + lineY;
  const absoluteLineBottom = absoluteLineTop + lineHeight;
  for (const zone of zones) {
    if (absoluteLineBottom <= zone.topY || absoluteLineTop >= zone.bottomY) {
      continue;
    }
    if (zone.fullWidthBlock) {
      return {
        leftMargin: 0,
        rightMargin: 0,
        segments: [{ leftOffset: 0, availableWidth: 0 }]
      };
    }
    if (zone.segments?.length) {
      segments = segments ? intersectSegments(segments, zone.segments) : zone.segments;
      continue;
    }
    leftMargin = Math.max(leftMargin, zone.leftMargin);
    rightMargin = Math.max(rightMargin, zone.rightMargin);
  }
  if (segments) {
    return { leftMargin, rightMargin, segments };
  }
  return { leftMargin, rightMargin };
}
function intersectSegments(a, b) {
  const result = [];
  for (const left of a) {
    for (const right of b) {
      const start = Math.max(left.leftOffset, right.leftOffset);
      const end = Math.min(left.leftOffset + left.availableWidth, right.leftOffset + right.availableWidth);
      if (end > start) {
        result.push({ leftOffset: start, availableWidth: end - start });
      }
    }
  }
  return result;
}
function canSplitCenteredBothSidesWrap(rectLeft, rectRight, contentWidth) {
  return rectLeft > 0 && rectRight < contentWidth;
}
function largestSideMargins(rectLeft, rectRight, contentWidth) {
  const leftWidth = Math.max(0, rectLeft);
  const rightWidth = Math.max(0, contentWidth - rectRight);
  return rightWidth >= leftWidth ? { leftMargin: leftObjectMargin(rectRight), rightMargin: 0 } : { leftMargin: 0, rightMargin: rightObjectMargin(rectLeft, contentWidth) };
}
function leftObjectMargin(rectRight) {
  return Math.max(0, rectRight);
}
function rightObjectMargin(rectLeft, contentWidth) {
  return Math.max(0, contentWidth - rectLeft);
}
export {
  getFloatingAvailableWidth,
  getFloatingMargins,
  largestSideMargins,
  rectsToFloatingZones
};
