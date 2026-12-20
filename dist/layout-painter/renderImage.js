// src/layout-painter/renderImage.ts
import { IMAGE_CLASS_NAMES } from "../render-dom/imageClassNames.js";
import { imageLuminanceFilter } from "../utils/imageLuminance.js";
import { writePaintedRange } from "../utils/paintedPositions.js";
import { applySanitizedImageSrc } from "../utils/sanitizeImageSrc.js";
import { anchorTargetAttrs, sanitizeExternalUrl } from "../utils/urlSecurity.js";
import { paintedImageSource } from "./previewSvg.js";
function applyImageBorder(element, border) {
  if (border.borderWidth == null || border.borderWidth <= 0) {
    return;
  }
  const borderStyle = border.borderStyle || "solid";
  const borderColor = border.borderColor || "#000000";
  element.style.border = `${border.borderWidth}px ${borderStyle} ${borderColor}`;
  element.style.boxSizing = "border-box";
}
function hasImageVisualAttrs(v) {
  if (v.opacity != null && v.opacity < 1) {
    return true;
  }
  return imageLuminanceFilter(v) !== undefined || hasImageCrop(v);
}
function hasImageCrop(v) {
  return Boolean(v.cropTop || v.cropRight || v.cropBottom || v.cropLeft);
}
function applyImageColorAttrs(img, v) {
  if (v.opacity != null && v.opacity < 1) {
    img.style.opacity = String(Math.max(0, v.opacity));
  }
  const filter = imageLuminanceFilter(v);
  if (filter !== undefined) {
    img.style.filter = filter;
  }
}
function applyImageVisualAttrs(img, v) {
  applyImageColorAttrs(img, v);
  const top = v.cropTop ?? 0;
  const right = v.cropRight ?? 0;
  const bottom = v.cropBottom ?? 0;
  const left = v.cropLeft ?? 0;
  if (!(top || right || bottom || left)) {
    return;
  }
  const remainingW = 1 - left - right;
  const remainingH = 1 - top - bottom;
  if (remainingW <= 0 || remainingH <= 0) {
    return;
  }
  const fw = 1 / remainingW;
  const fh = 1 / remainingH;
  img.style.width = `${fw * 100}%`;
  img.style.height = `${fh * 100}%`;
  img.style.maxWidth = "none";
  img.style.maxHeight = "none";
  img.style.marginLeft = `${-left * fw * 100}%`;
  const existingTransform = img.style.transform;
  if (existingTransform) {
    const visibleCenterX = (left + 1 - right) * 50;
    const visibleCenterY = (top + 1 - bottom) * 50;
    img.style.transformOrigin = `${visibleCenterX}% ${visibleCenterY}%`;
  }
  if (top !== 0) {
    const cropTransform = `translateY(${-top * 100}%)`;
    img.style.transform = existingTransform ? `${existingTransform} ${cropTransform}` : cropTransform;
  }
  img.style.objectFit = "fill";
}
function wrapImageWithCrop(img, v, doc, outerStyle) {
  const wrapper = doc.createElement("span");
  wrapper.style.display = outerStyle.display;
  wrapper.style.overflow = "hidden";
  wrapper.style.width = `${outerStyle.widthPx}px`;
  wrapper.style.height = `${outerStyle.heightPx}px`;
  img.style.width = "100%";
  img.style.height = "100%";
  applyImageVisualAttrs(img, v);
  wrapper.append(img);
  return wrapper;
}
function renderImageFragment(fragment, block, _measure, _context, options = {}) {
  const doc = options.document ?? document;
  const containerEl = doc.createElement("div");
  containerEl.className = IMAGE_CLASS_NAMES.image;
  if (fragment.isAnchored) {
    containerEl.classList.add(IMAGE_CLASS_NAMES.imageAnchored);
  }
  containerEl.style.position = "absolute";
  containerEl.style.width = `${fragment.width}px`;
  containerEl.style.height = `${fragment.height}px`;
  containerEl.style.overflow = "hidden";
  if (fragment.zIndex !== undefined) {
    containerEl.style.zIndex = String(fragment.zIndex);
  }
  if (block.anchor?.behindDoc) {
    containerEl.style.zIndex = "-1";
  }
  containerEl.dataset["blockId"] = String(fragment.blockId);
  writePaintedRange(containerEl, fragment.pmStart, fragment.pmEnd);
  const imgEl = doc.createElement("img");
  applySanitizedImageSrc(imgEl, paintedImageSource(block));
  imgEl.alt = block.alt ?? "";
  imgEl.style.width = "100%";
  imgEl.style.height = "100%";
  imgEl.style.objectFit = "contain";
  imgEl.style.display = "block";
  if (block.transform) {
    imgEl.style.transform = block.transform;
  }
  if (hasImageVisualAttrs(block)) {
    applyImageVisualAttrs(imgEl, block);
  }
  imgEl.draggable = false;
  const hlinkHref = sanitizeExternalUrl(block.hlinkHref);
  if (hlinkHref) {
    const linkEl = doc.createElement("a");
    linkEl.href = hlinkHref;
    const { target, rel } = anchorTargetAttrs(undefined);
    linkEl.target = target;
    linkEl.rel = rel;
    linkEl.style.display = "block";
    linkEl.style.width = "100%";
    linkEl.style.height = "100%";
    linkEl.append(imgEl);
    containerEl.append(linkEl);
  } else {
    containerEl.append(imgEl);
  }
  if (hasImageCrop(block)) {
    applyImageBorder(containerEl, block);
  } else {
    applyImageBorder(imgEl, block);
  }
  return containerEl;
}
export {
  applyImageBorder,
  applyImageColorAttrs,
  applyImageVisualAttrs,
  hasImageCrop,
  hasImageVisualAttrs,
  renderImageFragment,
  wrapImageWithCrop
};
