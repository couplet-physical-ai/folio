// src/layout-bridge/engine/measuring/index.ts
import {
  getCachedTextWidth,
  setCachedTextWidth,
  clearTextWidthCache,
  setTextCacheSize,
  getTextCacheSize,
  getCachedFontMetrics,
  setCachedFontMetrics,
  clearFontMetricsCache,
  setFontCacheSize,
  getFontCacheSize,
  hashParagraphBlock,
  getCachedParagraphMeasure,
  setCachedParagraphMeasure,
  clearParagraphMeasureCache,
  setParagraphCacheSize,
  getParagraphCacheSize,
  clearAllCaches,
  getTotalCacheSize
} from "../../../layout-engine/measure/cache.js";
import {
  isWorkerFontMetricsEnabled,
  setFolioMeasurementFlags
} from "../../../layout-engine/measure/featureFlags.js";
import {
  rectsToFloatingZones,
  getFloatingMargins,
  getFloatingAvailableWidth
} from "../../../layout-engine/measure/floatingZones.js";
import {
  defaultLineBreakProvider,
  getLineBreakProvider,
  getLineBreakProviderGeneration,
  setLineBreakProvider,
  resetLineBreakProvider
} from "../../../layout-engine/measure/lineBreakProvider.js";
import {
  getCanvasContext,
  resetCanvasContext
} from "../../../layout-engine/measure/measureContainer.js";
import {
  buildFontString,
  findCharacterAtX,
  getXForCharacter,
  twipsToPx,
  pxToTwips,
  ptToPx,
  pxToPt,
  halfPtToPx,
  pxToHalfPt
} from "../../../layout-engine/measure/measureHelpers.js";
import {
  measureParagraph,
  measuredFieldValues,
  NO_FIELD_VALUES,
  getRunCharWidths,
  clampFloatingWrapMargins,
  findClearLineY,
  MIN_WRAP_SEGMENT_WIDTH
} from "../../../layout-engine/measure/measureParagraph.js";
import {
  getFontMetrics,
  measureTextWidth,
  measureText,
  measureRun
} from "../../../layout-engine/measure/measureProvider.js";
export {
  MIN_WRAP_SEGMENT_WIDTH,
  NO_FIELD_VALUES,
  buildFontString,
  clampFloatingWrapMargins,
  clearAllCaches,
  clearFontMetricsCache,
  clearParagraphMeasureCache,
  clearTextWidthCache,
  defaultLineBreakProvider,
  findCharacterAtX,
  findClearLineY,
  getCachedFontMetrics,
  getCachedParagraphMeasure,
  getCachedTextWidth,
  getCanvasContext,
  getFloatingAvailableWidth,
  getFloatingMargins,
  getFontCacheSize,
  getFontMetrics,
  getLineBreakProvider,
  getLineBreakProviderGeneration,
  getParagraphCacheSize,
  getRunCharWidths,
  getTextCacheSize,
  getTotalCacheSize,
  getXForCharacter,
  halfPtToPx,
  hashParagraphBlock,
  isWorkerFontMetricsEnabled,
  measureParagraph,
  measureRun,
  measureText,
  measureTextWidth,
  measuredFieldValues,
  ptToPx,
  pxToHalfPt,
  pxToPt,
  pxToTwips,
  rectsToFloatingZones,
  resetCanvasContext,
  resetLineBreakProvider,
  setCachedFontMetrics,
  setCachedParagraphMeasure,
  setCachedTextWidth,
  setFolioMeasurementFlags,
  setFontCacheSize,
  setLineBreakProvider,
  setParagraphCacheSize,
  setTextCacheSize,
  twipsToPx
};
