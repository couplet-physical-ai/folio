// src/display-list/build/primitiveBounds.ts
import { panic } from "better-result";
import { maxOf, minOf } from "../../utils/extremes.js";
import { pdfQuantized, strokeCrossExtentPx } from "../primitives.js";
var boundsOfPoints = (points) => points.length === 0 ? undefined : {
  left: minOf(points.map(({ x }) => x)),
  right: maxOf(points.map(({ x }) => x)),
  top: minOf(points.map(({ y }) => y)),
  bottom: maxOf(points.map(({ y }) => y))
};
var union = (a, b) => {
  if (!a)
    return b;
  if (!b)
    return a;
  return {
    left: Math.min(a.left, b.left),
    right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom)
  };
};
var PDF_DEFAULT_MITER_LIMIT = 10;
var segmentBand = ({ from, to, reach }) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0)
    return [from];
  const nx = -(to.y - from.y) / length * reach;
  const ny = (to.x - from.x) / length * reach;
  return [
    { x: from.x + nx, y: from.y + ny },
    { x: from.x - nx, y: from.y - ny },
    { x: to.x + nx, y: to.y + ny },
    { x: to.x - nx, y: to.y - ny }
  ];
};
var unit = (from, to) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return length === 0 ? undefined : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};
var miterTip = ({
  previous,
  at,
  next,
  reach
}) => {
  const incoming = unit(previous, at);
  const outgoing = unit(at, next);
  if (!incoming || !outgoing)
    return;
  const outward = unit(outgoing, incoming);
  if (!outward)
    return;
  const cosine = -(incoming.x * outgoing.x + incoming.y * outgoing.y);
  const sinHalf = Math.sqrt(Math.max(0, (1 - cosine) / 2));
  if (sinHalf === 0 || 1 / sinHalf > PDF_DEFAULT_MITER_LIMIT)
    return;
  const distance = reach / sinHalf;
  return { x: at.x + outward.x * distance, y: at.y + outward.y * distance };
};
var strokedPathReach = (points, stroke) => {
  const reach = strokeCrossExtentPx(stroke) / 2;
  const written = points.map(({ x, y }) => ({
    x: pdfQuantized(x),
    y: pdfQuantized(y)
  }));
  const bands = [points, written].flatMap((path) => path.slice(1).flatMap((point, index) => segmentBand({ from: path[index] ?? point, to: point, reach })));
  const tipReach = pdfQuantized(stroke.thicknessPx) / 2;
  const tips = written.slice(1, -1).flatMap((at, index) => {
    const previous = written[index];
    const next = written[index + 2];
    const tip = previous && next ? miterTip({ previous, at, next, reach: tipReach }) : undefined;
    return tip ? [tip] : [];
  });
  return [...bands.length > 0 ? bands : points, ...tips];
};
var corners = ({ left, right, top, bottom }) => [
  { x: left, y: top },
  { x: right, y: top },
  { x: left, y: bottom },
  { x: right, y: bottom }
];
var primitivesBounds = (primitives) => {
  let bounds;
  for (const primitive of primitives) {
    bounds = union(bounds, primitiveBounds(primitive));
  }
  return bounds;
};
var primitiveBounds = (primitive) => {
  switch (primitive.kind) {
    case "glyphRun": {
      const width = primitive.advancesPx.reduce((sum, advance) => sum + advance, 0);
      return {
        left: primitive.xPx,
        right: primitive.xPx + width,
        top: primitive.baselineYPx - primitive.fontSizePx,
        bottom: primitive.baselineYPx + primitive.fontSizePx
      };
    }
    case "rect": {
      const reach = primitive.stroke ? strokeCrossExtentPx(primitive.stroke) / 2 : 0;
      return {
        left: primitive.rect.xPx - reach,
        right: primitive.rect.xPx + primitive.rect.widthPx + reach,
        top: primitive.rect.yPx - reach,
        bottom: primitive.rect.yPx + primitive.rect.heightPx + reach
      };
    }
    case "image":
      return {
        left: primitive.rect.xPx,
        right: primitive.rect.xPx + primitive.rect.widthPx,
        top: primitive.rect.yPx,
        bottom: primitive.rect.yPx + primitive.rect.heightPx
      };
    case "line":
      return boundsOfPoints(strokedPathReach([
        { x: primitive.x1Px, y: primitive.y1Px },
        { x: primitive.x2Px, y: primitive.y2Px }
      ], primitive.stroke));
    case "polygon":
      return boundsOfPoints(primitive.points.map(({ xPx, yPx }) => ({ x: xPx, y: yPx })));
    case "polyline":
      return boundsOfPoints(strokedPathReach(primitive.points.map(({ xPx, yPx }) => ({ x: xPx, y: yPx })), primitive.stroke));
    case "clipGroup": {
      const children = primitivesBounds(primitive.children);
      if (!children)
        return;
      const { xPx, yPx, widthPx, heightPx } = primitive.rect;
      const left = Math.max(children.left, xPx);
      const right = Math.min(children.right, xPx + widthPx);
      const top = Math.max(children.top, yPx);
      const bottom = Math.min(children.bottom, yPx + heightPx);
      return left <= right && top <= bottom ? { left, right, top, bottom } : undefined;
    }
    case "rotateGroup": {
      const children = primitivesBounds(primitive.children);
      if (!children)
        return;
      const radians = primitive.degrees * Math.PI / 180;
      const { originXPx: ox, originYPx: oy } = primitive;
      const scaleX = primitive.scaleX ?? 1;
      const scaleY = primitive.scaleY ?? 1;
      return boundsOfPoints(corners(children).map(({ x, y }) => {
        const dx = (x - ox) * scaleX;
        const dy = (y - oy) * scaleY;
        return {
          x: ox + dx * Math.cos(radians) - dy * Math.sin(radians),
          y: oy + dx * Math.sin(radians) + dy * Math.cos(radians)
        };
      }));
    }
    case "opacityGroup":
      return primitivesBounds(primitive.children);
    default:
      return panic("unhandled display primitive kind");
  }
};
export {
  primitivesBounds
};
