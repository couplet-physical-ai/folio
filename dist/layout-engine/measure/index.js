// src/layout-engine/measure/index.ts
import { measuredLineBaseline } from "../lineFlow.js";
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
} from "./cache.js";
import {
  isWorkerFontMetricsEnabled,
  setFolioMeasurementFlags
} from "./featureFlags.js";
import { resolveFloatingTableX } from "./floatingTablePosition.js";
import {
  rectsToFloatingZones,
  getFloatingMargins,
  getFloatingAvailableWidth
} from "./floatingZones.js";
import {
  defaultLineBreakProvider,
  getLineBreakProvider,
  getLineBreakProviderGeneration,
  setLineBreakProvider,
  resetLineBreakProvider
} from "./lineBreakProvider.js";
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
} from "./measureHelpers.js";
import {
  measureParagraph,
  measuredFieldValues,
  NO_FIELD_VALUES,
  getRunCharWidths,
  clampFloatingWrapMargins
} from "./measureParagraph.js";
import {
  getFontMetrics,
  measureTextWidth,
  measureText,
  measureRun,
  getMeasureProvider,
  setMeasureProvider,
  resetMeasureProvider
} from "./measureProvider.js";
export {
  NO_FIELD_VALUES,
  buildFontString,
  clampFloatingWrapMargins,
  clearAllCaches,
  clearFontMetricsCache,
  clearParagraphMeasureCache,
  clearTextWidthCache,
  defaultLineBreakProvider,
  findCharacterAtX,
  getCachedFontMetrics,
  getCachedParagraphMeasure,
  getCachedTextWidth,
  getFloatingAvailableWidth,
  getFloatingMargins,
  getFontCacheSize,
  getFontMetrics,
  getLineBreakProvider,
  getLineBreakProviderGeneration,
  getMeasureProvider,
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
  measuredLineBaseline,
  ptToPx,
  pxToHalfPt,
  pxToPt,
  pxToTwips,
  rectsToFloatingZones,
  resetLineBreakProvider,
  resetMeasureProvider,
  resolveFloatingTableX,
  setCachedFontMetrics,
  setCachedParagraphMeasure,
  setCachedTextWidth,
  setFolioMeasurementFlags,
  setFontCacheSize,
  setLineBreakProvider,
  setMeasureProvider,
  setParagraphCacheSize,
  setTextCacheSize,
  twipsToPx
};
