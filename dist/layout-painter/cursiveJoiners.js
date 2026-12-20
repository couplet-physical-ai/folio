// src/layout-painter/cursiveJoiners.ts
import { hasCursiveLetter, joinsAcrossBoundary } from "../utils/cursiveJoining.js";
var ZERO_WIDTH_JOINER = "‍";
var JOINER_DATASET_KEY = "docxJoiner";
var SHAPING_NEUTRAL_STYLE_PROPERTIES = new Set([
  "color",
  "--doc-run-color",
  "backgroundColor",
  "background-color",
  "textDecoration",
  "text-decoration",
  "textDecorationColor",
  "text-decoration-color",
  "textDecorationStyle",
  "text-decoration-style",
  "textUnderlineOffset",
  "text-underline-offset",
  "verticalAlign",
  "vertical-align",
  "opacity",
  "borderBottom",
  "border-bottom",
  "outline"
]);
function paintedStyle(run, applyRunStyles, doc) {
  const probe = doc.createElement("span");
  applyRunStyles(probe, run);
  const style = {};
  for (const [property, value] of styleEntries(probe.style)) {
    if (value === "")
      continue;
    if (SHAPING_NEUTRAL_STYLE_PROPERTIES.has(property))
      continue;
    style[property] = value;
  }
  return style;
}
function styleEntries(style) {
  const declaration = style;
  if (typeof declaration.length === "number" && typeof declaration.item === "function" && typeof declaration.getPropertyValue === "function") {
    const entries = [];
    for (let index = 0;index < declaration.length; index++) {
      const property = declaration.item(index);
      entries.push([property, declaration.getPropertyValue(property)]);
    }
    return entries;
  }
  return Object.entries(style).filter((entry) => typeof entry[1] === "string");
}
var sameFace = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    if (a[key] !== b[key])
      return false;
  }
  return true;
};
function planCursiveJoiners({
  runs,
  textOf,
  applyRunStyles,
  doc
}) {
  const plan = new Map;
  if (runs.length < 2) {
    return plan;
  }
  let lineHasCursive = false;
  for (const run of runs) {
    const text = textOf(run);
    if (text !== undefined && hasCursiveLetter(text)) {
      lineHasCursive = true;
      break;
    }
  }
  if (!lineHasCursive) {
    return plan;
  }
  const styleCache = new Map;
  const styleOf = (run) => {
    const cached = styleCache.get(run);
    if (cached)
      return cached;
    const computed = paintedStyle(run, applyRunStyles, doc);
    styleCache.set(run, computed);
    return computed;
  };
  const mark = (run, side) => {
    const existing = plan.get(run);
    if (existing) {
      existing[side] = true;
      return;
    }
    plan.set(run, {
      leading: side === "leading",
      trailing: side === "trailing"
    });
  };
  for (let i = 0;i < runs.length - 1; i++) {
    const before = runs[i];
    const after = runs[i + 1];
    const beforeText = textOf(before);
    const afterText = textOf(after);
    if (beforeText === undefined || afterText === undefined)
      continue;
    if (!joinsAcrossBoundary(beforeText, afterText))
      continue;
    if (sameFace(styleOf(before), styleOf(after)))
      continue;
    mark(before, "trailing");
    mark(after, "leading");
  }
  return plan;
}
function createJoinerSpan(run, applyRunStyles, doc) {
  const span = doc.createElement("span");
  applyRunStyles(span, run);
  span.dataset[JOINER_DATASET_KEY] = "true";
  span.textContent = ZERO_WIDTH_JOINER;
  return span;
}
function withCursiveJoiners(runEl, run, plan, applyRunStyles, doc) {
  const sides = plan.get(run);
  if (!sides) {
    return [runEl];
  }
  const elements = [];
  if (sides.leading)
    elements.push(createJoinerSpan(run, applyRunStyles, doc));
  elements.push(runEl);
  if (sides.trailing)
    elements.push(createJoinerSpan(run, applyRunStyles, doc));
  return elements;
}
export {
  JOINER_DATASET_KEY,
  createJoinerSpan,
  planCursiveJoiners,
  withCursiveJoiners
};
