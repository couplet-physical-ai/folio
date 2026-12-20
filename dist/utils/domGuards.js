// src/utils/domGuards.ts
var findHtmlElement = (elements, predicate) => {
  for (const el of elements) {
    if (el instanceof HTMLElement && predicate(el)) {
      return el;
    }
  }
  return null;
};
var queryHtmlElement = (root, selector) => {
  const found = root.querySelector(selector);
  return found instanceof HTMLElement ? found : null;
};
var closestHtmlElement = (node, selector) => {
  if (!node) {
    return null;
  }
  const found = node.closest(selector);
  return found instanceof HTMLElement ? found : null;
};
var childHtmlElement = (el, index) => {
  const child = el.children[index];
  return child instanceof HTMLElement ? child : undefined;
};
var htmlQueryAll = (root, selector) => {
  const out = [];
  for (const el of root.querySelectorAll(selector)) {
    if (el instanceof HTMLElement) {
      out.push(el);
    }
  }
  return out;
};
var assertHtmlElement = (node, description) => {
  if (!(node instanceof HTMLElement)) {
    const where = description ? ` (${description})` : "";
    throw new TypeError(`Expected HTMLElement${where}`);
  }
  return node;
};
export {
  assertHtmlElement,
  childHtmlElement,
  closestHtmlElement,
  findHtmlElement,
  htmlQueryAll,
  queryHtmlElement
};
