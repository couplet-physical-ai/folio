// src/display-list/build/previewPrimitives.ts
import { panic } from "better-result";
import { parseDisplayColor } from "./colors.js";
var PREVIEW_BACKGROUND = {
  r: 238,
  g: 242,
  b: 247,
  a: 1
};
var PREVIEW_SHAPE_FILL = { r: 232, g: 238, b: 247, a: 1 };
var clampFraction = (value) => Math.min(1, Math.max(0, value));
var shapeRect = ({
  shape,
  extent,
  box
}) => {
  if (shape.type === "polygon" || shape.type === "polyline")
    return;
  const left = clampFraction(shape.x / extent.width);
  const right = clampFraction((shape.x + shape.width) / extent.width);
  const top = clampFraction(shape.y / extent.height);
  const bottom = clampFraction((shape.y + shape.height) / extent.height);
  if (right <= left || bottom <= top) {
    return;
  }
  return {
    xPx: box.xPx + left * box.widthPx,
    yPx: box.yPx + top * box.heightPx,
    widthPx: (right - left) * box.widthPx,
    heightPx: (bottom - top) * box.heightPx
  };
};
var paintPreview = (descriptor, box) => {
  switch (descriptor.kind) {
    case "chart":
    case "diagram": {
      const primitives = [
        { kind: "rect", rect: box, fill: PREVIEW_BACKGROUND }
      ];
      const { extent } = descriptor;
      if (!(extent.width > 0 && extent.height > 0)) {
        return primitives;
      }
      for (const shape of descriptor.shapes) {
        const color = parseDisplayColor(shape.color) ?? PREVIEW_SHAPE_FILL;
        if (shape.type === "polygon") {
          primitives.push({
            kind: "polygon",
            points: shape.points.map(({ x, y }) => ({
              xPx: box.xPx + clampFraction(x / extent.width) * box.widthPx,
              yPx: box.yPx + clampFraction(y / extent.height) * box.heightPx
            })),
            fill: color
          });
          continue;
        }
        if (shape.type === "polyline") {
          const points = shape.points.map(({ x, y }) => ({
            xPx: box.xPx + clampFraction(x / extent.width) * box.widthPx,
            yPx: box.yPx + clampFraction(y / extent.height) * box.heightPx
          }));
          const stroke = {
            color,
            thicknessPx: shape.strokeWidth * Math.min(box.widthPx / extent.width, box.heightPx / extent.height),
            pattern: "solid"
          };
          primitives.push({ kind: "polyline", points, stroke });
          continue;
        }
        const rect = shapeRect({ shape, extent, box });
        if (rect === undefined) {
          continue;
        }
        primitives.push({
          kind: "rect",
          rect,
          fill: color
        });
      }
      return primitives;
    }
    default: {
      const unreachable = descriptor.kind;
      return panic(`unhandled preview kind: ${String(unreachable)}`);
    }
  }
};
export {
  PREVIEW_BACKGROUND,
  paintPreview
};
