// src/utils/fontLoader.ts
import {
  FONTSOURCE_PACKAGES
} from "../fonts/bundledFonts.js";
var loadedFonts = new Set;
var loadingFonts = new Map;
var loadCallbacks = new Set;
var SYSTEM_FONT_TIMEOUT_MS = 1000;
var EMBEDDED_FONT_TIMEOUT_MS = 3000;
async function waitForFont(fonts, check, timeoutMs) {
  const request = fonts.load(check);
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([request, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
var FONT_MAPPING = {
  Aptos: "Lato",
  "Aptos Display": "Lato",
  Calibri: "Carlito",
  Cambria: "Caladea",
  Arial: "Arimo",
  "Times New Roman": "Tinos",
  "Courier New": "Cousine",
  Garamond: "serif",
  Georgia: "serif",
  Verdana: "Montserrat",
  Tahoma: "sans-serif",
  "Trebuchet MS": "sans-serif",
  "Segoe UI": "Source Sans 3",
  Consolas: "monospace",
  "Lucida Console": "monospace"
};
var BUNDLED_FONTS = new Set(Object.keys(FONTSOURCE_PACKAGES));
function loadFont(fontFamily) {
  if (typeof document === "undefined") {
    return Promise.resolve(false);
  }
  const normalized = fontFamily.trim();
  if (loadedFonts.has(normalized)) {
    return Promise.resolve(true);
  }
  const existing = loadingFonts.get(normalized);
  if (existing) {
    return existing;
  }
  const mapped = FONT_MAPPING[normalized] ?? normalized;
  if (BUNDLED_FONTS.has(normalized) || BUNDLED_FONTS.has(mapped)) {
    loadedFonts.add(normalized);
    notifyCallbacks([normalized]);
    return Promise.resolve(true);
  }
  if (!("fonts" in document)) {
    return Promise.resolve(false);
  }
  const fonts = document.fonts;
  const check = `400 16px "${normalized}"`;
  const loadPromise = waitForFont(fonts, check, SYSTEM_FONT_TIMEOUT_MS).then(() => {
    const available = fonts.check(check);
    if (available) {
      loadedFonts.add(normalized);
      notifyCallbacks([normalized]);
    }
    return available;
  }).finally(() => {
    loadingFonts.delete(normalized);
  });
  loadingFonts.set(normalized, loadPromise);
  return loadPromise;
}
async function loadFonts(families) {
  const toLoad = families.filter((f) => !loadedFonts.has(f.trim()));
  if (toLoad.length === 0) {
    return;
  }
  await Promise.all(toLoad.map((f) => loadFont(f)));
}
async function loadFontsWithMapping(families) {
  if (!families || families.length === 0) {
    return;
  }
  await loadFonts(families);
}
function isFontLoaded(fontFamily) {
  return loadedFonts.has(fontFamily.trim());
}
function isLoading() {
  return loadingFonts.size > 0;
}
function getLoadedFonts() {
  return Array.from(loadedFonts);
}
function onFontsLoaded(callback) {
  loadCallbacks.add(callback);
  return () => {
    loadCallbacks.delete(callback);
  };
}
function notifyCallbacks(fonts) {
  for (const callback of loadCallbacks) {
    try {
      callback(fonts);
    } catch {}
  }
}
function canRenderFont(fontFamily, fallbackFont = "sans-serif") {
  if (typeof document === "undefined") {
    return false;
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return false;
  }
  const text = "abcdefghijklmnopqrstuvwxyz0123456789";
  ctx.font = `72px ${fallbackFont}`;
  const fallbackWidth = ctx.measureText(text).width;
  ctx.font = `72px "${fontFamily}", ${fallbackFont}`;
  const customWidth = ctx.measureText(text).width;
  return customWidth !== fallbackWidth;
}
async function loadFontFromBuffer(fontFamily, buffer, options) {
  const normalized = fontFamily.trim();
  if (loadedFonts.has(normalized)) {
    return true;
  }
  try {
    const blob = new Blob([buffer], { type: "font/ttf" });
    const url = URL.createObjectURL(blob);
    const style = document.createElement("style");
    style.textContent = `
      @font-face {
        font-family: "${normalized}";
        src: url(${url}) format('truetype');
        font-weight: ${options?.weight ?? "normal"};
        font-style: ${options?.style ?? "normal"};
        font-display: swap;
      }
    `;
    document.head.append(style);
    if ("fonts" in document) {
      const check = `${options?.weight ?? 400} 16px "${normalized}"`;
      await waitForFont(document.fonts, check, EMBEDDED_FONT_TIMEOUT_MS);
    }
    loadedFonts.add(normalized);
    notifyCallbacks([normalized]);
    return true;
  } catch {
    return false;
  }
}
function preloadCommonFonts() {
  for (const font of BUNDLED_FONTS) {
    loadedFonts.add(font);
  }
}
export {
  FONT_MAPPING,
  canRenderFont,
  getLoadedFonts,
  isFontLoaded,
  isLoading,
  loadFont,
  loadFontFromBuffer,
  loadFonts,
  loadFontsWithMapping,
  onFontsLoaded,
  preloadCommonFonts
};
