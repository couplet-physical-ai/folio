// src/docx/metafileSvgShared.ts
var transformMetafilePoint = ({
  point,
  windowOrigin,
  windowExtent,
  viewportOrigin,
  viewportExtent,
  outputOrigin,
  maxCoordinate
}) => {
  if (windowExtent.x === 0 || windowExtent.y === 0) {
    return;
  }
  const x = (point.x - windowOrigin.x) * viewportExtent.x / windowExtent.x + viewportOrigin.x - outputOrigin.x;
  const y = (point.y - windowOrigin.y) * viewportExtent.y / windowExtent.y + viewportOrigin.y - outputOrigin.y;
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return;
  }
  if (Math.abs(x) > maxCoordinate || Math.abs(y) > maxCoordinate) {
    return;
  }
  return { x, y };
};
var metafilePenWidth = ({
  width,
  windowExtent,
  viewportExtent,
  axisScale
}) => {
  if (width === 0) {
    return 1;
  }
  if (!windowExtent || !viewportExtent || windowExtent.x === 0 || windowExtent.y === 0) {
    return;
  }
  const xScale = Math.abs(viewportExtent.x / windowExtent.x);
  const yScale = Math.abs(viewportExtent.y / windowExtent.y);
  const mapped = width * (axisScale === "smaller" ? Math.min(xScale, yScale) : (xScale + yScale) / 2);
  return Number.isFinite(mapped) ? mapped : undefined;
};
var metafileNumberText = (value) => {
  const rounded = Math.round(value * 1e4) / 1e4;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};
var metafileColorRefToCss = (color) => {
  const red = color & 255;
  const green = color >>> 8 & 255;
  const blue = color >>> 16 & 255;
  return `#${red.toString(16).padStart(2, "0")}${green.toString(16).padStart(2, "0")}${blue.toString(16).padStart(2, "0")}`;
};
var assembleMetafileSvg = ({
  width,
  height,
  elements,
  maxCharacters
}) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${metafileNumberText(width)} ${metafileNumberText(height)}">${elements.join("")}</svg>`;
  return svg.length <= maxCharacters ? svg : null;
};
export {
  assembleMetafileSvg,
  metafileColorRefToCss,
  metafileNumberText,
  metafilePenWidth,
  transformMetafilePoint
};
