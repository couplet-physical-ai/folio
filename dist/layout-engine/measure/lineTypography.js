// src/layout-engine/measure/lineTypography.ts
import {
  CJK_FALLBACK_FONT_FAMILY,
  DEFAULT_SINGLE_LINE_RATIO,
  isCjkFont
} from "../../utils/fontResolver.js";
import {
  hasCjk,
  hasComplexScript,
  hasEastAsiaSlotText,
  SCRIPT_CLASS,
  segmentByScript
} from "../../utils/scriptSegments.js";
import { scriptStyle } from "./advanceComposition.js";
import {
  applyComplexScriptFormatting,
  hasComplexScriptFormatting
} from "./complexScriptFormatting.js";
import { resolveListMarkerFont } from "./listMarkerWidth.js";
import { DEFAULT_FONT_FAMILY, ptToPx } from "./measureHelpers.js";
import { getFontMetrics } from "./measureProvider.js";
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT_MULTIPLIER
} from "./paragraphMeasureShared.js";
function cjkLineHeightStyle(run, baseStyle) {
  if (!run.text) {
    return baseStyle;
  }
  const eastAsia = baseStyle.eastAsiaFontFamily;
  const eastAsiaFace = eastAsia !== undefined && isCjkFont(eastAsia);
  if (!hasCjk(run.text) && !(eastAsiaFace && hasEastAsiaSlotText(run.text, baseStyle.eastAsiaHint))) {
    return baseStyle;
  }
  if (eastAsia !== undefined && eastAsiaFace) {
    const result = { ...baseStyle, fontFamily: eastAsia };
    delete result.alternateFontFamily;
    if (baseStyle.eastAsiaAlternateFontFamily !== undefined) {
      result.alternateFontFamily = baseStyle.eastAsiaAlternateFontFamily;
    }
    return result;
  }
  if (isCjkFont(baseStyle.fontFamily ?? DEFAULT_FONT_FAMILY)) {
    return baseStyle;
  }
  return { ...baseStyle, fontFamily: CJK_FALLBACK_FONT_FAMILY };
}
function complexScriptLineHeightStyle(run, baseStyle) {
  if (!hasComplexScriptFormatting(run) || !run.forceComplexScript && !hasComplexScript(run.text)) {
    return baseStyle;
  }
  const complexStyle = applyComplexScriptFormatting(baseStyle, run);
  return (complexStyle.fontSize ?? DEFAULT_FONT_SIZE) >= (baseStyle.fontSize ?? DEFAULT_FONT_SIZE) ? complexStyle : baseStyle;
}
function calculateTypographyMetrics(fontSize, spacing, metrics) {
  const fontSizePx = ptToPx(fontSize);
  const ascent = metrics?.fontBoxAscent ?? fontSizePx * 0.8;
  const descent = metrics?.fontBoxDescent ?? fontSizePx * 0.2;
  const ratio = metrics?.singleLineRatio ?? DEFAULT_SINGLE_LINE_RATIO;
  const singleLineBase = fontSizePx * ratio;
  let lineHeight;
  if (spacing?.lineRule === "exact" && spacing.line !== undefined) {
    lineHeight = spacing.line;
  } else if (spacing?.lineRule === "atLeast" && spacing.line !== undefined) {
    const defaultHeight = singleLineBase * DEFAULT_LINE_HEIGHT_MULTIPLIER;
    lineHeight = Math.max(spacing.line, defaultHeight);
  } else if (spacing?.line !== undefined && spacing.lineUnit === "multiplier") {
    lineHeight = singleLineBase * spacing.line;
  } else if (spacing?.line !== undefined && spacing.lineUnit === "px") {
    lineHeight = spacing.line;
  } else {
    lineHeight = singleLineBase * DEFAULT_LINE_HEIGHT_MULTIPLIER;
  }
  return { ascent, descent, lineHeight };
}
function automaticExtraLineSpacing({
  fontSize,
  spacing,
  metrics
}) {
  if (spacing?.line === undefined || !Number.isFinite(spacing.line) || spacing.lineUnit !== "multiplier" || spacing.lineRule === "exact" || spacing.lineRule === "atLeast" || spacing.line <= DEFAULT_LINE_HEIGHT_MULTIPLIER) {
    return 0;
  }
  const ratio = metrics?.singleLineRatio ?? DEFAULT_SINGLE_LINE_RATIO;
  const singleLineBase = ptToPx(fontSize) * ratio;
  return singleLineBase * (spacing.line - DEFAULT_LINE_HEIGHT_MULTIPLIER);
}
function singleLineExtent(fontSize, metrics) {
  const height = ptToPx(fontSize) * metrics.singleLineRatio;
  const box = metrics.fontBoxAscent + metrics.fontBoxDescent;
  const share = box > 0 ? metrics.fontBoxAscent / box : 0.8;
  return { above: height * share, below: height * (1 - share) };
}
function growLineForShiftedRuns(typography, line, shifted, spacing) {
  if (!shifted || spacing?.lineRule === "exact") {
    return typography;
  }
  const above = Math.max(0, shifted.above - line.above);
  const below = Math.max(0, shifted.below - line.below);
  if (above === 0 && below === 0) {
    return typography;
  }
  if (spacing?.lineRule === "atLeast") {
    const natural = line.above + line.below + above + below;
    const growth = natural - typography.lineHeight;
    if (growth <= 0) {
      return typography;
    }
    const aboveShare = growth * above / (above + below);
    return {
      ascent: typography.ascent + aboveShare,
      descent: typography.descent + growth - aboveShare,
      lineHeight: natural
    };
  }
  return {
    ascent: typography.ascent + above,
    descent: typography.descent + below,
    lineHeight: typography.lineHeight + above + below
  };
}
var listMarkerMetrics = (face, text) => {
  let tallest;
  const hasHAnsiFont = face.hAnsiFontFamily !== undefined;
  for (const segment of segmentByScript(text, { hasHAnsiFont })) {
    const metrics = getFontMetrics(segment.script === SCRIPT_CLASS.hAnsi ? scriptStyle(face, SCRIPT_CLASS.hAnsi) : cjkLineHeightStyle(segment, face));
    if (!tallest || metrics.singleLineRatio > tallest.singleLineRatio) {
      tallest = metrics;
    }
  }
  return tallest ?? getFontMetrics(face);
};
function tallestWithListMarker(fontSize, metrics, attrs) {
  if (!attrs?.listMarker || attrs.listMarkerHidden) {
    return { fontSize, metrics };
  }
  const marker = resolveListMarkerFont({ attrs });
  const markerMetrics = listMarkerMetrics(marker, attrs.listMarker);
  const markerHeight = marker.fontSize * markerMetrics.singleLineRatio;
  if (markerHeight <= fontSize * metrics.singleLineRatio) {
    return { fontSize, metrics };
  }
  return marker.fontSize > fontSize ? { fontSize: marker.fontSize, metrics: markerMetrics } : {
    fontSize,
    metrics: { ...metrics, singleLineRatio: markerHeight / fontSize }
  };
}
var WORD_SINGLE_LINE_FLOOR = 1.15;
function calculateEmptyParagraphMetrics(fontSize, spacing, fontFamily, attrs) {
  const metrics = getFontMetrics({
    ...attrs?.embeddedFontFamilyMap ? { embeddedFontFamilyMap: attrs.embeddedFontFamilyMap } : {},
    ...attrs?.documentFontFacts ? { documentFontFacts: attrs.documentFontFacts } : {},
    fontSize,
    fontFamily: fontFamily ?? DEFAULT_FONT_FAMILY,
    ...attrs?.defaultAlternateFontFamily !== undefined ? { alternateFontFamily: attrs.defaultAlternateFontFamily } : {}
  });
  const tallest = tallestWithListMarker(fontSize, metrics, attrs);
  const result = calculateTypographyMetrics(tallest.fontSize, spacing, tallest.metrics);
  const lineRule = spacing?.lineRule ?? "auto";
  if (lineRule === "auto" || lineRule === "atLeast") {
    const fontSizePx = ptToPx(fontSize);
    const floor = fontSizePx * WORD_SINGLE_LINE_FLOOR;
    if (result.lineHeight < floor) {
      return applyDocumentGrid({ ...result, lineHeight: floor }, attrs, spacing);
    }
  }
  return applyDocumentGrid(result, attrs, spacing);
}
function applyDocumentGrid(typography, attrs, spacing) {
  const pitch = attrs?.documentGridLinePitch;
  if (pitch === undefined || pitch <= 0 || attrs?.snapToGrid === false) {
    return typography;
  }
  if (spacing?.lineRule === "exact") {
    return typography;
  }
  const lineHeight = Math.ceil(typography.lineHeight / pitch - 1e-9) * pitch;
  return lineHeight === typography.lineHeight ? typography : { ...typography, lineHeight };
}
export {
  applyDocumentGrid,
  automaticExtraLineSpacing,
  calculateEmptyParagraphMetrics,
  calculateTypographyMetrics,
  cjkLineHeightStyle,
  complexScriptLineHeightStyle,
  growLineForShiftedRuns,
  singleLineExtent,
  tallestWithListMarker
};
