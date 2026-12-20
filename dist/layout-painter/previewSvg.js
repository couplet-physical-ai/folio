// src/layout-painter/previewSvg.ts
import { panic } from "better-result";
import { paintPreview } from "../display-list/build/previewPrimitives.js";
import { svgPreviewDataUrl } from "../docx/previewBudget.js";
var cssColor = ({ r, g, b, a }) => `rgba(${String(r)},${String(g)},${String(b)},${String(a)})`;
var svgPoints = (points) => points.map(({ xPx, yPx }) => `${String(xPx)},${String(yPx)}`).join(" ");
var svgMark = (primitive) => {
  switch (primitive.kind) {
    case "rect": {
      const { xPx, yPx, widthPx, heightPx } = primitive.rect;
      const fill = primitive.fill ? cssColor(primitive.fill) : "none";
      return `<rect x="${String(xPx)}" y="${String(yPx)}" width="${String(widthPx)}" height="${String(heightPx)}" fill="${fill}"/>`;
    }
    case "polygon":
      return `<polygon points="${svgPoints(primitive.points)}" fill="${cssColor(primitive.fill)}"/>`;
    case "polyline":
      return `<polyline points="${svgPoints(primitive.points)}" fill="none" stroke="${cssColor(primitive.stroke.color)}" stroke-width="${String(primitive.stroke.thicknessPx)}"/>`;
    default:
      return panic(`a preview does not draw ${primitive.kind}`);
  }
};
var dataUrls = new WeakMap;
var previewToSvgDataUrl = (preview) => {
  const known = dataUrls.get(preview);
  if (known !== undefined) {
    return known;
  }
  const hasArea = preview.extent.width > 0 && preview.extent.height > 0;
  const widthPx = hasArea ? preview.extent.width : 1;
  const heightPx = hasArea ? preview.extent.height : 1;
  const marks = paintPreview(preview, {
    xPx: 0,
    yPx: 0,
    widthPx,
    heightPx
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(widthPx)} ${String(heightPx)}" width="${String(widthPx)}" height="${String(heightPx)}" preserveAspectRatio="none">${marks.map(svgMark).join("")}</svg>`;
  const url = svgPreviewDataUrl(svg);
  dataUrls.set(preview, url);
  return url;
};
var paintedImageSource = (image) => image.preview ? previewToSvgDataUrl(image.preview) : image.src;
export {
  paintedImageSource,
  previewToSvgDataUrl
};
