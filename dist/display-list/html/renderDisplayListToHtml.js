// src/display-list/html/renderDisplayListToHtml.ts
import { renderDisplayListToDom } from "../dom/renderDisplayListToDom.js";
var VOID_TAGS = new Set(["img", "br", "hr"]);
var createStubElement = (tagName) => {
  const children = [];
  const attributes = {};
  return {
    tagName,
    style: {},
    dataset: {},
    attributes,
    children,
    className: "",
    id: "",
    textContent: "",
    alt: "",
    src: "",
    href: "",
    title: "",
    append: (...nodes) => {
      children.push(...nodes);
    },
    appendChild: (node) => {
      children.push(node);
      return node;
    },
    setAttribute: (name, value) => {
      attributes[name] = value;
    }
  };
};
var stubDocument = () => {
  const doc = { createElement: createStubElement };
  return doc;
};
var asStub = (element) => element;
var VENDOR_PREFIXES = ["webkit-", "moz-", "ms-", "o-"];
var toKebabCase = (name) => {
  const hyphenated = name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
  return VENDOR_PREFIXES.some((prefix) => hyphenated.startsWith(prefix)) ? `-${hyphenated}` : hyphenated;
};
var escapeHtmlText = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
var escapeAttribute = (value) => escapeHtmlText(value).replaceAll('"', "&quot;");
var serializeStyle = (style) => Object.entries(style).map(([property, value]) => `${toKebabCase(property)}: ${value}`).join("; ");
var RAW_TEXT_TAGS = new Set(["style", "script"]);
var rawElementText = (text) => text.replaceAll("</", "<\\/");
var serializeElement = (element) => {
  const attributes = [];
  if (element.className !== "")
    attributes.push(`class="${escapeAttribute(element.className)}"`);
  if (element.id !== "")
    attributes.push(`id="${escapeAttribute(element.id)}"`);
  if (element.href !== "")
    attributes.push(`href="${escapeAttribute(element.href)}"`);
  if (element.src !== "")
    attributes.push(`src="${escapeAttribute(element.src)}"`);
  if (element.title !== "")
    attributes.push(`title="${escapeAttribute(element.title)}"`);
  if (element.tagName === "img")
    attributes.push(`alt="${escapeAttribute(element.alt)}"`);
  for (const [name, value] of Object.entries(element.attributes)) {
    attributes.push(`${name}="${escapeAttribute(value)}"`);
  }
  for (const [key, value] of Object.entries(element.dataset)) {
    attributes.push(`data-${toKebabCase(key)}="${escapeAttribute(value)}"`);
  }
  const style = serializeStyle(element.style);
  if (style !== "")
    attributes.push(`style="${escapeAttribute(style)}"`);
  const open = [element.tagName, ...attributes].join(" ");
  if (VOID_TAGS.has(element.tagName)) {
    return `<${open} />`;
  }
  if (element.children.length > 0) {
    return `<${open}>${element.children.map(serializeElement).join("")}</${element.tagName}>`;
  }
  const inner = RAW_TEXT_TAGS.has(element.tagName) ? rawElementText(element.textContent) : escapeHtmlText(element.textContent);
  return `<${open}>${inner}</${element.tagName}>`;
};
var pageSlot = (markup, page) => `<div class="layout-page-slot" style="position: relative; overflow: hidden; width: ${String(Math.ceil(page.widthPx))}px; height: ${String(Math.ceil(page.heightPx))}px">${markup}</div>`;
var renderDisplayListPagesToHtml = (list, options = {}) => renderDisplayListToDom(list, {
  doc: stubDocument(),
  binaryUrls: "dataUrl",
  ...options.pageBackground !== undefined && {
    pageBackground: options.pageBackground
  }
}).map((element, index) => {
  const markup = serializeElement(asStub(element));
  const page = list.pages.at(index);
  return page === undefined ? markup : pageSlot(markup, page);
});
var renderDisplayListToHtml = (list, options = {}) => {
  const gap = options.pageGapPx ?? 0;
  const canvas = rawElementText(options.canvasColor ?? "#fff");
  const layout = gap > 0 ? `body { display: flex; flex-direction: column; align-items: center; gap: ${String(gap)}px; padding: ${String(gap)}px 0; }` : "";
  return [
    "<!doctype html>",
    `<html><head><meta charset="utf-8"><title>${escapeHtmlText(options.title ?? "")}</title><style>`,
    rawElementText(options.fontFaceCss ?? ""),
    `html, body { margin: 0; padding: 0; background: ${canvas}; }`,
    layout,
    "</style></head><body>",
    renderDisplayListPagesToHtml(list, options).join(""),
    "</body></html>"
  ].join(`
`);
};
export {
  escapeHtmlText,
  renderDisplayListPagesToHtml,
  renderDisplayListToHtml
};
