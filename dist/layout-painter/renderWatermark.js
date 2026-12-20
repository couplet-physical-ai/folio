// src/layout-painter/renderWatermark.ts
import { resolveFontFamily } from "../utils/fontResolver.js";
import { applySanitizedImageSrc } from "../utils/sanitizeImageSrc.js";
import { pointsToPixels } from "../utils/units.js";
var WATERMARK_CLASS = "layout-page-watermark";
var PICTURE_WASHOUT_OPACITY = 0.18;
function renderWatermarkLayer(watermark, page, doc, options = {}) {
  if (watermark.kind === "picture" && !options.imageSrc) {
    return null;
  }
  const layer = doc.createElement("div");
  layer.className = WATERMARK_CLASS;
  layer.style.position = "absolute";
  layer.style.top = "0";
  layer.style.left = "0";
  layer.style.width = `${page.size.w}px`;
  layer.style.height = `${page.size.h}px`;
  layer.style.zIndex = "0";
  layer.style.pointerEvents = "none";
  layer.style.overflow = "hidden";
  layer.style.display = "flex";
  layer.style.alignItems = "center";
  layer.style.justifyContent = "center";
  if (watermark.kind === "text") {
    layer.append(renderTextWatermark({ watermark, doc, options }));
  } else {
    const imageSrc = options.imageSrc;
    if (!imageSrc) {
      return null;
    }
    layer.append(renderPictureWatermark(watermark, imageSrc, doc));
  }
  return layer;
}
function renderTextWatermark({
  watermark,
  doc,
  options
}) {
  const el = doc.createElement("div");
  el.textContent = watermark.text;
  el.style.fontFamily = resolveFontFamily(watermark.font ?? "Calibri", options).cssFallback;
  el.style.fontSize = "144px";
  el.style.fontWeight = "bold";
  el.style.whiteSpace = "nowrap";
  const color = watermark.color && watermark.color !== "auto" ? `#${watermark.color}` : "#C0C0C0";
  el.style.color = color;
  el.style.opacity = String(watermark.opacity ?? 0.5);
  const rotation = watermark.diagonal === false ? 0 : -45;
  el.style.transform = `rotate(${rotation}deg)`;
  el.style.transformOrigin = "center center";
  return el;
}
function renderPictureWatermark(watermark, imageSrc, doc) {
  const img = doc.createElement("img");
  applySanitizedImageSrc(img, imageSrc);
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  if (watermark.widthPt !== undefined && watermark.heightPt !== undefined) {
    img.style.width = `${pointsToPixels(watermark.widthPt)}px`;
    img.style.height = `${pointsToPixels(watermark.heightPt)}px`;
  } else {
    const scalePct = (watermark.scale ?? 1) * 100;
    img.style.maxWidth = `${scalePct}%`;
    img.style.maxHeight = `${scalePct}%`;
  }
  img.style.opacity = String(watermark.washout === false ? 1 : PICTURE_WASHOUT_OPACITY);
  img.style.objectFit = "contain";
  return img;
}
export {
  renderWatermarkLayer
};
