// src/layout-engine/measure/measureProvider.ts
import { panic } from "better-result";
import {
  automaticGapCodeUnitAdvances,
  automaticTextSpacingGaps
} from "./automaticTextSpacing.js";
import { toPaintedText } from "./textMeasurementPolicy.js";
var throwingMeasureProvider = {
  getFontMetrics: () => noProvider(),
  measureTextWidth: () => noProvider(),
  measureText: () => noProvider(),
  measureRun: () => noProvider()
};
function noProvider() {
  panic("No MeasureProvider installed — install canvasMeasureProvider " + "(the React editor and the test preload do this).");
}
var activeMeasureProvider = throwingMeasureProvider;
var getMeasureProvider = () => activeMeasureProvider;
var setMeasureProvider = (provider) => {
  activeMeasureProvider = provider;
};
var resetMeasureProvider = () => {
  activeMeasureProvider = throwingMeasureProvider;
};
var getFontMetrics = (style) => activeMeasureProvider.getFontMetrics(style);
var measureTextWidth = (text, style) => {
  const paintedText = toPaintedText(text);
  let width = activeMeasureProvider.measureTextWidth(paintedText, style);
  for (const gap of automaticTextSpacingGaps(paintedText, style)) {
    width += gap.advancePx;
  }
  return width;
};
var measureText = (text, style) => {
  const paintedText = toPaintedText(text);
  const measured = activeMeasureProvider.measureText(paintedText, style);
  const gaps = automaticTextSpacingGaps(paintedText, style);
  if (gaps.length === 0)
    return measured;
  let width = measured.width;
  for (const gap of gaps)
    width += gap.advancePx;
  return { ...measured, width };
};
var measureRun = (text, style) => {
  const paintedText = toPaintedText(text);
  const measured = activeMeasureProvider.measureRun(paintedText, style);
  const gaps = automaticTextSpacingGaps(paintedText, style);
  if (gaps.length === 0)
    return measured;
  const charWidths = [...measured.charWidths];
  let width = measured.width;
  for (const [offset, advance] of automaticGapCodeUnitAdvances(paintedText, gaps)) {
    charWidths[offset] = (charWidths[offset] ?? 0) + advance;
    width += advance;
  }
  return { ...measured, charWidths, width };
};
var measurePositionedRun = ({
  text,
  style,
  trailingAutomaticSpacingPx = 0
}) => {
  const measured = measureRun(text, style);
  const gaps = automaticTextSpacingGaps(text, style);
  const gapWidth = gaps.reduce((sum, gap) => sum + gap.advancePx, 0);
  const glyphWidth = measured.charWidths.reduce((sum, width) => sum + width, 0) - gapWidth;
  const shapedWidth = measureTextWidth(text, style) - gapWidth;
  const scale = glyphWidth > 0 ? shapedWidth / glyphWidth : 1;
  if (scale === 1 && trailingAutomaticSpacingPx === 0) {
    const width = shapedWidth + gapWidth;
    return measured.width === width ? measured : { ...measured, width };
  }
  const gapAdvances = gaps.length === 0 ? undefined : automaticGapCodeUnitAdvances(text, gaps);
  const charWidths = measured.charWidths.map((width, offset) => {
    const gap = gapAdvances?.get(offset) ?? 0;
    return (width - gap) * scale + gap;
  });
  if (text.length > 0 && trailingAutomaticSpacingPx > 0) {
    for (const [offset, advance] of automaticGapCodeUnitAdvances(text, [
      { offset: text.length, advancePx: trailingAutomaticSpacingPx }
    ]))
      charWidths[offset] = (charWidths[offset] ?? 0) + advance;
  }
  return {
    ...measured,
    charWidths,
    width: shapedWidth + gapWidth + trailingAutomaticSpacingPx
  };
};
export {
  getFontMetrics,
  getMeasureProvider,
  measurePositionedRun,
  measureRun,
  measureText,
  measureTextWidth,
  resetMeasureProvider,
  setMeasureProvider
};
