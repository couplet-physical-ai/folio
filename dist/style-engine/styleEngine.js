// src/style-engine/styleEngine.ts
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
var DEFAULT_KEY = "\x00__default__";
function cacheKey(styleId) {
  if (styleId === undefined || styleId === null || styleId === "") {
    return DEFAULT_KEY;
  }
  return styleId;
}
function createStyleEngine(styleDefinitions, options) {
  const resolver = createStyleResolver(styleDefinitions);
  const cacheEnabled = options?.cache ?? true;
  const paragraphCache = new Map;
  const runCache = new Map;
  const ownPropsCache = new Map;
  let tableOverlayCache = new WeakMap;
  let hits = 0;
  let misses = 0;
  const memoize = (cache, key, compute) => {
    if (!cacheEnabled) {
      misses += 1;
      return compute();
    }
    const cached = cache.get(key);
    if (cached !== undefined) {
      hits += 1;
      return cached.value;
    }
    misses += 1;
    const value = compute();
    cache.set(key, { value });
    return value;
  };
  const memoizeInTable = (styleId, tableParagraphOverlay) => {
    if (!cacheEnabled) {
      misses += 1;
      return resolver.resolveParagraphStyleInTable(styleId, tableParagraphOverlay);
    }
    let overlayCache = tableOverlayCache.get(tableParagraphOverlay);
    if (!overlayCache) {
      overlayCache = new Map;
      tableOverlayCache.set(tableParagraphOverlay, overlayCache);
    }
    return memoize(overlayCache, cacheKey(styleId), () => resolver.resolveParagraphStyleInTable(styleId, tableParagraphOverlay));
  };
  return {
    getStyle: (styleId) => resolver.getStyle(styleId),
    hasStyle: (styleId) => resolver.hasStyle(styleId),
    getDocDefaults: () => resolver.getDocDefaults(),
    getDefaultParagraphStyle: () => resolver.getDefaultParagraphStyle(),
    getDefaultCharacterStyle: () => resolver.getDefaultCharacterStyle(),
    getDefaultTableStyle: () => resolver.getDefaultTableStyle(),
    getParagraphStyles: () => resolver.getParagraphStyles(),
    getTableStyles: () => resolver.getTableStyles(),
    get builtInStyles() {
      return resolver.builtInStyles;
    },
    resolveParagraphStyle: (styleId) => memoize(paragraphCache, cacheKey(styleId), () => resolver.resolveParagraphStyle(styleId)),
    resolveParagraphStyleInTable: (styleId, tableParagraphOverlay) => tableParagraphOverlay === undefined ? memoize(paragraphCache, cacheKey(styleId), () => resolver.resolveParagraphStyleInTable(styleId, undefined)) : memoizeInTable(styleId, tableParagraphOverlay),
    resolveRunStyle: (styleId) => memoize(runCache, cacheKey(styleId), () => resolver.resolveRunStyle(styleId)),
    getRunStyleOwnProperties: (styleId) => memoize(ownPropsCache, cacheKey(styleId), () => resolver.getRunStyleOwnProperties(styleId)),
    invalidate: () => {
      paragraphCache.clear();
      runCache.clear();
      ownPropsCache.clear();
      tableOverlayCache = new WeakMap;
      hits = 0;
      misses = 0;
    },
    stats: () => ({
      hits,
      misses,
      size: paragraphCache.size + runCache.size + ownPropsCache.size
    })
  };
}
export {
  createStyleEngine
};
