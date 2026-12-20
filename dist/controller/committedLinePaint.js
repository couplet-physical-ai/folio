// src/controller/committedLinePaint.ts
import { canonicalTypingOf } from "../internal/canonicalTyping.js";
import { findBodyPmAnchor } from "../layout-bridge/dom/findBodyPmSpans.js";
import { readPaintedEnd, readPaintedStart } from "../utils/paintedPositions.js";
var SIMPLE_LATIN_LINE = /^[ -~À-ÖØ-öø-ſ‘’“”„–—§]+$/u;
var active = new WeakMap;
var clearCommittedLine = (pages) => {
  if (pages)
    active.get(pages)?.();
};
var paintCommittedLine = (pages, { transactions, newState }, paintCaret) => {
  const transaction = transactions.at(0);
  if (!pages || active.has(pages) || transactions.length !== 1 || !transaction || transaction.steps.length !== 1 || transaction.doc !== newState.doc)
    return;
  const input = canonicalTypingOf(transaction);
  if (!input || input.baseVersion !== 0 && !paintCaret)
    return;
  const { typing } = input;
  if (typing.at.story !== "main" || !/^[!-~]$/u.test(typing.text))
    return;
  const { $from, empty } = newState.selection;
  const paragraph = $from.parent;
  if (!empty || $from.depth !== 1 || paragraph.type.name !== "paragraph" || paragraph.childCount !== 1)
    return;
  const next = paragraph.firstChild;
  const start = $from.start();
  const previous = transaction.before.nodeAt(start - 1);
  const old = previous?.firstChild;
  if (!previous || !previous.sameMarkup(paragraph) || previous.childCount !== 1 || !next?.text || !old?.text || !old.sameMarkup(next) || !SIMPLE_LATIN_LINE.test(old.text))
    return;
  const index = $from.parentOffset - 1;
  if (index < 0 || next.text !== old.text.slice(0, index) + typing.text + old.text.slice(index))
    return;
  const box = findBodyPmAnchor(pages, start - 1);
  const line = box?.firstElementChild;
  const run = line?.firstElementChild;
  if (!box || box.style.direction === "rtl" || box.style.textIndent || box.style.paddingLeft || box.style.paddingRight || !box.classList.contains("layout-paragraph") || box.childNodes.length !== 1 || box.style.textAlign !== "left" || !(line instanceof HTMLElement) || !line.classList.contains("layout-line") || line.style.direction === "rtl" || line.style.textIndent || line.style.paddingLeft || line.style.paddingRight || line.style.marginLeft || line.style.marginRight || line.style.marginTop || line.style.width || line.childNodes.length !== 1 || !(run instanceof HTMLElement) || !run.classList.contains("layout-run-text") || run.childNodes.length !== 1 || !(run.firstChild instanceof Text) || run.textContent !== old.text || readPaintedStart(run) !== start || readPaintedEnd(run) !== start + old.text.length || run.style.textTransform || run.style.opacity || run.style.visibility || run.hidden)
    return;
  const width = Number.parseFloat(box.style.width);
  const size = Number.parseFloat(run.style.fontSize);
  if (!box.style.width.endsWith("px") || !run.style.fontSize.endsWith("px") || !(size > 0) || !(width - Number(line.dataset["measuredWidth"]) > 2 * size))
    return;
  const node = run.firstChild;
  const before = node.data;
  const after = next.text;
  const clear = () => {
    if (active.get(pages) !== clear)
      return;
    active.delete(pages);
    if (node.data === after)
      node.data = before;
  };
  active.set(pages, clear);
  node.data = after;
  if (paintCaret && !paintCaret(node, index + 1)) {
    clear();
    return;
  }
  return clear;
};
export {
  clearCommittedLine,
  paintCommittedLine
};
