// src/layout-engine/measure/tableBorderBands.ts
import { paintedStrokeWidth, paintsCssBorder } from "../../utils/borderCss.js";
import { parseColorString } from "../../utils/colorResolver.js";
import { pointsToPixels } from "../../utils/units.js";
var TABLE_BORDER_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6})$/iu;
var BLACK = "#000000";
var LARGE_BEVEL_WIDTH_PX = 4;
var MAX_CHANNEL = 255;
var LIGHTNESS_STEPS = 240;
var MIDDLE_TONE_DROP = 70;
var DARK_TONE_DROP = 80;
var THIN_COMPOUND_STROKE_PX = 1;
var THICK_COMPOUND_STROKE_PX = 2;
var DOT_DASH_DASH_WIDTH_FACTOR = 7;
var DOT_DASH_DOT_WIDTH_FACTOR = 3;
var DASH_WIDTH_FACTOR = 4;
var DOT_DOT_DASH_DASH_WIDTH_FACTOR = 6;
var DOT_DOT_DASH_DOT_WIDTH_FACTOR = 2;
var MIN_SMALL_GAP_STROKE_PX = pointsToPixels(0.25);
var COMPOUND_SEGMENTS = {
  double: ["authored", "authored", "authored"],
  thinThickSmallGap: [
    "authoredStroke",
    THIN_COMPOUND_STROKE_PX,
    THIN_COMPOUND_STROKE_PX
  ],
  thickThinSmallGap: [
    THIN_COMPOUND_STROKE_PX,
    THIN_COMPOUND_STROKE_PX,
    "authoredStroke"
  ],
  thinThickLargeGap: [
    THICK_COMPOUND_STROKE_PX,
    "authored",
    THIN_COMPOUND_STROKE_PX
  ],
  thickThinLargeGap: [
    THIN_COMPOUND_STROKE_PX,
    "authored",
    THICK_COMPOUND_STROKE_PX
  ]
};
function hasCompoundTableBorderBands(style) {
  return typeof style === "string" && Object.hasOwn(COMPOUND_SEGMENTS, style);
}
var HATCH_BAND_PX = 4;
var TABLE_BORDER_HATCH = {
  pitchPx: 0.96,
  lineWidthPx: 0.32,
  slots: [true, true, true, false, true, false, true, true]
};
function tableBorderColor(color = BLACK) {
  if (!TABLE_BORDER_COLOR.test(color))
    return;
  if (color.length !== 4)
    return color;
  const rgb = parseColorString(color)?.rgb;
  return rgb ? `#${rgb}` : undefined;
}
function beveledEdge(border) {
  if (border?.style !== "ridge" && border?.style !== "groove")
    return;
  const width = border.width ?? 1;
  const color = tableBorderColor(border.color);
  if (!(width > 0) || !Number.isFinite(width) || color === undefined)
    return;
  const shoulder = width >= LARGE_BEVEL_WIDTH_PX ? 2 : 1;
  return { width, shoulder, color, recessed: border.style === "groove" };
}
function compoundEdge(border) {
  const style = border?.authoredStyle;
  if (!border || !hasCompoundTableBorderBands(style))
    return;
  const width = border.width ?? 1;
  const color = tableBorderColor(border.color);
  if (!(width > 0) || !Number.isFinite(width) || color === undefined)
    return;
  const segmentWidth = (segment) => {
    if (segment === "authored")
      return width;
    if (segment === "authoredStroke")
      return Math.max(width, MIN_SMALL_GAP_STROKE_PX);
    return segment;
  };
  const [first, gap, last] = COMPOUND_SEGMENTS[style];
  const firstPx = segmentWidth(first);
  const gapPx = segmentWidth(gap);
  const lastPx = segmentWidth(last);
  return { firstPx, lastPx, gapPx, color, widthPx: firstPx + gapPx + lastPx };
}
function tableCellBorderDash(border) {
  if (!border)
    return;
  const widthPx = border.width ?? 1;
  if (!(widthPx > 0) || !Number.isFinite(widthPx))
    return;
  switch (border.authoredStyle) {
    case "dashed": {
      const length = widthPx * DASH_WIDTH_FACTOR;
      return { widthPx, dashArrayPx: [length, length] };
    }
    case "dashSmallGap":
      return {
        widthPx,
        dashArrayPx: [widthPx * DASH_WIDTH_FACTOR, widthPx]
      };
    case "dotDash": {
      const shortPx = widthPx * DOT_DASH_DOT_WIDTH_FACTOR;
      return {
        widthPx,
        dashArrayPx: [
          widthPx * DOT_DASH_DASH_WIDTH_FACTOR,
          shortPx,
          shortPx,
          shortPx
        ]
      };
    }
    case "dotDotDash": {
      const shortPx = widthPx * DOT_DOT_DASH_DOT_WIDTH_FACTOR;
      return {
        widthPx,
        dashArrayPx: [
          widthPx * DOT_DOT_DASH_DASH_WIDTH_FACTOR,
          shortPx,
          shortPx,
          shortPx,
          shortPx,
          shortPx
        ]
      };
    }
    default:
      return;
  }
}
function tableCellBorderHatch(border) {
  if (border?.authoredStyle !== "dashDotStroked")
    return;
  return { widthPx: HATCH_BAND_PX, hatch: TABLE_BORDER_HATCH };
}
var patternedEdgeWidth = (border) => tableCellBorderBands(border)?.widthPx ?? tableCellBorderHatch(border)?.widthPx ?? tableCellBorderDash(border)?.widthPx;
function tableCellEdgeStrokeWidth(border) {
  if (border === undefined || !paintsCssBorder(border.style))
    return 0;
  return patternedEdgeWidth(border) ?? paintedStrokeWidth(border.width);
}
function tableCellEdgeInset(border) {
  if (border === undefined || !paintsCssBorder(border.style))
    return 0;
  const patterned = patternedEdgeWidth(border);
  if (patterned !== undefined)
    return patterned;
  return border.width !== undefined && border.width > 0 ? paintedStrokeWidth(border.width) : 0;
}
function gray(channel) {
  return { r: channel, g: channel, b: channel, a: 1 };
}
function rgbTone(hex) {
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
    a: 1
  };
}
function embossTones(color) {
  const hex = color.slice(1).toLowerCase();
  if (hex === "000000")
    return [gray(192), gray(96), gray(0)];
  if (hex === "ffffff")
    return [gray(255), gray(160), gray(128)];
  const { r, g, b } = rgbTone(hex);
  const low = Math.min(r, g, b);
  const high = Math.max(r, g, b);
  const chroma = high - low;
  const lightness = (low + high) / (2 * MAX_CHANNEL);
  const sourceLevel = Math.round(lightness * LIGHTNESS_STEPS);
  const light = Math.min(LIGHTNESS_STEPS, sourceLevel >= LIGHTNESS_STEPS / 2 ? sourceLevel : sourceLevel + (sourceLevel >= LIGHTNESS_STEPS / 4 ? 40 : 80));
  const chromaAt = (level) => 1 - Math.abs(2 * level - 1);
  const toneAt = (lightnessStep) => {
    const level = lightnessStep / LIGHTNESS_STEPS;
    if (chroma === 0)
      return gray(Math.floor(level * MAX_CHANNEL));
    const scale = chromaAt(level) / chromaAt(lightness);
    const base = MAX_CHANNEL * level - chroma * scale / 2;
    const channel = (value) => Math.round((value - low) * scale + base);
    return { r: channel(r), g: channel(g), b: channel(b), a: 1 };
  };
  return [
    toneAt(light),
    toneAt(Math.max(0, light - MIDDLE_TONE_DROP)),
    toneAt(Math.max(0, light - DARK_TONE_DROP))
  ];
}
function tableCellBorderBands(border) {
  const compound = compoundEdge(border);
  if (compound) {
    const { firstPx, gapPx, lastPx, widthPx } = compound;
    const color = rgbTone(compound.color.slice(1));
    return {
      widthPx,
      bands: [
        { offsetPx: 0, widthPx: firstPx, color },
        { offsetPx: firstPx + gapPx, widthPx: lastPx, color }
      ]
    };
  }
  const edge = beveledEdge(border);
  if (!edge)
    return;
  const { width, shoulder, color, recessed } = edge;
  const [light, middle, dark] = embossTones(color);
  return {
    widthPx: width + 2 * shoulder,
    bands: [
      { offsetPx: 0, widthPx: shoulder, color: recessed ? dark : light },
      { offsetPx: shoulder, widthPx: width, color: middle },
      {
        offsetPx: shoulder + width,
        widthPx: shoulder,
        color: recessed ? light : dark
      }
    ]
  };
}
export {
  hasCompoundTableBorderBands,
  tableCellBorderBands,
  tableCellBorderDash,
  tableCellBorderHatch,
  tableCellEdgeInset,
  tableCellEdgeStrokeWidth
};
