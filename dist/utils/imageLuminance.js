// src/utils/imageLuminance.ts
var MAX_PERCENT = 100;
var HARD_STEP_SLOPE = 1000;
var normalizeImageLuminancePercent = (value) => Math.max(-MAX_PERCENT, Math.min(MAX_PERCENT, value));
var finitePercent = (value) => value == null || !Number.isFinite(value) ? 0 : normalizeImageLuminancePercent(value);
var styleNumber = (value) => {
  const rounded = Math.round(value * 1e6) / 1e6;
  return String(Object.is(rounded, -0) ? 0 : rounded);
};
var imageLuminanceFilter = ({
  brightness,
  contrast
}) => {
  const bright = finitePercent(brightness) / MAX_PERCENT;
  const contrastAmount = finitePercent(contrast) / MAX_PERCENT;
  if (bright === 0 && contrastAmount === 0) {
    return;
  }
  const slope = contrastAmount >= 0 ? Math.min(HARD_STEP_SLOPE, 1 / (1 - contrastAmount)) : Math.max(0, 1 + contrastAmount);
  const pivot = 0.5 - bright / 2;
  const intercept = pivot + bright - slope * pivot;
  if (intercept >= 0) {
    const brightnessAmount = slope + 2 * intercept;
    if (brightnessAmount <= 0) {
      return "brightness(0)";
    }
    return `contrast(${styleNumber(slope / brightnessAmount)}) brightness(${styleNumber(brightnessAmount)})`;
  }
  const contrastFactor = 1 - 2 * intercept;
  return `brightness(${styleNumber(slope / contrastFactor)}) contrast(${styleNumber(contrastFactor)})`;
};
export {
  imageLuminanceFilter,
  normalizeImageLuminancePercent
};
