// src/utils/clipboard.ts
import createDOMPurify from "dompurify";
import { sanitizeXmlCharacters } from "@stll/docx-core";
import {
  CLIPBOARD_TYPES as CLIPBOARD_TYPES2,
  getClipboardImageFiles,
  getStandaloneClipboardImageFiles,
  INTERNAL_CLIPBOARD_TYPE
} from "./clipboardFiles.js";
import { CLIPBOARD_TYPES } from "./clipboardFiles.js";
import { htmlCommentEnd } from "./htmlComments.js";
import { stripXmlDeclarations } from "./stripXmlDeclarations.js";
import { encodeUtf8, readBlobText } from "./textEncoding.js";
var domPurify;
var getDomPurify = () => domPurify ??= createDOMPurify(window);
var SKIPPED_CLIPBOARD_ELEMENTS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math"
]);
async function copyRuns(runs, options = {}) {
  const { includeFormatting = true, onError } = options;
  try {
    const content = runsToClipboardContent(runs, includeFormatting);
    return await writeToClipboard(content);
  } catch (error) {
    onError?.(error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}
async function copyParagraphs(paragraphs, options = {}) {
  const { includeFormatting = true, onError } = options;
  try {
    const content = paragraphsToClipboardContent(paragraphs, includeFormatting);
    return await writeToClipboard(content);
  } catch (error) {
    onError?.(error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}
function runsToClipboardContent(runs, includeFormatting = true) {
  const plainText = runs.map(getRunText).join("");
  const html = includeFormatting ? runsToHtml(runs) : escapeHtml(plainText);
  const internal = JSON.stringify(runs);
  return { plainText, html, internal };
}
function paragraphsToClipboardContent(paragraphs, includeFormatting = true) {
  const plainText = paragraphs.map(getParagraphText).join(`
`);
  const html = includeFormatting ? paragraphsToHtml(paragraphs) : escapeHtml(plainText);
  const internal = JSON.stringify(paragraphs);
  return { plainText, html, internal };
}
async function writeToClipboard(content) {
  try {
    const items = [
      new ClipboardItem({
        [CLIPBOARD_TYPES.PLAIN]: new Blob([encodeUtf8(content.plainText)], {
          type: CLIPBOARD_TYPES.PLAIN
        }),
        [CLIPBOARD_TYPES.HTML]: new Blob([encodeUtf8(content.html)], {
          type: CLIPBOARD_TYPES.HTML
        })
      })
    ];
    await navigator.clipboard.write(items);
    return true;
  } catch {
    return writeToClipboardFallback(content);
  }
}
function writeToClipboardFallback(content) {
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = content.html;
  tempDiv.style.position = "fixed";
  tempDiv.style.left = "-9999px";
  document.body.append(tempDiv);
  try {
    const selection = window.getSelection();
    if (!selection) {
      return false;
    }
    const range = document.createRange();
    range.selectNodeContents(tempDiv);
    selection.removeAllRanges();
    selection.addRange(range);
    const result = document.execCommand("copy");
    selection.removeAllRanges();
    return result;
  } finally {
    tempDiv.remove();
  }
}
async function readFromClipboard(options = {}) {
  const { cleanWordFormatting = true, onError } = options;
  try {
    const items = await navigator.clipboard.read();
    return await parseClipboardItems(items, cleanWordFormatting);
  } catch (error) {
    onError?.(error instanceof Error ? error : new Error(String(error)));
    return null;
  }
}
async function parseClipboardItems(items, cleanWordFormatting) {
  let html = "";
  let plainText = "";
  for (const item of items) {
    if (item.types.includes(CLIPBOARD_TYPES.HTML)) {
      const blob = await item.getType(CLIPBOARD_TYPES.HTML);
      html = await readBlobText(blob);
    }
    if (item.types.includes(CLIPBOARD_TYPES.PLAIN)) {
      const blob = await item.getType(CLIPBOARD_TYPES.PLAIN);
      plainText = await readBlobText(blob);
    }
  }
  return parseClipboardHtml(html, plainText, cleanWordFormatting);
}
function handlePasteEvent(event, options = {}) {
  const { cleanWordFormatting = true } = options;
  const clipboardData = event.clipboardData;
  if (!clipboardData) {
    return null;
  }
  const html = clipboardData.getData(CLIPBOARD_TYPES.HTML);
  const plainText = clipboardData.getData(CLIPBOARD_TYPES.PLAIN);
  return parseClipboardHtml(html, plainText, cleanWordFormatting);
}
function parseClipboardHtml(html, plainText, cleanWordFormatting = true) {
  const fromWord = isWordHtml(html);
  const fromEditor = isEditorHtml(html);
  if (fromEditor) {
    const internalMatch = /data-folio-content="(?<content>[^"]+)"/.exec(html);
    if (internalMatch) {
      try {
        const runs = JSON.parse(decodeURIComponent(internalMatch.groups["content"]));
        return { runs, fromWord: false, fromEditor: true, plainText };
      } catch {}
    }
  }
  let processedHtml = html;
  if (fromWord && cleanWordFormatting) {
    processedHtml = cleanWordHtml(html);
  }
  const runs = htmlToRuns(processedHtml, plainText);
  return { runs, fromWord, fromEditor, plainText };
}
function isWordHtml(html) {
  return html.includes("urn:schemas-microsoft-com:office") || html.includes("mso-") || html.includes("MsoNormal") || html.includes('class="Mso') || html.includes("<!--[if gte mso");
}
function isEditorHtml(html) {
  return html.includes("data-folio") || html.includes("docx-run") || html.includes("docx-paragraph");
}
function stripHtmlComments(html) {
  let result = "";
  let cursor = 0;
  while (cursor < html.length) {
    const start = html.indexOf("<!--", cursor);
    if (start === -1) {
      result += html.slice(cursor);
      break;
    }
    result += html.slice(cursor, start);
    const end = htmlCommentEnd(html, start);
    if (end === null) {
      break;
    }
    cursor = end;
  }
  return result;
}
var ASCII_UPPER_A = 65;
var ASCII_UPPER_Z = 90;
var ASCII_LOWERCASE_OFFSET = 32;
function toAsciiLowerCode(code) {
  if (code < ASCII_UPPER_A || code > ASCII_UPPER_Z) {
    return code;
  }
  return code + ASCII_LOWERCASE_OFFSET;
}
function indexOfAsciiCaseInsensitive(text, search, fromIndex) {
  const maxStart = text.length - search.length;
  for (let index = fromIndex;index <= maxStart; index++) {
    let matches = true;
    for (let offset = 0;offset < search.length; offset++) {
      const textCode = toAsciiLowerCode(text.codePointAt(index + offset) ?? -1);
      const searchCode = search.codePointAt(offset) ?? -1;
      if (textCode !== searchCode) {
        matches = false;
        break;
      }
    }
    if (matches) {
      return index;
    }
  }
  return -1;
}
function stripPairedNamespaceTags(html, prefix) {
  const open = `<${prefix}`;
  const close = `</${prefix}`;
  let result = "";
  let cursor = 0;
  while (cursor < html.length) {
    const start = indexOfAsciiCaseInsensitive(html, open, cursor);
    if (start === -1) {
      result += html.slice(cursor);
      break;
    }
    const openTagEnd = html.indexOf(">", start);
    if (openTagEnd === -1) {
      result += html.slice(cursor);
      break;
    }
    const openingTag = html.slice(start, openTagEnd).trimEnd();
    if (openingTag.endsWith("/")) {
      result += html.slice(cursor, start);
      cursor = openTagEnd + 1;
      continue;
    }
    const closeStart = indexOfAsciiCaseInsensitive(html, close, openTagEnd + 1);
    const closeTagEnd = closeStart === -1 ? -1 : html.indexOf(">", closeStart);
    if (closeTagEnd === -1) {
      result += html.slice(cursor);
      break;
    }
    result += html.slice(cursor, start);
    cursor = closeTagEnd + 1;
  }
  return result;
}
function sanitizeInboundClipboardHtml(html) {
  let cleaned = stripHtmlComments(html);
  cleaned = stripXmlDeclarations(cleaned);
  if (typeof globalThis.window === "undefined") {
    return cleaned;
  }
  return getDomPurify().sanitize(cleaned);
}
function cleanWordHtml(html) {
  let cleaned = sanitizeInboundClipboardHtml(html);
  cleaned = stripPairedNamespaceTags(cleaned, "o:");
  cleaned = cleaned.replace(/<o:[^>]*\/>/gi, "");
  cleaned = stripPairedNamespaceTags(cleaned, "w:");
  cleaned = cleaned.replace(/<w:[^>]*\/>/gi, "");
  cleaned = cleanWordAttributes(cleaned);
  cleaned = cleaned.replace(/<span[^>]*>\s*<\/span>/gi, "");
  cleaned = cleaned.replace(/<\/?font[^>]*>/gi, "");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
}
function cleanWordAttributes(html) {
  const sanitized = sanitizeInboundClipboardHtml(html);
  const container = new DOMParser().parseFromString(sanitized, "text/html").body;
  for (const element of Array.from(container.querySelectorAll("*"))) {
    const filteredClasses = Array.from(element.classList).filter((className) => !className.includes("Mso"));
    if (filteredClasses.length === 0) {
      element.removeAttribute("class");
    } else {
      element.setAttribute("class", filteredClasses.join(" "));
    }
    const keptStyleProperties = [];
    for (const property of Array.from(element.style)) {
      if (property.toLowerCase().startsWith("mso-")) {
        continue;
      }
      const value = element.style.getPropertyValue(property);
      if (value) {
        keptStyleProperties.push(`${property}: ${value}`);
      }
    }
    if (keptStyleProperties.length === 0) {
      element.removeAttribute("style");
    } else {
      element.setAttribute("style", keptStyleProperties.join("; "));
    }
  }
  return container.innerHTML;
}
function htmlToRuns(html, plainTextFallback) {
  if (!html || html.trim() === "") {
    return plainTextFallback ? [createTextRun(plainTextFallback)] : [];
  }
  const sanitized = sanitizeInboundClipboardHtml(html);
  const container = new DOMParser().parseFromString(sanitized, "text/html").body;
  const runs = [];
  processNode(container, runs, {});
  if (runs.length === 0 && plainTextFallback) {
    return [createTextRun(plainTextFallback)];
  }
  return runs;
}
function processNode(node, runs, inheritedFormatting) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || "";
    if (text.trim() || text.includes(" ")) {
      runs.push(createTextRun(text, inheritedFormatting));
    }
    return;
  }
  if (!(node instanceof HTMLElement)) {
    return;
  }
  const element = node;
  const tagName = element.tagName.toLowerCase();
  if (SKIPPED_CLIPBOARD_ELEMENTS.has(tagName)) {
    return;
  }
  const formatting = { ...inheritedFormatting, ...extractFormatting(element) };
  switch (tagName) {
    case "br":
      runs.push(createBreakRun(formatting));
      return;
    case "p":
    case "div":
      for (const child of element.childNodes) {
        processNode(child, runs, formatting);
      }
      if (element.nextSibling) {
        runs.push(createBreakRun(formatting));
      }
      return;
    case "b":
    case "strong":
      formatting.bold = true;
      break;
    case "i":
    case "em":
      formatting.italic = true;
      break;
    case "u":
      formatting.underline = { style: "single" };
      break;
    case "s":
    case "strike":
    case "del":
      formatting.strike = true;
      break;
    case "sup":
      formatting.vertAlign = "superscript";
      break;
    case "sub":
      formatting.vertAlign = "subscript";
      break;
    case "code":
    case "pre":
      formatting.fontFamily = { ascii: "Courier New" };
      break;
    default:
      break;
  }
  for (const child of element.childNodes) {
    processNode(child, runs, formatting);
  }
}
function extractFormatting(element) {
  const formatting = {};
  const style = element.style;
  if (style.fontWeight === "bold" || Number.parseInt(style.fontWeight, 10) >= 700) {
    formatting.bold = true;
  }
  if (style.fontStyle === "italic") {
    formatting.italic = true;
  }
  const textDecoration = style.textDecoration || style.textDecorationLine;
  if (textDecoration) {
    if (textDecoration.includes("underline")) {
      formatting.underline = { style: "single" };
    }
    if (textDecoration.includes("line-through")) {
      formatting.strike = true;
    }
  }
  if (style.fontSize) {
    const sizePx = Number.parseFloat(style.fontSize);
    if (!Number.isNaN(sizePx)) {
      formatting.fontSize = Math.round(sizePx / 1.333 * 2);
    }
  }
  if (style.fontFamily) {
    const fontFamily = style.fontFamily.replace(/["']/g, "").split(",")[0].trim();
    if (fontFamily) {
      formatting.fontFamily = { ascii: fontFamily };
    }
  }
  if (style.color) {
    const hex = colorToHex(style.color);
    if (hex) {
      formatting.color = { rgb: hex };
    }
  }
  if (style.backgroundColor && style.backgroundColor !== "transparent") {
    const hex = colorToHex(style.backgroundColor);
    if (hex) {
      formatting.shading = { fill: { rgb: hex } };
    }
  }
  return formatting;
}
function colorToHex(color) {
  if (!color || color === "transparent" || color === "inherit") {
    return null;
  }
  if (color.startsWith("#")) {
    return color.slice(1).toUpperCase();
  }
  const rgbMatch = /rgba?\((?<r>\d+),\s*(?<g>\d+),\s*(?<b>\d+)/.exec(color);
  if (rgbMatch) {
    const groups = rgbMatch.groups;
    const r = Number.parseInt(groups["r"], 10).toString(16).padStart(2, "0");
    const g = Number.parseInt(groups["g"], 10).toString(16).padStart(2, "0");
    const b = Number.parseInt(groups["b"], 10).toString(16).padStart(2, "0");
    return (r + g + b).toUpperCase();
  }
  return null;
}
function getRunText(run) {
  return run.content.map((content) => {
    if (content.type === "text") {
      return content.text;
    }
    if (content.type === "tab") {
      return "\t";
    }
    if (content.type === "break") {
      return content.breakType === undefined || content.breakType === "textWrapping" ? `
` : "";
    }
    return "";
  }).join("");
}
function getParagraphText(paragraph) {
  return paragraph.content.map((content) => {
    if (content.type === "run") {
      return getRunText(content);
    }
    return "";
  }).join("");
}
function runsToHtml(runs) {
  return runs.map(runToHtml).join("");
}
function paragraphsToHtml(paragraphs) {
  return paragraphs.map((p) => `<p>${runsToHtml(p.content.filter((c) => c.type === "run"))}</p>`).join("");
}
function runToHtml(run) {
  const text = getRunText(run);
  if (!text) {
    return "";
  }
  let html = escapeHtml(text);
  const formatting = run.formatting;
  if (!formatting) {
    return html;
  }
  if (formatting.bold) {
    html = `<strong>${html}</strong>`;
  }
  if (formatting.italic) {
    html = `<em>${html}</em>`;
  }
  if (formatting.underline) {
    html = `<u>${html}</u>`;
  }
  if (formatting.strike) {
    html = `<s>${html}</s>`;
  }
  if (formatting.vertAlign === "superscript") {
    html = `<sup>${html}</sup>`;
  }
  if (formatting.vertAlign === "subscript") {
    html = `<sub>${html}</sub>`;
  }
  const styles = [];
  const fontSize = formatting.fontSize;
  if (fontSize !== undefined && Number.isFinite(fontSize) && fontSize > 0) {
    const sizePt = fontSize / 2;
    styles.push(`font-size: ${sizePt}pt`);
  }
  if (formatting.fontFamily?.ascii) {
    styles.push(`font-family: "${escapeCssString(formatting.fontFamily.ascii)}"`);
  }
  const textColor = formatCssRgb(formatting.color?.rgb);
  if (textColor !== null) {
    styles.push(`color: ${textColor}`);
  }
  const fillColor = formatCssRgb(formatting.shading?.fill?.rgb);
  if (fillColor !== null) {
    styles.push(`background-color: ${fillColor}`);
  }
  if (styles.length > 0) {
    html = `<span style="${escapeHtml(styles.join("; "))}">${html}</span>`;
  }
  return html;
}
var CSS_RGB_RE = /^[\dA-F]{6}$/iu;
function formatCssRgb(value) {
  if (value === undefined || !CSS_RGB_RE.test(value)) {
    return null;
  }
  return `#${value}`;
}
function escapeCssString(value) {
  return value.replaceAll("\\", "\\\\").replaceAll('"', "\\\"").replaceAll(`
`, "\\A ").replaceAll("\r", "\\D ").replaceAll("\f", "\\C ");
}
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function createTextRun(text, formatting) {
  return {
    type: "run",
    ...formatting !== undefined ? { formatting } : {},
    content: [{ type: "text", text: sanitizeXmlCharacters(text) }]
  };
}
function createBreakRun(formatting) {
  return {
    type: "run",
    ...formatting !== undefined ? { formatting } : {},
    content: [{ type: "break", breakType: "textWrapping" }]
  };
}
function createClipboardHandlers(options) {
  const { onCopy, onCut, onPaste, clipboardOptions = {} } = options;
  const handleCopy = async (event) => {
    if (!onCopy) {
      return;
    }
    const data = onCopy();
    if (!data) {
      return;
    }
    event.preventDefault();
    const content = runsToClipboardContent(data.runs);
    if (event.clipboardData) {
      event.clipboardData.setData(CLIPBOARD_TYPES.PLAIN, content.plainText);
      event.clipboardData.setData(CLIPBOARD_TYPES.HTML, content.html);
    } else {
      await writeToClipboard(content);
    }
  };
  const handleCut = async (event) => {
    if (!onCut) {
      return;
    }
    const data = onCut();
    if (!data) {
      return;
    }
    event.preventDefault();
    const content = runsToClipboardContent(data.runs);
    if (event.clipboardData) {
      event.clipboardData.setData(CLIPBOARD_TYPES.PLAIN, content.plainText);
      event.clipboardData.setData(CLIPBOARD_TYPES.HTML, content.html);
    } else {
      await writeToClipboard(content);
    }
  };
  const handlePaste = (event) => {
    if (!onPaste) {
      return;
    }
    event.preventDefault();
    const content = handlePasteEvent(event, clipboardOptions);
    if (content) {
      onPaste(content);
    }
  };
  const handleKeyDown = async (event) => {
    const isCtrlOrMeta = event.ctrlKey || event.metaKey;
    if (isCtrlOrMeta && event.key === "c" && !event.shiftKey && onCopy) {
      const data = onCopy();
      if (data) {
        await copyRuns(data.runs, clipboardOptions);
      }
    }
    if (isCtrlOrMeta && event.key === "x" && !event.shiftKey && onCut) {
      const data = onCut();
      if (data) {
        await copyRuns(data.runs, clipboardOptions);
      }
    }
  };
  return {
    handleCopy,
    handleCut,
    handlePaste,
    handleKeyDown
  };
}
var _default_1 = {
  copyRuns,
  copyParagraphs,
  readFromClipboard,
  handlePasteEvent,
  htmlToRuns,
  cleanWordHtml,
  isWordHtml,
  isEditorHtml,
  createClipboardHandlers
};
var clipboard_default = _default_1;
export {
  CLIPBOARD_TYPES2 as CLIPBOARD_TYPES,
  INTERNAL_CLIPBOARD_TYPE,
  cleanWordHtml,
  copyParagraphs,
  copyRuns,
  createClipboardHandlers,
  clipboard_default as default,
  getClipboardImageFiles,
  getStandaloneClipboardImageFiles,
  handlePasteEvent,
  htmlToRuns,
  isEditorHtml,
  isWordHtml,
  paragraphsToClipboardContent,
  parseClipboardHtml,
  readFromClipboard,
  runsToClipboardContent,
  sanitizeInboundClipboardHtml,
  writeToClipboard
};
