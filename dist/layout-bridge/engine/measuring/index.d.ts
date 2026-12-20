/**
 * Layout measurement — back-compat barrel.
 *
 * The implementation moved to `layout-engine/measure/` so the painter can
 * consume measurement helpers without importing across the layer boundary
 * (the painter is downstream of the engine; it was importing from the
 * bridge before this barrel was introduced). The bridge continues to expose
 * the same names so existing call sites need no change.
 *
 * See `__tests__/layer-boundaries.test.ts` and the `folio-layer-boundaries`
 * lint rule for the enforcement.
 */
export { getCanvasContext, resetCanvasContext, } from "../../../layout-engine/measure/measureContainer.js";
export { getFontMetrics, measureTextWidth, measureText, measureRun, } from "../../../layout-engine/measure/measureProvider.js";
export { buildFontString, findCharacterAtX, getXForCharacter, twipsToPx, pxToTwips, ptToPx, pxToPt, halfPtToPx, pxToHalfPt, } from "../../../layout-engine/measure/measureHelpers.js";
export type { FontStyle, FontMetrics, TextMeasurement, RunMeasurement, } from "../../../layout-engine/measure/measureTypes.js";
export { defaultLineBreakProvider, getLineBreakProvider, getLineBreakProviderGeneration, setLineBreakProvider, resetLineBreakProvider, type LineBreakPolicy, type LineBreakProvider, } from "../../../layout-engine/measure/lineBreakProvider.js";
export { measureParagraph, measuredFieldValues, NO_FIELD_VALUES, getRunCharWidths, clampFloatingWrapMargins, findClearLineY, MIN_WRAP_SEGMENT_WIDTH, type FloatingImageZone, type MeasureParagraphOptions, } from "../../../layout-engine/measure/measureParagraph.js";
export { rectsToFloatingZones, getFloatingMargins, getFloatingAvailableWidth, type FloatingExclusionRect, type FloatingLineMargins, type FloatingLineSegmentZone, type WrapTextDirection, } from "../../../layout-engine/measure/floatingZones.js";
export { getCachedTextWidth, setCachedTextWidth, clearTextWidthCache, setTextCacheSize, getTextCacheSize, getCachedFontMetrics, setCachedFontMetrics, clearFontMetricsCache, setFontCacheSize, getFontCacheSize, hashParagraphBlock, getCachedParagraphMeasure, setCachedParagraphMeasure, clearParagraphMeasureCache, setParagraphCacheSize, getParagraphCacheSize, clearAllCaches, getTotalCacheSize, } from "../../../layout-engine/measure/cache.js";
export { isWorkerFontMetricsEnabled, setFolioMeasurementFlags, type FolioMeasurementFeatureFlags, } from "../../../layout-engine/measure/featureFlags.js";
