// src/utils/units.ts
var STANDARD_DPI = 96;
var TWIPS_PER_INCH = 1440;
var MAX_PAGE_DIMENSION_TWIPS = 31680;
var EMUS_PER_INCH = 914400;
var POINTS_PER_INCH = 72;
var HALF_POINTS_PER_INCH = 144;
var EIGHTHS_PER_INCH = 576;
var PIXELS_PER_INCH = STANDARD_DPI;
var AUTO_PARAGRAPH_SPACING_PX = pointsToPixels(14);
var hangingFirstLineIndent = (magnitude) => magnitude === 0 ? 0 : -Math.abs(magnitude);
function twipsToPixels(twips) {
  return twips / TWIPS_PER_INCH * PIXELS_PER_INCH;
}
function pixelsToTwips(px) {
  return px / PIXELS_PER_INCH * TWIPS_PER_INCH;
}
function emuToPixels(emu) {
  if (emu === undefined || emu === null || Number.isNaN(emu)) {
    return 0;
  }
  return Math.round(emu * PIXELS_PER_INCH / EMUS_PER_INCH);
}
function pixelsToEmu(px) {
  return Math.round(px / PIXELS_PER_INCH * EMUS_PER_INCH);
}
function emuToStrokePixels(emu) {
  return roundPixels(emu / EMUS_PER_INCH * PIXELS_PER_INCH);
}
function emuToTwips(emu) {
  return Math.round(emu / EMUS_PER_INCH * TWIPS_PER_INCH);
}
function twipsToEmu(twips) {
  return Math.round(twips / TWIPS_PER_INCH * EMUS_PER_INCH);
}
function pointsToPixels(points) {
  return points / POINTS_PER_INCH * PIXELS_PER_INCH;
}
function halfPointsToPixels(halfPoints) {
  return halfPoints / HALF_POINTS_PER_INCH * PIXELS_PER_INCH;
}
function halfPointsToPoints(halfPoints) {
  return halfPoints / 2;
}
function pointsToHalfPoints(points) {
  return points * 2;
}
function eighthsToPixels(eighths) {
  return eighths / EIGHTHS_PER_INCH * PIXELS_PER_INCH;
}
function roundPixels(px, decimalPlaces = 2) {
  const factor = 10 ** decimalPlaces;
  return Math.round(px * factor) / factor;
}
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
function formatPx(px) {
  return `${roundPixels(px)}px`;
}
export {
  AUTO_PARAGRAPH_SPACING_PX,
  MAX_PAGE_DIMENSION_TWIPS,
  PIXELS_PER_INCH,
  TWIPS_PER_INCH,
  clamp,
  eighthsToPixels,
  emuToPixels,
  emuToStrokePixels,
  emuToTwips,
  formatPx,
  halfPointsToPixels,
  halfPointsToPoints,
  hangingFirstLineIndent,
  pixelsToEmu,
  pixelsToTwips,
  pointsToHalfPoints,
  pointsToPixels,
  roundPixels,
  twipsToEmu,
  twipsToPixels
};
