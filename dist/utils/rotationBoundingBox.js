// src/utils/rotationBoundingBox.ts
function parseRotationDegrees(transform) {
  if (!transform) {
    return 0;
  }
  const match = /rotate\(\s*(?<degrees>[-\d.]+)\s*deg\s*\)/iu.exec(transform);
  if (!match) {
    return 0;
  }
  const raw = Number.parseFloat(match.groups["degrees"]);
  if (!Number.isFinite(raw)) {
    return 0;
  }
  return (raw % 360 + 360) % 360;
}
function hasHorizontalFlip(transform) {
  return /scaleX\(\s*-1\s*\)/iu.test(transform ?? "");
}
function hasVerticalFlip(transform) {
  return /scaleY\(\s*-1\s*\)/iu.test(transform ?? "");
}
function rotatedBoundingBox(w, h, deg) {
  if (deg === 0 || deg === 180) {
    return { width: w, height: h };
  }
  if (deg === 90 || deg === 270) {
    return { width: h, height: w };
  }
  const rad = deg * Math.PI / 180;
  const sinA = Math.abs(Math.sin(rad));
  const cosA = Math.abs(Math.cos(rad));
  return { width: w * cosA + h * sinA, height: w * sinA + h * cosA };
}
function inlineImageBoundingBox(run) {
  const rotation = parseRotationDegrees(run.transform);
  if (rotation === 0) {
    return { width: run.width, height: run.height };
  }
  return rotatedBoundingBox(run.width, run.height, rotation);
}
export {
  hasHorizontalFlip,
  hasVerticalFlip,
  inlineImageBoundingBox,
  parseRotationDegrees,
  rotatedBoundingBox
};
