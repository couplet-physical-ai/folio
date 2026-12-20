// src/paged-layout/paragraphFlash.ts
var DEFAULT_PARAGRAPH_FLASH_COLOR = "rgba(255, 235, 59, 0.55)";
var DEFAULT_PARAGRAPH_FLASH_DURATION_MS = 1200;
var PARAGRAPH_FLASH_CLASS_NAME = "folio-paragraph-flash";
var timers = new WeakMap;
var escapeAttributeValue = (value) => {
  const cssGlobal = globalThis;
  if (typeof cssGlobal.CSS?.escape === "function") {
    return cssGlobal.CSS.escape(value);
  }
  return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
};
var normalizedColor = (options) => {
  const color = options?.color?.trim();
  return color || DEFAULT_PARAGRAPH_FLASH_COLOR;
};
var normalizedDurationMs = (options) => {
  const duration = options?.durationMs;
  if (duration == null) {
    return DEFAULT_PARAGRAPH_FLASH_DURATION_MS;
  }
  if (!Number.isFinite(duration) || duration < 0) {
    return DEFAULT_PARAGRAPH_FLASH_DURATION_MS;
  }
  return duration;
};
var findParagraphFragmentsByParaId = (root, paraId) => {
  if (!paraId || !paraId.trim()) {
    return [];
  }
  const escaped = escapeAttributeValue(paraId);
  return Array.from(root.querySelectorAll(`.layout-paragraph[data-para-id="${escaped}"]`));
};
var flashParagraphElements = (elements, options) => {
  let count = 0;
  const color = normalizedColor(options);
  const durationMs = normalizedDurationMs(options);
  for (const el of elements) {
    count++;
    const existingTimer = timers.get(el);
    if (existingTimer !== undefined) {
      clearTimeout(existingTimer);
    }
    el.classList.remove(PARAGRAPH_FLASH_CLASS_NAME);
    el.offsetWidth;
    el.style.setProperty("--folio-paragraph-flash-color", color);
    el.style.setProperty("--folio-paragraph-flash-duration", `${durationMs}ms`);
    el.classList.add(PARAGRAPH_FLASH_CLASS_NAME);
    const timer = setTimeout(() => {
      el.classList.remove(PARAGRAPH_FLASH_CLASS_NAME);
      el.style.removeProperty("--folio-paragraph-flash-color");
      el.style.removeProperty("--folio-paragraph-flash-duration");
      timers.delete(el);
    }, durationMs);
    timers.set(el, timer);
  }
  return count;
};
var flashParagraphFragmentsByParaId = (root, paraId, options) => flashParagraphElements(findParagraphFragmentsByParaId(root, paraId), options) > 0;
export {
  DEFAULT_PARAGRAPH_FLASH_COLOR,
  DEFAULT_PARAGRAPH_FLASH_DURATION_MS,
  PARAGRAPH_FLASH_CLASS_NAME,
  findParagraphFragmentsByParaId,
  flashParagraphElements,
  flashParagraphFragmentsByParaId
};
