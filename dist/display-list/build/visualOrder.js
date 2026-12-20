// src/display-list/build/visualOrder.ts
import { isFloatingImageRun } from "../../layout-engine/types.js";
import { BIDI_DIRECTION } from "../../shaping/shaper.js";
import { maxOf } from "../../utils/extremes.js";
import { ordersRightToLeft } from "../../utils/scriptSegments.js";
var CONTROL = {
  embedLeftToRight: "‪",
  embedRightToLeft: "‫",
  popEmbedding: "‬",
  overrideLeftToRight: "‭",
  overrideRightToLeft: "‮",
  isolateLeftToRight: "⁦",
  isolateRightToLeft: "⁧",
  popIsolate: "⁩"
};
var OBJECT_REPLACEMENT = "￼";
var statedDirection = ({
  rtl,
  bidiWrapper
}) => {
  if (rtl !== undefined) {
    return rtl ? "rtl" : "ltr";
  }
  return bidiWrapper?.direction;
};
var controlsOf = (run, paragraphIsRtl) => {
  const stated = statedDirection(run);
  const isRtl = stated === undefined ? paragraphIsRtl : stated === "rtl";
  switch (run.bidiWrapper?.control) {
    case "override":
      return {
        open: isRtl ? CONTROL.overrideRightToLeft : CONTROL.overrideLeftToRight,
        close: CONTROL.popEmbedding
      };
    case "embedding":
      return {
        open: isRtl ? CONTROL.embedRightToLeft : CONTROL.embedLeftToRight,
        close: CONTROL.popEmbedding
      };
    case undefined:
      return stated === undefined ? { open: "", close: "" } : {
        open: isRtl ? CONTROL.isolateRightToLeft : CONTROL.isolateLeftToRight,
        close: CONTROL.popIsolate
      };
  }
};
var bidiRunOf = (run, textOf, paragraphIsRtl) => {
  switch (run.kind) {
    case "text":
      return run.hidden ? { text: "", open: "", close: "" } : { text: textOf(run), ...controlsOf(run, paragraphIsRtl) };
    case "field":
      return { text: textOf(run), ...controlsOf(run, paragraphIsRtl) };
    case "tab":
      return { text: "\t", open: "", close: "" };
    case "image":
      return {
        text: isFloatingImageRun(run) ? "" : OBJECT_REPLACEMENT,
        open: "",
        close: ""
      };
    case "math":
      return { text: OBJECT_REPLACEMENT, open: "", close: "" };
    case "lineBreak":
    case "renderedPageBreak":
      return { text: "", open: "", close: "" };
    default:
      return run;
  }
};
var readsRightToLeft = (runs, paragraphIsRtl) => paragraphIsRtl || runs.some(({ text, open }) => ordersRightToLeft(open + text));
var LINE_ORDER = {
  logical: "logical",
  visual: "visual",
  unresolved: "unresolved"
};
var resolveLineOrder = ({
  runs,
  textOf,
  paragraphIsRtl,
  shaper
}) => {
  const bidiRuns = runs.map((run) => bidiRunOf(run, textOf, paragraphIsRtl));
  if (!readsRightToLeft(bidiRuns, paragraphIsRtl)) {
    return { type: LINE_ORDER.logical };
  }
  if (shaper === null) {
    return { type: LINE_ORDER.unresolved };
  }
  let text = "";
  let codePoints = 0;
  const append = (part) => {
    text += part;
    codePoints += [...part].length;
  };
  const firstCodePoints = [];
  let open = "";
  let close = "";
  for (const bidiRun of bidiRuns) {
    if (bidiRun.text.length > 0 && bidiRun.open !== open) {
      append(close);
      append(bidiRun.open);
      ({ open, close } = bidiRun);
    }
    firstCodePoints.push(codePoints);
    append(bidiRun.text);
  }
  append(close);
  const { levels } = shaper.resolveBidi({
    text,
    direction: paragraphIsRtl ? BIDI_DIRECTION.rightToLeft : BIDI_DIRECTION.leftToRight
  });
  const paragraphLevel = paragraphIsRtl ? 1 : 0;
  const levelAt = (codePoint) => levels[codePoint] ?? paragraphLevel;
  return {
    type: LINE_ORDER.visual,
    levels: {
      levelOf: (runIndex) => levelAt(firstCodePoints[runIndex] ?? levels.length),
      piecesOf: (runIndex, start, end) => {
        const pieces = [];
        let codePoint = firstCodePoints[runIndex] ?? levels.length;
        let offset = 0;
        for (const character of bidiRuns[runIndex]?.text ?? "") {
          if (offset >= start && offset < end) {
            const level = levelAt(codePoint);
            const last = pieces.at(-1);
            if (last?.level === level) {
              last.end = offset + character.length;
            } else {
              pieces.push({
                start: offset,
                end: offset + character.length,
                level
              });
            }
          }
          offset += character.length;
          codePoint += 1;
        }
        return pieces;
      }
    }
  };
};
var visualOffsets = (items) => {
  const order = items.map((_, index) => index);
  const levels = items.map(({ level }) => level);
  const highest = maxOf(levels, 0);
  for (let level = highest;level > 0; level -= 1) {
    let start = 0;
    while (start < order.length) {
      let end = start;
      while (end < order.length && (levels[order[end] ?? 0] ?? 0) >= level) {
        end += 1;
      }
      if (end > start) {
        order.splice(start, end - start, ...order.slice(start, end).reverse());
      }
      start = end + 1;
    }
  }
  const offsets = items.map(() => 0);
  let xPx = 0;
  for (const index of order) {
    offsets[index] = xPx;
    xPx += items[index]?.widthPx ?? 0;
  }
  return offsets;
};
var directionOfLevel = (level) => level % 2 === 1 ? "rtl" : "ltr";
export {
  LINE_ORDER,
  directionOfLevel,
  resolveLineOrder,
  statedDirection,
  visualOffsets
};
