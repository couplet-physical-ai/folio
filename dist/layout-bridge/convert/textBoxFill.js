// src/layout-bridge/convert/textBoxFill.ts
import { resolveColor } from "../../utils/colorResolver.js";
var EMUS_PER_PIXEL = 9525;
function inlineEffectExtentPx(wrapType, extent) {
  if (wrapType !== undefined && wrapType !== "inline" || extent === undefined) {
    return;
  }
  const px = (emu) => Math.max(0, (emu ?? 0) / EMUS_PER_PIXEL);
  const resolved = {
    top: px(extent.top),
    bottom: px(extent.bottom),
    left: px(extent.left),
    right: px(extent.right)
  };
  return resolved.top === 0 && resolved.bottom === 0 && resolved.left === 0 && resolved.right === 0 ? undefined : resolved;
}
var GRADIENT_POSITION_SCALE = 1e5;
function resolveLinearGradientFill(fill, theme) {
  const gradient = fill?.gradient;
  if (gradient === undefined || gradient.type !== "linear" || gradient.stops.length === 0) {
    return;
  }
  const stops = gradient.stops.map((stop) => ({
    offset: Math.min(1, Math.max(0, stop.position / GRADIENT_POSITION_SCALE)),
    color: resolveColor(stop.color, theme)
  })).toSorted((left, right) => left.offset - right.offset);
  return {
    angle: gradient.angle ?? 0,
    scaled: gradient.scaled ?? false,
    stops
  };
}
export {
  inlineEffectExtentPx,
  resolveLinearGradientFill
};
