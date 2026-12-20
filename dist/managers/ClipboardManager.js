// src/managers/ClipboardManager.ts
function cssColorToHex(color) {
  if (!color || color === "transparent" || color === "inherit") {
    return null;
  }
  if (color.startsWith("#")) {
    return color.slice(1).toUpperCase();
  }
  const rgbMatch = /rgba?\((?<r>\d+),\s*(?<g>\d+),\s*(?<b>\d+)/u.exec(color);
  if (rgbMatch?.groups) {
    const { r, g, b } = rgbMatch.groups;
    if (r === undefined || g === undefined || b === undefined) {
      return null;
    }
    const rHex = Number.parseInt(r, 10).toString(16).padStart(2, "0");
    const gHex = Number.parseInt(g, 10).toString(16).padStart(2, "0");
    const bHex = Number.parseInt(b, 10).toString(16).padStart(2, "0");
    return (rHex + gHex + bHex).toUpperCase();
  }
  return null;
}
function extractFormattingFromElement(element) {
  const style = window.getComputedStyle(element);
  const formatting = {};
  if (style.fontWeight === "bold" || Number.parseInt(style.fontWeight, 10) >= 700) {
    formatting.bold = true;
  }
  if (style.fontStyle === "italic") {
    formatting.italic = true;
  }
  const textDecoration = style.textDecoration || style.textDecorationLine || "";
  if (textDecoration.includes("underline")) {
    formatting.underline = { style: "single" };
  }
  if (textDecoration.includes("line-through")) {
    formatting.strike = true;
  }
  const fontSize = Number.parseFloat(style.fontSize);
  if (!Number.isNaN(fontSize) && fontSize > 0) {
    formatting.fontSize = Math.round(fontSize / 1.333 * 2);
  }
  const fontFamily = style.fontFamily.replace(/["']/gu, "").split(",")[0]?.trim();
  if (fontFamily) {
    formatting.fontFamily = { ascii: fontFamily };
  }
  const color = style.color;
  if (color && color !== "rgb(0, 0, 0)") {
    const hex = cssColorToHex(color);
    if (hex) {
      formatting.color = { rgb: hex };
    }
  }
  const bgColor = style.backgroundColor;
  if (bgColor && bgColor !== "transparent" && bgColor !== "rgba(0, 0, 0, 0)") {
    const hex = cssColorToHex(bgColor);
    if (hex) {
      formatting.shading = { fill: { rgb: hex } };
    }
  }
  return Object.keys(formatting).length > 0 ? formatting : undefined;
}
function getSelectedTextFromRun(runEl, range) {
  const runRange = document.createRange();
  runRange.selectNodeContents(runEl);
  const startInRun = range.compareBoundaryPoints(Range.START_TO_START, runRange) >= 0 && range.compareBoundaryPoints(Range.START_TO_END, runRange) <= 0;
  const endInRun = range.compareBoundaryPoints(Range.END_TO_START, runRange) >= 0 && range.compareBoundaryPoints(Range.END_TO_END, runRange) <= 0;
  if (startInRun && endInRun) {
    return range.toString();
  }
  if (startInRun) {
    const tempRange = document.createRange();
    tempRange.setStart(range.startContainer, range.startOffset);
    tempRange.setEnd(runRange.endContainer, runRange.endOffset);
    return tempRange.toString();
  }
  if (endInRun) {
    const tempRange = document.createRange();
    tempRange.setStart(runRange.startContainer, runRange.startOffset);
    tempRange.setEnd(range.endContainer, range.endOffset);
    return tempRange.toString();
  }
  if (range.intersectsNode(runEl)) {
    return runEl.textContent ?? "";
  }
  return "";
}
function findParagraphElement(node) {
  let current = node;
  while (current) {
    if (current instanceof HTMLElement && current.hasAttribute("data-paragraph-index")) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}
function getSelectionRuns() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) {
    return [];
  }
  const runs = [];
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const containerElement = container instanceof HTMLElement ? container : container.parentElement;
  if (!containerElement) {
    return runs;
  }
  const runElements = containerElement.querySelectorAll(".docx-run");
  for (const runEl of runElements) {
    if (!(runEl instanceof HTMLElement) || !range.intersectsNode(runEl)) {
      continue;
    }
    const text = getSelectedTextFromRun(runEl, range);
    if (!text) {
      continue;
    }
    const formatting = extractFormattingFromElement(runEl);
    const run = formatting ? { type: "run", formatting, content: [{ type: "text", text }] } : { type: "run", content: [{ type: "text", text }] };
    runs.push(run);
  }
  if (runs.length === 0) {
    const selectedText = selection.toString();
    if (selectedText) {
      runs.push({
        type: "run",
        content: [{ type: "text", text: selectedText }]
      });
    }
  }
  return runs;
}
function createSelectionFromDOM() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) {
    return null;
  }
  const runs = getSelectionRuns();
  if (runs.length === 0) {
    return null;
  }
  const text = selection.toString();
  const range = selection.getRangeAt(0);
  const startPara = findParagraphElement(range.startContainer);
  const endPara = findParagraphElement(range.endContainer);
  const startParagraphIndex = startPara ? Number.parseInt(startPara.getAttribute("data-paragraph-index") ?? "0", 10) : 0;
  const endParagraphIndex = endPara ? Number.parseInt(endPara.getAttribute("data-paragraph-index") ?? "0", 10) : 0;
  return {
    text,
    runs,
    startParagraphIndex,
    startRunIndex: 0,
    startOffset: range.startOffset,
    endParagraphIndex,
    endRunIndex: 0,
    endOffset: range.endOffset,
    isMultiParagraph: startParagraphIndex !== endParagraphIndex
  };
}
var rgbToHex = cssColorToHex;
export {
  createSelectionFromDOM,
  cssColorToHex,
  extractFormattingFromElement,
  getSelectionRuns,
  rgbToHex
};
