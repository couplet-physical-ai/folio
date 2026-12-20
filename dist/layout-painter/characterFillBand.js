// src/layout-painter/characterFillBand.ts
import { COMMENT_ANCHOR_SELECTOR } from "../render-dom/commentAnchorAttributes.js";
import {
  AUTHORED_BACKGROUND_COLOR_VAR,
  setAuthoredBackgroundColor
} from "./documentColors.js";
var CHARACTER_FILL_BAND_ATTRIBUTE = "data-character-fill-band";
var CHARACTER_FILL_BACKINGS_ATTRIBUTE = "data-character-fill-backings";
var pendingFills = [];
function measureFill({ line, runs }) {
  if (!line.isConnected)
    return;
  const lineRect = line.getBoundingClientRect();
  if (lineRect.width <= 0)
    return;
  return runs.map(({ element, color }) => ({
    element,
    color,
    rects: Array.from(element.getClientRects()).filter((rect) => rect.width > 0).map((rect) => ({
      leftPercent: (rect.left - lineRect.left) / lineRect.width * 100,
      widthPercent: rect.width / lineRect.width * 100
    }))
  }));
}
function paintPendingFills() {
  const measured = pendingFills.splice(0).map((fill) => ({
    fill,
    runs: measureFill(fill)
  }));
  for (const { fill, runs } of measured) {
    const { line, band, layer } = fill;
    if (!runs) {
      for (const { element, color } of fill.runs)
        setAuthoredBackgroundColor(element.style, color);
      continue;
    }
    for (const { element, color, rects } of runs) {
      for (const { leftPercent, widthPercent } of rects) {
        const backing = line.ownerDocument.createElement("span");
        backing.style.position = "absolute";
        backing.style.left = `${leftPercent}%`;
        backing.style.width = `${widthPercent}%`;
        backing.style.top = `${band.topPx}px`;
        backing.style.height = `${band.heightPx}px`;
        backing.style.opacity = element.style.opacity;
        setAuthoredBackgroundColor(backing.style, color);
        layer.append(backing);
      }
    }
  }
}
function scheduleCharacterFillBand(line, band, textClass) {
  if (band.heightPx <= 0)
    return;
  const runSelector = `.${textClass}[style*="${AUTHORED_BACKGROUND_COLOR_VAR}"]:not(${COMMENT_ANCHOR_SELECTOR})`;
  const runs = Array.from(line.querySelectorAll(runSelector)).flatMap((element) => {
    const color = element.style.getPropertyValue(AUTHORED_BACKGROUND_COLOR_VAR);
    if (!color)
      return [];
    element.setAttribute("data-character-fill-color", color);
    element.style.removeProperty("background-color");
    element.style.removeProperty(AUTHORED_BACKGROUND_COLOR_VAR);
    return [{ element, color }];
  });
  if (runs.length === 0)
    return;
  line.setAttribute(CHARACTER_FILL_BAND_ATTRIBUTE, `${band.topPx}:${band.heightPx}`);
  line.style.position = "relative";
  line.style.isolation = "isolate";
  const layer = line.ownerDocument.createElement("span");
  layer.setAttribute(CHARACTER_FILL_BACKINGS_ATTRIBUTE, "");
  layer.setAttribute("aria-hidden", "true");
  layer.contentEditable = "false";
  layer.style.position = "absolute";
  layer.style.inset = "0";
  layer.style.pointerEvents = "none";
  layer.style.zIndex = "-1";
  line.append(layer);
  if (pendingFills.length === 0)
    queueMicrotask(paintPendingFills);
  pendingFills.push({ line, band, layer, runs });
}
export {
  CHARACTER_FILL_BACKINGS_ATTRIBUTE,
  CHARACTER_FILL_BAND_ATTRIBUTE,
  scheduleCharacterFillBand
};
