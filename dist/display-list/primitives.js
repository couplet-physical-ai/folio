// src/display-list/primitives.ts
import { panic } from "better-result";
import { hasCursiveLetter, joinsAcrossBoundary } from "../utils/cursiveJoining.js";
import {
  isComplexScriptCodePoint,
  hasComplexScript
} from "../utils/scriptSegments.js";
var glyphCellOffsetsPx = (run) => {
  const totalPx = run.advancesPx.reduce((total, advance) => total + advance, 0);
  const offsetsPx = [];
  let consumedPx = 0;
  for (const advancePx of run.advancesPx) {
    offsetsPx.push(run.direction === "ltr" ? consumedPx : totalPx - consumedPx - advancePx);
    consumedPx += advancePx;
  }
  return offsetsPx;
};
var PRIMITIVE_KIND_NAMES = {
  glyphRun: "glyphRun",
  rect: "rect",
  line: "line",
  polygon: "polygon",
  polyline: "polyline",
  image: "image",
  clipGroup: "clipGroup",
  rotateGroup: "rotateGroup",
  opacityGroup: "opacityGroup"
};
var DISPLAY_PRIMITIVE_KINDS = Object.values(PRIMITIVE_KIND_NAMES);
var STROKE_DASH_FACTORS = {
  solid: null,
  dashed: { dash: 3, gap: 2 },
  dotted: { dash: 1, gap: 1 },
  double: null,
  wavy: null
};
var DOUBLE_STROKE_GAP_FACTOR = 1;
var WAVY_STROKE_PERIOD_FACTOR = 6;
var WAVY_STROKE_AMPLITUDE_FACTOR = 2;
var PDF_NUMBER_DECIMALS = 4;
var pdfQuantized = (value) => {
  const rounded = Number(value.toFixed(PDF_NUMBER_DECIMALS));
  return rounded === 0 ? 0 : rounded;
};
var strokeCrossExtentPx = (stroke) => {
  switch (stroke.pattern) {
    case "solid":
    case "dashed":
    case "dotted":
      return stroke.thicknessPx;
    case "double":
      return stroke.thicknessPx * (2 + DOUBLE_STROKE_GAP_FACTOR);
    case "wavy":
      return stroke.thicknessPx * (WAVY_STROKE_AMPLITUDE_FACTOR + 1);
    default: {
      const unreachable = stroke.pattern;
      panic(`strokeCrossExtentPx: unhandled stroke pattern ${JSON.stringify(unreachable)}`);
    }
  }
};
var BLACK = { r: 0, g: 0, b: 0, a: 1 };
var WHITE = { r: 255, g: 255, b: 255, a: 1 };
var HIT_REGION_KINDS = {
  pageContent: "pageContent",
  headerSlot: "headerSlot",
  footerSlot: "footerSlot",
  note: "note",
  paragraph: "paragraph",
  line: "line",
  emptyRun: "emptyRun",
  tab: "tab",
  image: "image",
  table: "table",
  tableRow: "tableRow",
  tableCell: "tableCell",
  textBox: "textBox"
};
var walkRegions = (primitives, regions, visitor) => {
  const visit = (from, to, children) => {
    let cursor = from;
    for (const child of children) {
      for (;cursor < child.from; cursor += 1) {
        const primitive = primitives[cursor];
        if (primitive !== undefined) {
          visitor.onPrimitive(primitive, cursor);
        }
      }
      visitor.enter(child);
      visit(child.from, child.to, child.children);
      visitor.exit(child);
      cursor = child.to;
    }
    for (;cursor < to; cursor += 1) {
      const primitive = primitives[cursor];
      if (primitive !== undefined) {
        visitor.onPrimitive(primitive, cursor);
      }
    }
  };
  visit(0, primitives.length, regions);
};
export {
  BLACK,
  DISPLAY_PRIMITIVE_KINDS,
  DOUBLE_STROKE_GAP_FACTOR,
  HIT_REGION_KINDS,
  STROKE_DASH_FACTORS,
  WAVY_STROKE_AMPLITUDE_FACTOR,
  WAVY_STROKE_PERIOD_FACTOR,
  WHITE,
  glyphCellOffsetsPx,
  hasComplexScript,
  hasCursiveLetter,
  isComplexScriptCodePoint,
  joinsAcrossBoundary,
  pdfQuantized,
  strokeCrossExtentPx,
  walkRegions
};
