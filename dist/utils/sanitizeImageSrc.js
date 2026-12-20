// src/utils/sanitizeImageSrc.ts
import { svgPreviewDataUrl } from "../docx/previewBudget.js";
import {
  isMetafileMimeType,
  isTiffMimeType,
  PICTURE_PLACEHOLDER_SVG
} from "./unpaintableImages.js";
function sanitizeImageSrc(src) {
  if (typeof src !== "string") {
    return;
  }
  const value = src.trim();
  if (!value) {
    return;
  }
  if (/^blob:/iu.test(value)) {
    return value;
  }
  if (/^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,/iu.test(value)) {
    return value;
  }
  return;
}
var PLACEHOLDER_SRC = svgPreviewDataUrl(PICTURE_PLACEHOLDER_SVG);
var paintedImageSrc = (safeSrc) => {
  const mimeType = /^data:(image\/[^;,]+)/iu.exec(safeSrc)?.at(1) ?? "";
  return isTiffMimeType(mimeType) || isMetafileMimeType(mimeType) ? PLACEHOLDER_SRC : safeSrc;
};
function applySanitizedImageSrc(imgEl, src) {
  const safeSrc = sanitizeImageSrc(src);
  if (safeSrc === undefined) {
    return false;
  }
  imgEl.src = paintedImageSrc(safeSrc);
  return true;
}
export {
  applySanitizedImageSrc,
  paintedImageSrc,
  sanitizeImageSrc
};
