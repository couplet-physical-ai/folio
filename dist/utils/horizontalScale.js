// src/utils/horizontalScale.ts
function normalizeHorizontalScalePercent(horizontalScale) {
  if (horizontalScale === null || horizontalScale === undefined || !Number.isFinite(horizontalScale) || !Number.isInteger(horizontalScale) || horizontalScale < 0 || horizontalScale > 600) {
    return;
  }
  return horizontalScale;
}
function parseHorizontalScalePercent(horizontalScale) {
  if (horizontalScale === null || horizontalScale === undefined) {
    return;
  }
  const lexicalValue = horizontalScale.trim();
  if (!/^(?:[+-]?\d+|\d+%)$/u.test(lexicalValue)) {
    return;
  }
  const numericValue = lexicalValue.endsWith("%") ? lexicalValue.slice(0, -1) : lexicalValue;
  return normalizeHorizontalScalePercent(Number(numericValue));
}
function resolveTextScalePercent(authored) {
  return authored === 0 ? 100 : normalizeHorizontalScalePercent(authored);
}
function getHorizontalScaleFactor(horizontalScale) {
  return (normalizeHorizontalScalePercent(horizontalScale) ?? 100) / 100;
}
function roundHorizontalScalePercentForSerialization(horizontalScale) {
  if (horizontalScale === null || horizontalScale === undefined || !Number.isFinite(horizontalScale) || horizontalScale < 0 || horizontalScale > 600) {
    return;
  }
  return Math.round(horizontalScale);
}
export {
  getHorizontalScaleFactor,
  normalizeHorizontalScalePercent,
  parseHorizontalScalePercent,
  resolveTextScalePercent,
  roundHorizontalScalePercentForSerialization
};
