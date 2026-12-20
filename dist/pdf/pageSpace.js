// src/pdf/pageSpace.ts
var POINTS_PER_PIXEL = 0.75;
var pxToPt = (px) => px * POINTS_PER_PIXEL;
var basePageMatrix = (pageHeightPx) => [
  POINTS_PER_PIXEL,
  0,
  0,
  -POINTS_PER_PIXEL,
  0,
  pxToPt(pageHeightPx)
];
var applyMatrix = (matrix, x, y) => ({
  x: matrix[0] * x + matrix[2] * y + matrix[4],
  y: matrix[1] * x + matrix[3] * y + matrix[5]
});
var displayPointToPdf = (pageHeightPx, xPx, yPx) => applyMatrix(basePageMatrix(pageHeightPx), xPx, yPx);
var rotationMatrix = (degrees, originXPx, originYPx) => {
  const radians = degrees * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    cos,
    sin,
    -sin,
    cos,
    originXPx - originXPx * cos + originYPx * sin,
    originYPx - originXPx * sin - originYPx * cos
  ];
};
var transformMatrix = ({
  degrees,
  originXPx,
  originYPx,
  scaleX,
  scaleY
}) => {
  const radians = degrees * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const horizontalScale = scaleX ?? 1;
  const verticalScale = scaleY ?? 1;
  const a = cos * horizontalScale;
  const b = sin * horizontalScale;
  const c = -sin * verticalScale;
  const d = cos * verticalScale;
  return [
    a,
    b,
    c,
    d,
    originXPx - originXPx * a - originYPx * c,
    originYPx - originXPx * b - originYPx * d
  ];
};
export {
  POINTS_PER_PIXEL,
  applyMatrix,
  basePageMatrix,
  displayPointToPdf,
  pxToPt,
  rotationMatrix,
  transformMatrix
};
