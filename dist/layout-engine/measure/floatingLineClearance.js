// src/layout-engine/measure/floatingLineClearance.ts
import {
  getFloatingAvailableWidth,
  getFloatingMargins
} from "./floatingZones.js";
var MIN_WRAP_SEGMENT_WIDTH = 24;
function findClearLineY(startY, lineHeight, zones, contentWidth, minWidth) {
  if (!zones || zones.length === 0) {
    return startY;
  }
  let y = startY;
  for (let i = 0;i < zones.length + 2; i++) {
    const margins = getFloatingMargins(y, lineHeight, zones, 0);
    const available = Math.max(0, getFloatingAvailableWidth(margins, contentWidth));
    if (available >= minWidth) {
      return y;
    }
    const lineBottom = y + lineHeight;
    let nextY = Number.POSITIVE_INFINITY;
    for (const zone of zones) {
      if (lineBottom <= zone.topY || y >= zone.bottomY) {
        continue;
      }
      if (zone.bottomY > y && zone.bottomY < nextY) {
        nextY = zone.bottomY;
      }
    }
    if (!Number.isFinite(nextY) || nextY <= y) {
      return y;
    }
    y = nextY;
  }
  return y;
}
export {
  MIN_WRAP_SEGMENT_WIDTH,
  findClearLineY
};
