/**
 * Layout measurement utilities.
 *
 * Pure measurement helpers shared by the bridge (FlowBlock construction,
 * footnote stack sizing) and the painter (in-render re-measurement when
 * floating exclusion zones change line widths). None of the modules here
 * depend on ProseMirror or the DOM; they read `FlowBlock` / `Run` shapes
 * from `../types` and emit `Measure` / zone descriptors.
 */
export { measuredLineBaseline } from "../lineFlow.js";
export { getFontMetrics, measureTextWidth, measureText, measureRun, getMeasureProvider, setMeasureProvider, resetMeasureProvider, type MeasureProvider, } from "./measureProvider.js";
export { buildFontString, findCharacterAtX, getXForCharacter, twipsToPx, pxToTwips, ptToPx, pxToPt, halfPtToPx, pxToHalfPt, } from "./measureHelpers.js";
export type { FontStyle, FontMetrics, TextMeasurement, RunMeasurement, } from "./measureTypes.js";
export { defaultLineBreakProvider, getLineBreakProvider, getLineBreakProviderGeneration, setLineBreakProvider, resetLineBreakProvider, type LineBreakPolicy, type LineBreakProvider, } from "./lineBreakProvider.js";
export { measureParagraph, measuredFieldValues, NO_FIELD_VALUES, getRunCharWidths, clampFloatingWrapMargins, type FloatingImageZone, type MeasureParagraphOptions, } from "./measureParagraph.js";
export { rectsToFloatingZones, getFloatingMargins, getFloatingAvailableWidth, type FloatingExclusionRect, type FloatingLineMargins, type FloatingLineSegmentZone, type WrapTextDirection, } from "./floatingZones.js";
export { resolveFloatingTableX } from "./floatingTablePosition.js";
export { getCachedTextWidth, setCachedTextWidth, clearTextWidthCache, setTextCacheSize, getTextCacheSize, getCachedFontMetrics, setCachedFontMetrics, clearFontMetricsCache, setFontCacheSize, getFontCacheSize, hashParagraphBlock, getCachedParagraphMeasure, setCachedParagraphMeasure, clearParagraphMeasureCache, setParagraphCacheSize, getParagraphCacheSize, clearAllCaches, getTotalCacheSize, } from "./cache.js";
export { isWorkerFontMetricsEnabled, setFolioMeasurementFlags, type FolioMeasurementFeatureFlags, } from "./featureFlags.js";
