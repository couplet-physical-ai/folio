// src/layout-engine/measure/cache.ts
import { panic } from "better-result";
import {
  documentFontFactsCacheIdentity
} from "../../fonts/documentFontFacts.js";
import { embeddedFontFingerprint } from "../../fonts/embeddedFontFingerprint.js";
import { contentHash128 } from "./contentHash.js";
import { getLineBreakProviderGeneration } from "./lineBreakProvider.js";
import { clearFontResolvedCache } from "./measureHelpers.js";
import { memoizedParagraphKey } from "./paragraphKeyMemo.js";
import { forgetTableMeasures } from "./tableMeasureMemo.js";
var DEFAULT_TEXT_CACHE_SIZE = 20000;
var TEXT_CACHE_REFRESH_AFTER_HITS = 16;
var textCacheMaxSize = DEFAULT_TEXT_CACHE_SIZE;
var textWidthCache = new Set;
var widthGroups = new Map;
var textWidthCacheGeneration = 0;
function evictTextEntries() {
  while (textWidthCache.size > textCacheMaxSize) {
    const oldest = textWidthCache.values().next().value;
    if (oldest === undefined) {
      panic("A full text width cache must have an oldest entry.");
    }
    textWidthCache.delete(oldest);
    const { group, text } = oldest;
    group.entries.delete(text);
    if (group.entries.size === 0) {
      const fonts = widthGroups.get(group.letterSpacing);
      if (!fonts || !fonts.delete(group.font)) {
        panic("A retained text width must belong to a font group.");
      }
      if (fonts.size === 0)
        widthGroups.delete(group.letterSpacing);
    }
  }
}
function getCachedTextWidth(text, font, letterSpacing = 0) {
  const entry = widthGroups.get(letterSpacing)?.get(font)?.entries.get(text);
  if (entry !== undefined) {
    entry.hitsSinceRefresh += 1;
    if (entry.hitsSinceRefresh >= TEXT_CACHE_REFRESH_AFTER_HITS) {
      entry.hitsSinceRefresh = 0;
      textWidthCache.delete(entry);
      textWidthCache.add(entry);
    }
    return entry.width;
  }
  return;
}
function setCachedTextWidth(text, font, letterSpacing, width) {
  let fonts = widthGroups.get(letterSpacing);
  if (!fonts) {
    fonts = new Map;
    widthGroups.set(letterSpacing, fonts);
  }
  let group = fonts.get(font);
  if (!group) {
    group = { font, letterSpacing, entries: new Map };
    fonts.set(font, group);
  }
  const existing = group.entries.get(text);
  if (existing) {
    existing.width = width;
    existing.hitsSinceRefresh = 0;
    return;
  }
  const entry = { group, text, hitsSinceRefresh: 0, width };
  group.entries.set(text, entry);
  textWidthCache.add(entry);
  if (textWidthCache.size > textCacheMaxSize) {
    evictTextEntries();
  }
}
function clearTextWidthCache() {
  widthGroups.clear();
  textWidthCache.clear();
  textWidthCacheGeneration += 1;
}
function getTextWidthCacheGeneration() {
  return textWidthCacheGeneration;
}
function setTextCacheSize(size) {
  if (!Number.isFinite(size) || size <= 0) {
    return;
  }
  textCacheMaxSize = size;
  evictTextEntries();
}
function getTextCacheSize() {
  return textWidthCache.size;
}
var DEFAULT_FONT_CACHE_SIZE = 1000;
var fontCacheMaxSize = DEFAULT_FONT_CACHE_SIZE;
var fontMetricsCache = new Map;
function makeFontKey(fontFamily, fontSize, bold = false, italic = false, fontVariant) {
  return `${fontFamily}|${fontSize}|${bold}|${italic}|${fontVariant ?? ""}`;
}
function evictFontEntries() {
  while (fontMetricsCache.size > fontCacheMaxSize) {
    const oldestKey = fontMetricsCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    fontMetricsCache.delete(oldestKey);
  }
}
function getCachedFontMetrics(fontFamily, fontSize, bold = false, italic = false, fontVariant) {
  const key = makeFontKey(fontFamily, fontSize, bold, italic, fontVariant);
  const entry = fontMetricsCache.get(key);
  if (entry !== undefined) {
    fontMetricsCache.delete(key);
    fontMetricsCache.set(key, entry);
    return entry;
  }
  return;
}
function setCachedFontMetrics(fontFamily, fontSize, bold, italic, metrics, fontVariant) {
  const key = makeFontKey(fontFamily, fontSize, bold, italic, fontVariant);
  fontMetricsCache.set(key, metrics);
  evictFontEntries();
}
function clearFontMetricsCache() {
  fontMetricsCache.clear();
}
function setFontCacheSize(size) {
  if (!Number.isFinite(size) || size <= 0) {
    return;
  }
  fontCacheMaxSize = size;
  evictFontEntries();
}
function getFontCacheSize() {
  return fontMetricsCache.size;
}
var PARAGRAPH_ENTRY_BYTES = 256;
var MEASURED_LINE_BYTES = 192;
var DEFAULT_PARAGRAPH_CACHE_SIZE = 5000;
var MAX_PARAGRAPH_CACHE_BYTES = 16 * 1024 * 1024;
var paragraphCacheMaxSize = DEFAULT_PARAGRAPH_CACHE_SIZE;
var paragraphMeasureCache = new Map;
var paragraphCacheBytes = 0;
var imageMeasureCacheInput = (run) => ({
  kind: run.kind,
  baselineOffsetPx: run.baselineOffsetPx,
  width: run.width,
  height: run.height,
  transform: run.transform,
  wrapType: run.wrapType,
  displayMode: run.displayMode,
  distTop: run.distTop,
  distBottom: run.distBottom,
  exactLineHeight: run.exactLineHeight,
  positioned: run.position !== undefined
});
var positionFree = (input) => input;
var runMeasureCacheInput = (run, fontContextRef, documentFontContextRef) => {
  switch (run.kind) {
    case "text":
    case "tab":
    case "renderedPageBreak":
    case "field":
    case "math": {
      const {
        embeddedFontFamilyMap,
        documentFontFacts,
        pmStart: _pmStart,
        pmEnd: _pmEnd,
        ...formatting
      } = run;
      return positionFree({
        ...formatting,
        embeddedFontFamilies: fontContextRef(embeddedFontFamilyMap),
        documentFontFacts: documentFontContextRef(documentFontFacts)
      });
    }
    case "lineBreak": {
      const { pmStart: _pmStart, pmEnd: _pmEnd, ...lineBreak } = run;
      return positionFree(lineBreak);
    }
    case "image":
      return positionFree(imageMeasureCacheInput(run));
    default: {
      const exhaustive = run;
      return exhaustive;
    }
  }
};
var paragraphAttrsMeasureCacheInput = (attrs, fontContextRef, documentFontContextRef) => {
  if (attrs === undefined)
    return;
  const { snapToGrid, embeddedFontFamilyMap, documentFontFacts, ...rest } = attrs;
  const measurementAttrs = {
    ...rest,
    embeddedFontFamilies: fontContextRef(embeddedFontFamilyMap),
    documentFontFacts: documentFontContextRef(documentFontFacts)
  };
  if (measurementAttrs.documentGridLinePitch === undefined) {
    return measurementAttrs;
  }
  return { ...measurementAttrs, snapToGrid: snapToGrid !== false };
};
function hashParagraphBlock(block) {
  return memoizedParagraphKey(block, getLineBreakProviderGeneration(), paragraphKeyOf);
}
var paragraphKeyOf = (block) => contentHash128(serializeParagraphBlock(block));
function serializeParagraphBlock(block) {
  const fontContexts = [];
  const contextRefs = new Map;
  const documentFontContexts = [];
  const documentContextRefs = new Map;
  const fontContextRef = (families) => {
    if (!families)
      return;
    const fingerprint = embeddedFontFingerprint(families);
    const existing = contextRefs.get(fingerprint);
    if (existing !== undefined)
      return existing;
    const index = fontContexts.length;
    contextRefs.set(fingerprint, index);
    fontContexts.push(fingerprint);
    return index;
  };
  const documentFontContextRef = (facts) => {
    const identity = documentFontFactsCacheIdentity(facts);
    if (identity === undefined)
      return;
    const existing = documentContextRefs.get(identity);
    if (existing !== undefined)
      return existing;
    const index = documentFontContexts.length;
    documentContextRefs.set(identity, index);
    documentFontContexts.push(identity);
    return index;
  };
  const attrs = paragraphAttrsMeasureCacheInput(block.attrs, fontContextRef, documentFontContextRef);
  const runs = block.runs.map((run) => runMeasureCacheInput(run, fontContextRef, documentFontContextRef));
  return JSON.stringify({
    lineBreakProviderGeneration: getLineBreakProviderGeneration(),
    attrs,
    runs,
    fontContexts,
    documentFontContexts
  });
}
function evictParagraphEntries() {
  while (paragraphMeasureCache.size > paragraphCacheMaxSize || paragraphCacheBytes > MAX_PARAGRAPH_CACHE_BYTES) {
    const oldest = paragraphMeasureCache.entries().next().value;
    if (oldest === undefined) {
      panic("Paragraph cache byte accounting must match retained entries.");
    }
    const [oldestKey, entry] = oldest;
    paragraphMeasureCache.delete(oldestKey);
    paragraphCacheBytes -= entry.bytes;
  }
}
function getCachedParagraphMeasure(block, maxWidth) {
  const key = hashParagraphBlock(block);
  const entry = paragraphMeasureCache.get(key);
  if (entry !== undefined && entry.maxWidth === maxWidth) {
    paragraphMeasureCache.delete(key);
    paragraphMeasureCache.set(key, entry);
    return entry.measure;
  }
  return;
}
function setCachedParagraphMeasure(block, maxWidth, measure) {
  const key = hashParagraphBlock(block);
  const bytes = PARAGRAPH_ENTRY_BYTES + measure.lines.length * MEASURED_LINE_BYTES;
  const previous = paragraphMeasureCache.get(key);
  if (previous !== undefined) {
    paragraphMeasureCache.delete(key);
    paragraphCacheBytes -= previous.bytes;
  }
  if (bytes > MAX_PARAGRAPH_CACHE_BYTES)
    return;
  paragraphMeasureCache.set(key, { measure, maxWidth, bytes });
  paragraphCacheBytes += bytes;
  evictParagraphEntries();
}
function clearParagraphMeasureCache() {
  paragraphMeasureCache.clear();
  paragraphCacheBytes = 0;
  forgetTableMeasures();
}
function setParagraphCacheSize(size) {
  if (!Number.isFinite(size) || size <= 0) {
    return;
  }
  paragraphCacheMaxSize = size;
  evictParagraphEntries();
}
function getParagraphCacheSize() {
  return paragraphMeasureCache.size;
}
var cachedFontSet = null;
function clearAllCaches() {
  clearTextWidthCache();
  clearFontMetricsCache();
  clearParagraphMeasureCache();
  clearFontResolvedCache();
  cachedFontSet = null;
}
function syncMeasureCachesToFontSet(fontSet) {
  if (cachedFontSet === fontSet) {
    return false;
  }
  clearAllCaches();
  cachedFontSet = fontSet;
  return true;
}
function labelMeasureCachesFontSet(fontSet) {
  cachedFontSet = fontSet;
}
function restoreDefaultCacheSizes() {
  setTextCacheSize(DEFAULT_TEXT_CACHE_SIZE);
  setFontCacheSize(DEFAULT_FONT_CACHE_SIZE);
  setParagraphCacheSize(DEFAULT_PARAGRAPH_CACHE_SIZE);
}
function getTotalCacheSize() {
  return getTextCacheSize() + getFontCacheSize() + getParagraphCacheSize();
}
export {
  clearAllCaches,
  clearFontMetricsCache,
  clearParagraphMeasureCache,
  clearTextWidthCache,
  getCachedFontMetrics,
  getCachedParagraphMeasure,
  getCachedTextWidth,
  getFontCacheSize,
  getParagraphCacheSize,
  getTextCacheSize,
  getTextWidthCacheGeneration,
  getTotalCacheSize,
  hashParagraphBlock,
  labelMeasureCachesFontSet,
  restoreDefaultCacheSizes,
  serializeParagraphBlock,
  setCachedFontMetrics,
  setCachedParagraphMeasure,
  setCachedTextWidth,
  setFontCacheSize,
  setParagraphCacheSize,
  setTextCacheSize,
  syncMeasureCachesToFontSet
};
