// src/display-list/build/paragraphPrimitives.ts
import { lineFieldText, paintedFieldText } from "../../fields/paintedFieldText.js";
import { automaticRunGap } from "../../layout-engine/measure/automaticTextSpacing.js";
import {
  getListMarkerInlineWidth,
  getListMarkerVisualOffset,
  resolveListMarkerFont
} from "../../layout-engine/measure/listMarkerWidth.js";
import { mathRunFontStyle } from "../../layout-engine/measure/mathRunMetrics.js";
import {
  buildRunFontStyle,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  ptToPx
} from "../../layout-engine/measure/measureHelpers.js";
import {
  getFontMetrics,
  measureTextWidth
} from "../../layout-engine/measure/measureProvider.js";
import { measureFieldWidth } from "../../layout-engine/measure/paragraphMeasureShared.js";
import { defaultTabStopPastLineEnd } from "../../layout-engine/measure/paragraphTabs.js";
import {
  SMALL_CAPS_SCALE,
  smallCapsSegments
} from "../../layout-engine/measure/smallCapsCasing.js";
import {
  calculateTabWidth,
  pixelsToTwips
} from "../../layout-engine/measure/tabCalculator.js";
import {
  isTextOutsideBand
} from "../../layout-engine/measure/tableVisibleBand.js";
import {
  countCompressibleSpaces,
  toPaintedText
} from "../../layout-engine/measure/textMeasurementPolicy.js";
import { resolveParagraphBorderHorizontalOutsets } from "../../layout-painter/borderStroke.js";
import { getAutomaticTextColorForBackground } from "../../layout-painter/documentColors.js";
import {
  getLeaderChar,
  getRenderableListMarkerColor,
  getRenderableTextColor,
  paragraphHasTrackedChanges,
  planJustifiedLineSpaces,
  sliceRunsForLine,
  splitCollapsibleLineEdgeSpaces,
  splitTextRunsByEastAsia,
  startsAfterSoftWrap,
  takesJustifiedSlack,
  UNICODE_BIDI_BY_WRAPPER_CONTROL
} from "../../layout-painter/renderParagraph.js";
import { isFloatingImageRun } from "../../layout-painter/renderUtils.js";
import { resolvedShaper } from "../../shaping/shaper.js";
import { getParagraphFrame } from "../../utils/paragraphFrame.js";
import {
  bordersFormGroup,
  fragmentBorderEdges,
  paragraphsFormBorderGroup,
  resolveParagraphBorderVerticalOffsets,
  resolveParagraphBoxEdges,
  resolveParagraphShadingGapTopPx
} from "../../utils/paragraphGrouping.js";
import {
  hangingPunctuationOverflow,
  inlinePictureVisibleBounds,
  isInlinePictureRun,
  justifiedFinalLineStretches,
  resolveParagraphLineGeometryForBlock,
  resolvePhysicalParagraphInlineLayout
} from "../../utils/paragraphInlineLayout.js";
import { inlineImageBoundingBox } from "../../utils/rotationBoundingBox.js";
import {
  hasDistinctHAnsiFont,
  SCRIPT_CLASS,
  segmentByScript
} from "../../utils/scriptSegments.js";
import { sanitizeExternalUrl } from "../../utils/urlSecurity.js";
import {
  DOUBLE_STROKE_GAP_FACTOR,
  HIT_REGION_KINDS,
  strokeCrossExtentPx
} from "../primitives.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { trackedChangeColor } from "./buildContext.js";
import { DOC_CANVAS_TEXT, parseDisplayColor } from "./colors.js";
import { buildGlyphs, glyphRunText } from "./glyphs.js";
import { paintImage } from "./imagePrimitives.js";
import {
  resolveBorderStroke,
  underlinePattern,
  underlineStrokeCount,
  underlineWeight
} from "./strokes.js";
import {
  strikethroughCenterYPx,
  underlineCenterYPx,
  underlineThicknessPx
} from "./textDecorations.js";
import { unsupportedRunItem } from "./unsupported.js";
import {
  directionOfLevel,
  LINE_ORDER,
  resolveLineOrder,
  statedDirection,
  visualOffsets
} from "./visualOrder.js";
var HYPERLINK_COLOR = { r: 5, g: 99, b: 193, a: 1 };
var COMMENT_BACKGROUND = { r: 255, g: 212, b: 0, a: 0.08 };
var COMMENT_BORDER = { r: 180, g: 130, b: 0, a: 0.24 };
var COMMENT_BORDER_WIDTH_PX = 1;
var SUPERSCRIPT_RISE_RATIO = 0.4;
var SUBSCRIPT_DROP_RATIO = 0.2;
var WIDTH_EPSILON_PX = 0.5;
var BAR_BORDER_OFFSET_PX = 8;
var REVIEW_BAR_OFFSET_PX = 24;
var REVIEW_BAR_COLOR = { r: 0, g: 0, b: 0, a: 1 };
var AUTOMATIC_TEXT_COLOR_VALUES = new Set(["auto", "windowtext"]);
var isAutomaticTextColor = (color) => AUTOMATIC_TEXT_COLOR_VALUES.has(color.trim().toLowerCase().replace(/^#/u, ""));
var isNoteReferenceRun = (run) => run.footnoteRefId !== undefined || run.endnoteRefId !== undefined;
var resolveRunColor = (run, context) => {
  const explicit = getRenderableTextColor(run);
  let color = explicit === undefined ? undefined : parseDisplayColor(explicit);
  const background = run.highlight ?? run.shading;
  const isTracked = run.isInsertion === true || run.isDeletion === true;
  const hasComments = run.commentIds !== undefined && run.commentIds.length > 0;
  if (background && explicit === undefined && !isTracked && !hasComments) {
    color = parseDisplayColor(getAutomaticTextColorForBackground(background));
  }
  if (isTracked) {
    color = trackedChangeColor(context.authorColors, run.changeAuthor, run.isSuggestion);
  }
  if (run.hyperlink && run.hyperlink.noDefaultStyle !== true) {
    const direct = run.color?.trim();
    const directWins = direct && !isAutomaticTextColor(direct) && run.textColorSource === "direct";
    color = (directWins ? parseDisplayColor(direct) : undefined) ?? color ?? HYPERLINK_COLOR;
  }
  return color ?? DOC_CANVAS_TEXT;
};
var runFontStyle = (run) => run.kind === "math" ? {
  ...mathRunFontStyle(run),
  italic: true,
  ...run.horizontalScale === undefined ? {} : { horizontalScale: run.horizontalScale }
} : buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE);
var resolveFieldText = (run, context) => paintedFieldText(run, context.lineFields, context);
var paintableText = (run, context) => {
  switch (run.kind) {
    case "text":
      return toPaintedText(run.text);
    case "field":
      return toPaintedText(resolveFieldText(run, context));
    case "math":
      return toPaintedText(run.plainText || "[equation]");
  }
};
var convertTabStop = (stop) => ({
  val: stop.val,
  pos: stop.pos,
  ...stop.leader === undefined ? {} : { leader: stop.leader }
});
var horizontalLine = (xPx, widthPx, yPx, stroke) => ({
  kind: "line",
  x1Px: xPx,
  y1Px: yPx,
  x2Px: xPx + widthPx,
  y2Px: yPx,
  stroke
});
var paintParagraphChrome = ({
  fragment,
  block,
  context,
  prevBorders,
  nextBorders,
  prevParagraph,
  nextParagraph
}) => {
  const primitives = [];
  const shading = block.attrs?.shading;
  if (shading) {
    const fill = parseDisplayColor(shading);
    if (fill) {
      const shadingGapTopPx = resolveParagraphShadingGapTopPx({
        block,
        ...prevParagraph === undefined ? {} : { prevParagraph }
      });
      primitives.push({
        kind: "rect",
        rect: {
          xPx: fragment.x,
          yPx: fragment.y - shadingGapTopPx,
          widthPx: fragment.width,
          heightPx: fragment.height + shadingGapTopPx
        },
        fill
      });
    } else {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `paragraph shading ${shading}`
      });
    }
  }
  if (paragraphHasTrackedChanges(block)) {
    primitives.push({
      kind: "line",
      x1Px: fragment.x - REVIEW_BAR_OFFSET_PX,
      y1Px: fragment.y,
      x2Px: fragment.x - REVIEW_BAR_OFFSET_PX,
      y2Px: fragment.y + fragment.height,
      stroke: { color: REVIEW_BAR_COLOR, thicknessPx: 2, pattern: "solid" }
    });
  }
  const allBorders = block.attrs?.borders;
  if (!allBorders) {
    return primitives;
  }
  const groupedWithPrev = prevParagraph ? paragraphsFormBorderGroup(prevParagraph.block, block) : bordersFormGroup(prevBorders, allBorders);
  const groupedWithNext = nextParagraph ? paragraphsFormBorderGroup(block, nextParagraph.block) : bordersFormGroup(allBorders, nextBorders);
  const borders = fragmentBorderEdges(fragment, allBorders);
  const topBorder = groupedWithPrev ? borders.between : borders.top;
  const bottomBorder = groupedWithNext ? undefined : borders.bottom;
  const outsets = resolveParagraphBorderHorizontalOutsets(borders, topBorder !== undefined || bottomBorder !== undefined);
  const boxEdges = resolveParagraphBoxEdges(block);
  const verticalOffsets = resolveParagraphBorderVerticalOffsets({
    block,
    borders,
    groupedWithPrev,
    groupedWithNext,
    ...prevParagraph === undefined ? {} : { prevParagraph },
    ...nextParagraph === undefined ? {} : { nextParagraph }
  });
  const boxLeft = fragment.x + boxEdges.leftPx - outsets.left;
  const boxRight = fragment.x + fragment.width - (boxEdges.rightPx - outsets.right);
  const boxTop = fragment.y + verticalOffsets.topOffsetPx;
  const boxBottom = fragment.y + fragment.height + verticalOffsets.bottomExtendPx;
  const push = (border, line) => {
    if (!border) {
      return;
    }
    const { stroke, unresolvedColor } = resolveBorderStroke(border);
    if (unresolvedColor !== undefined) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `paragraph border colour ${unresolvedColor}`
      });
    }
    if (stroke) {
      primitives.push(line(stroke));
    }
  };
  push(topBorder, (stroke) => ({
    kind: "line",
    x1Px: boxLeft,
    y1Px: boxTop + stroke.thicknessPx / 2,
    x2Px: boxRight,
    y2Px: boxTop + stroke.thicknessPx / 2,
    stroke
  }));
  push(bottomBorder, (stroke) => ({
    kind: "line",
    x1Px: boxLeft,
    y1Px: boxBottom - stroke.thicknessPx / 2,
    x2Px: boxRight,
    y2Px: boxBottom - stroke.thicknessPx / 2,
    stroke
  }));
  push(borders.left, (stroke) => ({
    kind: "line",
    x1Px: boxLeft + stroke.thicknessPx / 2,
    y1Px: boxTop,
    x2Px: boxLeft + stroke.thicknessPx / 2,
    y2Px: boxBottom,
    stroke
  }));
  push(borders.right, (stroke) => ({
    kind: "line",
    x1Px: boxRight - stroke.thicknessPx / 2,
    y1Px: boxTop,
    x2Px: boxRight - stroke.thicknessPx / 2,
    y2Px: boxBottom,
    stroke
  }));
  push(borders.bar, (stroke) => ({
    kind: "line",
    x1Px: fragment.x - BAR_BORDER_OFFSET_PX + stroke.thicknessPx / 2,
    y1Px: fragment.y,
    x2Px: fragment.x - BAR_BORDER_OFFSET_PX + stroke.thicknessPx / 2,
    y2Px: fragment.y + fragment.height,
    stroke
  }));
  return primitives;
};
var resolveJustification = ({
  line,
  alignment,
  textWidthPx,
  isLastLine,
  finalLineStretches,
  shrinkableSpaces
}) => {
  if (alignment !== "justify" || shrinkableSpaces === 0) {
    return { spaceDeltaPx: 0 };
  }
  const overfullPx = line.width - textWidthPx - hangingPunctuationOverflow(line, textWidthPx);
  const finalContractionPx = line.justificationPaint?.type === "space-contraction" ? line.justificationPaint.contractionPx : undefined;
  const compressFinalLine = isLastLine && finalContractionPx !== undefined && finalContractionPx > WIDTH_EPSILON_PX && overfullPx > WIDTH_EPSILON_PX;
  if (compressFinalLine) {
    return { spaceDeltaPx: -(finalContractionPx ?? 0) / shrinkableSpaces };
  }
  if (!isLastLine || finalLineStretches) {
    if (Math.abs(overfullPx) <= WIDTH_EPSILON_PX) {
      return { spaceDeltaPx: 0 };
    }
    return { spaceDeltaPx: -overfullPx / shrinkableSpaces };
  }
  return { spaceDeltaPx: 0 };
};
var modelRangeOf = (run, context) => run.pmStart === undefined || run.pmEnd === undefined ? undefined : { start: run.pmStart, end: run.pmEnd, story: context.story };
var textRunPiece = (run, { start, end }) => start === 0 && end === run.text.length ? run : {
  ...run,
  text: run.text.slice(start, end),
  ...run.pmStart === undefined || run.pmEnd === undefined ? {} : {
    pmStart: run.pmStart + start,
    pmEnd: end === run.text.length ? run.pmEnd : run.pmStart + end
  }
};
var unresolvedDirection = (run, paragraphIsRtl) => (run.kind === "text" || run.kind === "field" ? statedDirection(run) : undefined) ?? (paragraphIsRtl ? "rtl" : "ltr");
var reportUnresolvedOrder = (context) => {
  context.unsupported.report({
    construct: UNSUPPORTED_CONSTRUCT.bidiReordering,
    pageIndex: context.pageIndex,
    detail: "a right-to-left line is placed in logical order; the text shaper is not loaded"
  });
};
var runUnicodeBidi = (run) => run.bidiWrapper === undefined ? undefined : UNICODE_BIDI_BY_WRAPPER_CONTROL[run.bidiWrapper.control];
var smallCapsGlyphRunSegments = (glyphs, fontSizePx) => {
  const segments = smallCapsSegments(glyphs.text);
  if (!segments.some((segment) => segment.small)) {
    return;
  }
  const smallFontSizePx = fontSizePx * SMALL_CAPS_SCALE;
  const result = [];
  let advanceIndex = 0;
  for (const segment of segments) {
    const codePointCount = [...segment.text].length;
    const advancesPx = glyphs.advancesPx.slice(advanceIndex, advanceIndex + codePointCount);
    advanceIndex += codePointCount;
    result.push({
      text: segment.text,
      fontSizePx: segment.small ? smallFontSizePx : fontSizePx,
      advancesPx,
      widthPx: advancesPx.reduce((sum, advance) => sum + advance, 0)
    });
  }
  return result;
};
var emitGlyphRun = ({
  sink,
  context,
  run,
  glyphs,
  style,
  paintXPx,
  baselineYPx,
  lineTopYPx,
  lineHeightPx,
  characterFillBand,
  direction,
  pmRange,
  decorationRange,
  collapsedEdge
}) => {
  if (glyphs.text.length === 0) {
    return;
  }
  const fontSizePx = ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE);
  const color = resolveRunColor(run, context);
  let runBaselineYPx = baselineYPx - (run.positionPx ?? 0);
  if (run.superscript) {
    runBaselineYPx -= fontSizePx * SUPERSCRIPT_RISE_RATIO;
  } else if (run.subscript) {
    runBaselineYPx += fontSizePx * SUBSCRIPT_DROP_RATIO;
  }
  if (sink.visibleBand) {
    const metrics = getFontMetrics(style);
    if (isTextOutsideBand(sink.visibleBand, runBaselineYPx - metrics.fontBoxAscent, runBaselineYPx + metrics.fontBoxDescent))
      return;
  }
  const commentIds = run.commentIds ?? [];
  const background = run.highlight ?? run.shading;
  if (commentIds.length > 0 && glyphs.widthPx > 0) {
    const metrics = getFontMetrics(style);
    const rect = {
      xPx: paintXPx,
      yPx: runBaselineYPx - metrics.fontBoxAscent,
      widthPx: glyphs.widthPx,
      heightPx: metrics.fontBoxAscent + metrics.fontBoxDescent
    };
    sink.backgrounds.push({ kind: "rect", rect, fill: COMMENT_BACKGROUND });
    sink.decorations.push(horizontalLine(paintXPx, glyphs.widthPx, rect.yPx + rect.heightPx - 0.5, {
      color: COMMENT_BORDER,
      thicknessPx: COMMENT_BORDER_WIDTH_PX,
      pattern: "solid"
    }));
    for (const commentId of commentIds) {
      const rects = context.commentRects.get(commentId);
      if (rects === undefined) {
        context.commentRects.set(commentId, [rect]);
      } else {
        rects.push(rect);
      }
    }
  } else if (background && glyphs.widthPx > 0) {
    const fill = parseDisplayColor(background);
    if (fill) {
      let yPx;
      let heightPx;
      if (characterFillBand) {
        yPx = lineTopYPx + characterFillBand.topPx;
        heightPx = characterFillBand.heightPx;
      } else {
        const metrics = getFontMetrics(style);
        yPx = runBaselineYPx - metrics.fontBoxAscent;
        heightPx = metrics.fontBoxAscent + metrics.fontBoxDescent;
      }
      sink.backgrounds.push({
        kind: "rect",
        rect: {
          xPx: paintXPx,
          yPx,
          widthPx: glyphs.widthPx,
          heightPx
        },
        fill
      });
    } else {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `run background ${background}`
      });
    }
  }
  const font = context.fonts.intern({
    fontFamily: style.fontFamily ?? DEFAULT_FONT_FAMILY,
    ...style.alternateFontFamily === undefined ? {} : { alternateFontFamily: style.alternateFontFamily },
    ...style.bold === undefined ? {} : { bold: style.bold },
    ...style.italic === undefined ? {} : { italic: style.italic },
    measureStyle: style
  });
  const stroke = run.textOutline ? { color, thicknessPx: 1, pattern: "solid" } : undefined;
  const unicodeBidi = runUnicodeBidi(run);
  const commonFields = {
    font,
    color,
    baselineYPx: runBaselineYPx,
    direction,
    ...unicodeBidi === undefined ? {} : { unicodeBidi },
    ...stroke === undefined ? {} : { stroke },
    ...pmRange === undefined ? {} : { pmRange },
    ...decorationRange === undefined ? {} : { decorationRange },
    ...collapsedEdge === undefined ? {} : { collapsedEdge }
  };
  const smallCapsRuns = style.fontVariant === "small-caps" && direction === "ltr" ? smallCapsGlyphRunSegments(glyphs, fontSizePx) : undefined;
  if (smallCapsRuns === undefined) {
    sink.glyphs.push({
      kind: "glyphRun",
      fontSizePx,
      xPx: paintXPx,
      ...glyphRunText(glyphs),
      ...commonFields
    });
  } else {
    const adjustments = glyphs.adjustments === undefined ? {} : { adjustments: glyphs.adjustments };
    let segmentXPx = paintXPx;
    let segmentTextOffset = 0;
    for (const segment of smallCapsRuns) {
      sink.glyphs.push({
        kind: "glyphRun",
        fontSizePx: segment.fontSizePx,
        xPx: segmentXPx,
        text: segment.text,
        advancesPx: segment.advancesPx,
        kerning: glyphs.kerning,
        smallCaps: true,
        ...adjustments,
        ...commonFields,
        ...decorationRange === undefined ? {} : {
          decorationRange: {
            ...decorationRange,
            textOffset: decorationRange.textOffset + segmentTextOffset
          }
        }
      });
      segmentXPx += segment.widthPx;
      segmentTextOffset += segment.text.length;
    }
  }
  emitDecorations({
    sink,
    run,
    color,
    context,
    xPx: paintXPx,
    glyphs,
    baselineYPx: runBaselineYPx,
    fontSizePx
  });
  if (run.hyperlink) {
    const target = resolveLinkTarget(run.hyperlink.href, context);
    if (target) {
      context.links.push({
        rect: {
          xPx: paintXPx,
          yPx: lineTopYPx,
          widthPx: glyphs.widthPx,
          heightPx: lineHeightPx
        },
        target,
        ...run.hyperlink.tooltip === undefined ? {} : { tooltip: run.hyperlink.tooltip }
      });
    }
  }
  reportRunEffects(run, context);
};
var WORD_SEPARATOR = " ";
var underlineSpans = (glyphs, xPx, perWord) => {
  if (!perWord) {
    return [{ xPx, widthPx: glyphs.widthPx }];
  }
  const spans = [];
  let cursorPx = xPx;
  let wordStartPx;
  let index = 0;
  const pushWord = (endPx) => {
    if (wordStartPx !== undefined && endPx > wordStartPx) {
      spans.push({ xPx: wordStartPx, widthPx: endPx - wordStartPx });
    }
    wordStartPx = undefined;
  };
  for (const char of glyphs.text) {
    const advancePx = glyphs.advancesPx[index] ?? 0;
    index += 1;
    if (char === WORD_SEPARATOR) {
      pushWord(cursorPx);
    } else if (wordStartPx === undefined) {
      wordStartPx = cursorPx;
    }
    cursorPx += advancePx;
  }
  pushWord(cursorPx);
  return spans;
};
var stackedStrokeOffsetsPx = (stroke, count) => {
  if (count < 2) {
    return [0];
  }
  const separationPx = strokeCrossExtentPx(stroke) + DOUBLE_STROKE_GAP_FACTOR * stroke.thicknessPx;
  return Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * separationPx);
};
var emitDecorations = ({
  sink,
  run,
  color,
  context,
  xPx,
  glyphs,
  baselineYPx,
  fontSizePx
}) => {
  const { widthPx } = glyphs;
  if (widthPx <= 0) {
    return;
  }
  const plainThicknessPx = underlineThicknessPx(fontSizePx);
  const trackedColor = run.isInsertion || run.isDeletion ? trackedChangeColor(context.authorColors, run.changeAuthor, run.isSuggestion) : undefined;
  const wantsUnderline = Boolean(run.underline) && !isNoteReferenceRun(run);
  if (wantsUnderline || run.isInsertion) {
    const authored = typeof run.underline === "object" ? run.underline : undefined;
    const authoredColor = authored?.color === undefined ? undefined : parseDisplayColor(authored.color);
    const style = run.isSuggestion ? undefined : authored?.style;
    const pattern = run.isSuggestion ? "dotted" : underlinePattern(style);
    if (pattern !== "none") {
      const stroke = {
        color: trackedColor ?? authoredColor ?? color,
        thicknessPx: plainThicknessPx * underlineWeight(style),
        pattern
      };
      const centerYPx = underlineCenterYPx(baselineYPx, fontSizePx);
      for (const span of underlineSpans(glyphs, xPx, style === "words")) {
        for (const offsetPx of stackedStrokeOffsetsPx(stroke, underlineStrokeCount(style))) {
          sink.decorations.push(horizontalLine(span.xPx, span.widthPx, centerYPx + offsetPx, stroke));
        }
      }
    }
  }
  if (run.strike || run.isDeletion) {
    sink.decorations.push(horizontalLine(xPx, widthPx, strikethroughCenterYPx(baselineYPx, fontSizePx), {
      color: trackedColor ?? color,
      thicknessPx: plainThicknessPx,
      pattern: run.isSuggestion ? "dotted" : "solid"
    }));
  }
};
var reportRunEffects = (run, context) => {
  const { unsupported, pageIndex } = context;
  if (run.textEffect) {
    unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.textEffect,
      pageIndex,
      detail: `w:effect ${run.textEffect}`
    });
  }
  if (run.emphasisMark) {
    unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.emphasisMark,
      pageIndex,
      detail: `w:em ${run.emphasisMark}`
    });
  }
  if (run.emboss || run.imprint || run.textShadow) {
    unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.textShadowEffect,
      pageIndex,
      detail: "w:emboss / w:imprint / w:shadow paint as plain glyphs"
    });
  }
};
var resolveLinkTarget = (href, context) => {
  if (href.startsWith("#")) {
    return context.bookmarkTargets.get(href.slice(1));
  }
  const safe = sanitizeExternalUrl(href);
  return safe === undefined ? undefined : { kind: "external", href: safe };
};
var paintLine = ({
  visibleBand,
  slicedRuns,
  block,
  line,
  geometry,
  context: storyContext,
  alignment,
  isRtl,
  isFirstLine,
  isLastLine,
  finalLineStretches,
  markerInlineWidthPx,
  inlinePictureViewport
}) => {
  const context = {
    ...storyContext,
    lineFields: lineFieldText(block, line)
  };
  const sink = {
    visibleBand,
    backgrounds: [],
    glyphs: [],
    decorations: []
  };
  const tabRegions = [];
  const {
    runs: lineRuns,
    collapsedLeadingRuns,
    collapsedTrailingRuns
  } = splitCollapsibleLineEdgeSpaces(splitTextRunsByEastAsia(slicedRuns), startsAfterSoftWrap(block, line));
  const justifiedSpaces = planJustifiedLineSpaces(lineRuns, alignment === "justify");
  const { runs } = justifiedSpaces;
  const order = resolveLineOrder({
    runs,
    textOf: (run) => run.kind === "text" ? run.text : paintableText(run, context),
    paragraphIsRtl: isRtl,
    shaper: resolvedShaper()
  });
  if (order.type === LINE_ORDER.unresolved) {
    reportUnresolvedOrder(context);
  }
  const levelOf = (index) => order.type === LINE_ORDER.visual ? order.levels.levelOf(index) : 0;
  const directionPiecesOf = (index, start, end) => {
    if (order.type === LINE_ORDER.visual) {
      return order.levels.piecesOf(index, start, end).map(({ start: from, end: to, level }) => ({
        start: from,
        end: to,
        level,
        direction: directionOfLevel(level)
      }));
    }
    const direction = unresolvedDirection(runs[index], isRtl);
    return [{ start, end, level: 0, direction }];
  };
  const isCollapsedEdgeRun = (run) => collapsedLeadingRuns.has(run) || collapsedTrailingRuns.has(run);
  const collapsedEdgeOf = (run, style, leading) => isCollapsedEdgeRun(run) ? {
    side: leading.has(run) ? "leading" : "trailing",
    spaceAdvancePx: measureTextWidth(" ", style)
  } : undefined;
  const hasVisibleMarker = Boolean(block.attrs?.listMarker) && block.attrs?.listMarkerHidden !== true;
  let shrinkableSpaces = 0;
  for (const run of runs.slice(justifiedSpaces.stretchStartIndex)) {
    if (run.kind === "text") {
      if (!isCollapsedEdgeRun(run)) {
        shrinkableSpaces += countCompressibleSpaces(run.text);
      }
    } else if (run.kind === "field") {
      shrinkableSpaces += countCompressibleSpaces(resolveFieldText(run, context));
    }
  }
  const { spaceDeltaPx: lineSpaceDeltaPx } = resolveJustification({
    line,
    alignment,
    textWidthPx: geometry.textWidthPx,
    isLastLine,
    finalLineStretches,
    shrinkableSpaces
  });
  let lastTabStop;
  let layoutXPx = geometry.layoutStartXPx;
  const alignShiftPx = geometry.paintStartXPx - geometry.layoutStartXPx;
  const items = [];
  const place = (level, widthPx, paint) => {
    items.push({
      level,
      widthPx,
      logicalXPx: layoutXPx + alignShiftPx,
      paint
    });
    layoutXPx += widthPx;
  };
  const tabContext = {
    ...block.attrs?.tabs === undefined ? {} : { explicitStops: block.attrs.tabs.map(convertTabStop) },
    ...block.attrs?.defaultTabStopTwips === undefined ? {} : { defaultTabInterval: block.attrs.defaultTabStopTwips },
    leftIndent: pixelsToTwips(block.attrs?.indent?.left ?? 0)
  };
  for (let index = 0;index < runs.length; index += 1) {
    const run = runs[index];
    const spaceDeltaPx = takesJustifiedSlack(justifiedSpaces, index, lastTabStop) ? lineSpaceDeltaPx : 0;
    switch (run.kind) {
      case "text": {
        if (run.hidden) {
          context.unsupported.report({
            construct: UNSUPPORTED_CONSTRUCT.hiddenRun,
            pageIndex: context.pageIndex,
            detail: "w:vanish text is suppressed, as Word's print view suppresses it"
          });
          break;
        }
        const pieces = directionPiecesOf(index, 0, run.text.length);
        for (const [pieceIndex, piece] of pieces.entries()) {
          const pieceRun = textRunPiece(run, piece);
          const style = runFontStyle(pieceRun);
          const isLastPiece = pieceIndex === pieces.length - 1;
          const glyphs = buildGlyphs({
            text: toPaintedText(pieceRun.text),
            style,
            allCaps: run.allCaps === true,
            spaceDeltaPx,
            collapsed: isCollapsedEdgeRun(run),
            trailingAutomaticSpacingPx: isLastPiece ? automaticRunGap(run, runs[index + 1]) : 0
          });
          const pmRange = modelRangeOf(pieceRun, context);
          const collapsedEdge = collapsedEdgeOf(run, style, collapsedLeadingRuns);
          place(piece.level, glyphs.widthPx, (paintXPx) => {
            emitGlyphRun({
              sink,
              context,
              run: pieceRun,
              glyphs,
              style,
              paintXPx,
              baselineYPx: geometry.baselineYPx,
              lineTopYPx: geometry.lineTopYPx,
              lineHeightPx: line.lineHeight,
              characterFillBand: line.characterFillBand,
              direction: piece.direction,
              ...pmRange === undefined ? {} : { pmRange },
              ...collapsedEdge === undefined ? {} : { collapsedEdge }
            });
          });
        }
        break;
      }
      case "field": {
        const text = paintableText(run, context);
        const textRun = { ...run, kind: "text", text };
        let textOffset = 0;
        for (const segment of splitTextRunsByEastAsia([textRun])) {
          if (segment.kind !== "text")
            continue;
          const fieldSegment = {
            ...segment,
            ...run.pmStart === undefined || run.pmEnd === undefined ? {} : { pmStart: run.pmStart, pmEnd: run.pmEnd }
          };
          const style = runFontStyle(fieldSegment);
          for (const piece of directionPiecesOf(index, textOffset, textOffset + segment.text.length)) {
            const pieceText = text.slice(piece.start, piece.end);
            const glyphs = buildGlyphs({
              text: pieceText,
              style,
              allCaps: run.allCaps === true,
              spaceDeltaPx,
              collapsed: false
            });
            const decorationRange = run.pmStart === undefined || run.pmEnd === undefined || resolveFieldText(run, context) !== run.fallback ? undefined : {
              start: run.pmStart,
              end: run.pmEnd,
              story: context.story,
              textOffset: piece.start
            };
            const widthPx = run.resultShape === "checkbox" ? measureFieldWidth(run, pieceText) : glyphs.widthPx;
            place(piece.level, widthPx, (paintXPx) => {
              emitGlyphRun({
                sink,
                context,
                run: { ...fieldSegment, text: pieceText },
                ...decorationRange === undefined ? {} : { decorationRange },
                glyphs,
                style,
                paintXPx,
                baselineYPx: geometry.baselineYPx,
                lineTopYPx: geometry.lineTopYPx,
                lineHeightPx: line.lineHeight,
                characterFillBand: line.characterFillBand,
                direction: piece.direction
              });
            });
          }
          textOffset += segment.text.length;
        }
        break;
      }
      case "math": {
        const style = runFontStyle(run);
        const glyphs = buildGlyphs({
          text: paintableText(run, context),
          style,
          allCaps: false,
          spaceDeltaPx: 0,
          collapsed: false
        });
        place(levelOf(index), glyphs.widthPx, (paintXPx) => {
          emitGlyphRun({
            sink,
            context,
            run: { ...run, kind: "text", text: glyphs.text },
            glyphs,
            style,
            paintXPx,
            baselineYPx: geometry.baselineYPx,
            lineTopYPx: geometry.lineTopYPx,
            lineHeightPx: line.lineHeight,
            characterFillBand: line.characterFillBand,
            direction: "ltr"
          });
        });
        context.unsupported.report({
          construct: UNSUPPORTED_CONSTRUCT.mathRun,
          pageIndex: context.pageIndex,
          detail: "OMML painted as renderMathFallback's plain text, not as typeset math"
        });
        break;
      }
      case "tab": {
        const tab = resolveTab({
          context,
          runs,
          index,
          tabContext,
          layoutXPx,
          layoutRightEdgeXPx: geometry.layoutRightEdgeXPx,
          isLastLine
        });
        place(levelOf(index), tab.widthPx, (paintXPx) => {
          paintTabLeader({
            sink,
            context,
            run,
            tab,
            paintXPx,
            baselineYPx: geometry.baselineYPx
          });
          tabRegions.push({
            kind: HIT_REGION_KINDS.tab,
            rect: {
              xPx: paintXPx,
              yPx: geometry.lineTopYPx,
              widthPx: tab.widthPx,
              heightPx: line.lineHeight
            },
            model: {
              blockId: String(block.id),
              ...run.pmStart === undefined || run.pmEnd === undefined ? {} : {
                pmRange: {
                  start: run.pmStart,
                  end: run.pmEnd,
                  story: context.story
                }
              }
            }
          });
        });
        if (index === justifiedSpaces.lastTabIndex) {
          lastTabStop = tab.alignment;
        }
        break;
      }
      case "image": {
        if (isFloatingImageRun(run)) {
          break;
        }
        const boundingBox = inlineImageBoundingBox(run);
        const isSetApart = run.displayMode === "block" || run.wrapType === "topAndBottom";
        const widthPx = isSetApart ? 0 : boundingBox.width;
        place(levelOf(index), widthPx, (paintXPx) => {
          const imageRect = {
            xPx: paintXPx,
            yPx: geometry.baselineYPx - boundingBox.height - (run.baselineOffsetPx ?? 0),
            widthPx: boundingBox.width,
            heightPx: boundingBox.height
          };
          const primitives = paintImage({
            source: run,
            rect: imageRect,
            context,
            label: "inline image",
            item: unsupportedRunItem(context, block, run)
          });
          if (inlinePictureViewport === undefined || primitives.length === 0 || !isInlinePictureRun(run)) {
            sink.glyphs.push(...primitives);
          } else {
            const visible = inlinePictureVisibleBounds({
              pictureLeft: imageRect.xPx,
              pictureWidth: imageRect.widthPx,
              viewport: inlinePictureViewport
            });
            sink.glyphs.push({
              kind: "clipGroup",
              rect: {
                xPx: visible.left,
                yPx: imageRect.yPx,
                widthPx: visible.right - visible.left,
                heightPx: imageRect.heightPx
              },
              children: primitives,
              regions: []
            });
          }
        });
        break;
      }
      case "lineBreak":
      case "renderedPageBreak":
        break;
    }
  }
  const leadingEdgeXPx = isRtl ? geometry.paintStartXPx + line.width : geometry.paintStartXPx;
  const visualLeftXPx = isRtl ? leadingEdgeXPx - items.reduce((sum, { widthPx }) => sum + widthPx, 0) : leadingEdgeXPx;
  const offsetsPx = order.type === LINE_ORDER.visual ? visualOffsets(items) : undefined;
  if (isFirstLine && hasVisibleMarker) {
    const visualOffsetPx = getListMarkerVisualOffset(block);
    paintListMarker({
      sink,
      block,
      context,
      edge: isRtl && offsetsPx !== undefined ? {
        type: "right",
        xPx: leadingEdgeXPx + markerInlineWidthPx - visualOffsetPx
      } : {
        type: "left",
        xPx: geometry.paintStartXPx - markerInlineWidthPx + visualOffsetPx
      },
      baselineYPx: geometry.baselineYPx,
      isRtl
    });
  }
  for (const [index, item] of items.entries()) {
    const offsetPx = offsetsPx?.[index];
    item.paint(offsetPx === undefined ? item.logicalXPx : visualLeftXPx + offsetPx);
  }
  return {
    primitives: [...sink.backgrounds, ...sink.glyphs, ...sink.decorations],
    tabRegions
  };
};
var parseMarkerColor = (color) => color === undefined ? undefined : parseDisplayColor(color);
var paintListMarker = ({
  sink,
  block,
  context,
  edge,
  baselineYPx,
  isRtl
}) => {
  const marker = block.attrs?.listMarker;
  if (marker === undefined || marker.length === 0) {
    return;
  }
  const formatting = resolveListMarkerFont(block);
  const style = formatting;
  const baseFontFamily = formatting.fontFamily;
  const text = toPaintedText(marker.replaceAll("\t", " "));
  const segments = hasDistinctHAnsiFont(style) ? segmentByScript(text, { hasHAnsiFont: true }) : [{ text, script: SCRIPT_CLASS.western }];
  const revision = block.attrs?.listMarkerRevision;
  const color = revision ? trackedChangeColor(context.authorColors, revision.author, undefined) : parseMarkerColor(getRenderableListMarkerColor(formatting.color)) ?? DOC_CANVAS_TEXT;
  const fontSizePx = ptToPx(formatting.fontSize);
  const markerIsRtl = formatting.rtl ?? isRtl;
  const order = resolveLineOrder({
    runs: segments.map((segment) => ({ kind: "text", text: segment.text })),
    textOf: (run) => run.kind === "text" ? run.text : "",
    paragraphIsRtl: markerIsRtl,
    shaper: resolvedShaper()
  });
  if (order.type === LINE_ORDER.unresolved) {
    reportUnresolvedOrder(context);
  }
  const items = [];
  for (const [segmentIndex, segment] of segments.entries()) {
    let segmentStyle = style;
    if (segment.script === SCRIPT_CLASS.hAnsi) {
      segmentStyle = {
        ...style,
        fontFamily: formatting.hAnsiFontFamily ?? formatting.fontFamily
      };
      delete segmentStyle.alternateFontFamily;
      if (formatting.hAnsiAlternateFontFamily !== undefined) {
        segmentStyle.alternateFontFamily = formatting.hAnsiAlternateFontFamily;
      }
    }
    const font = context.fonts.intern({
      fontFamily: segmentStyle.fontFamily ?? baseFontFamily,
      ...segmentStyle.alternateFontFamily === undefined ? {} : { alternateFontFamily: segmentStyle.alternateFontFamily },
      ...formatting.bold === undefined ? {} : { bold: formatting.bold },
      ...formatting.italic === undefined ? {} : { italic: formatting.italic },
      measureStyle: segmentStyle
    });
    const whole = {
      start: 0,
      end: segment.text.length,
      level: markerIsRtl ? 1 : 0
    };
    for (const piece of order.type === LINE_ORDER.visual ? order.levels.piecesOf(segmentIndex, 0, segment.text.length) : [whole]) {
      const glyphs = buildGlyphs({
        text: segment.text.slice(piece.start, piece.end),
        style: segmentStyle,
        allCaps: false,
        spaceDeltaPx: 0,
        collapsed: false
      });
      items.push({
        level: piece.level,
        widthPx: glyphs.widthPx,
        glyphRun: {
          kind: "glyphRun",
          font,
          fontSizePx,
          color,
          baselineYPx,
          ...glyphRunText(glyphs),
          direction: directionOfLevel(piece.level)
        }
      });
    }
  }
  const markerWidthPx = items.reduce((sum, { widthPx }) => sum + widthPx, 0);
  const paintXPx = edge.type === "left" ? edge.xPx : edge.xPx - markerWidthPx;
  const offsetsPx = visualOffsets(order.type === LINE_ORDER.visual ? items : items.map(({ widthPx }) => ({ level: 0, widthPx })));
  for (const [index, { glyphRun }] of items.entries()) {
    sink.glyphs.push({ ...glyphRun, xPx: paintXPx + (offsetsPx[index] ?? 0) });
  }
  if (revision) {
    const stroke = {
      color,
      thicknessPx: underlineThicknessPx(fontSizePx),
      pattern: "solid"
    };
    sink.decorations.push(revision.kind === "ins" ? horizontalLine(paintXPx, markerWidthPx, underlineCenterYPx(baselineYPx, fontSizePx), stroke) : horizontalLine(paintXPx, markerWidthPx, strikethroughCenterYPx(baselineYPx, fontSizePx), stroke));
  }
};
var resolveTab = ({
  context,
  runs,
  index,
  tabContext,
  layoutXPx,
  layoutRightEdgeXPx,
  isLastLine
}) => {
  let followingWidthPx = 0;
  let followingText = "";
  for (let next = index + 1;next < runs.length; next += 1) {
    const following = runs[next];
    if (following.kind === "tab" || following.kind === "lineBreak") {
      break;
    }
    if (following.kind === "text" || following.kind === "field" || following.kind === "math") {
      const text = paintableText(following, context);
      followingWidthPx += automaticRunGap(runs[next - 1], following);
      followingText += text;
      followingWidthPx += measureTextWidth(following.kind === "text" && following.allCaps ? text.toLocaleUpperCase() : text, runFontStyle(following));
    } else if (following.kind === "image" && !isFloatingImageRun(following)) {
      followingWidthPx += inlineImageBoundingBox(following).width;
    }
  }
  const decimalIndex = followingText.indexOf(".");
  const result = calculateTabWidth(layoutXPx, tabContext, {
    followingWidth: followingWidthPx,
    ...decimalIndex === -1 ? {} : {
      decimalPrefixWidth: measureDecimalPrefixWidth(runs, index, decimalIndex, context)
    }
  });
  let widthPx = result.width;
  if (!isLastLine && index > 0 && index === runs.length - 1 && defaultTabStopPastLineEnd(result, layoutXPx + widthPx, layoutRightEdgeXPx)) {
    widthPx = 0;
  } else if (result.alignment === "end" && layoutXPx + widthPx + followingWidthPx > layoutRightEdgeXPx + WIDTH_EPSILON_PX) {
    widthPx = Math.max(1, layoutRightEdgeXPx - layoutXPx - followingWidthPx);
  }
  return { widthPx, alignment: result.alignment, leader: result.leader };
};
var paintTabLeader = ({
  sink,
  context,
  run,
  tab: { widthPx, leader },
  paintXPx,
  baselineYPx
}) => {
  const leaderChar = leader === undefined ? null : getLeaderChar(leader);
  if (leaderChar !== null && widthPx > 0) {
    const style = runFontStyle(run);
    const unitWidthPx = measureTextWidth(leaderChar, style);
    if (unitWidthPx > 0) {
      const count = Math.floor(widthPx / unitWidthPx);
      if (count > 0) {
        const glyphs = buildGlyphs({
          text: leaderChar.repeat(count),
          style,
          allCaps: false,
          spaceDeltaPx: 0,
          collapsed: false
        });
        const font = context.fonts.intern({
          fontFamily: style.fontFamily ?? DEFAULT_FONT_FAMILY,
          ...style.bold === undefined ? {} : { bold: style.bold },
          ...style.italic === undefined ? {} : { italic: style.italic },
          measureStyle: style
        });
        const clip = {
          xPx: paintXPx,
          yPx: baselineYPx - ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE),
          widthPx,
          heightPx: ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE) * 2
        };
        sink.glyphs.push({
          kind: "clipGroup",
          rect: clip,
          regions: [],
          children: [
            {
              kind: "glyphRun",
              font,
              fontSizePx: ptToPx(style.fontSize ?? DEFAULT_FONT_SIZE),
              color: run.color === undefined ? DOC_CANVAS_TEXT : parseDisplayColor(run.color) ?? DOC_CANVAS_TEXT,
              xPx: paintXPx,
              baselineYPx,
              ...glyphRunText(glyphs),
              direction: "ltr"
            }
          ]
        });
      }
    }
  }
};
var measureDecimalPrefixWidth = (runs, tabIndex, decimalIndex, context) => {
  let width = 0;
  let consumed = 0;
  for (let index = tabIndex + 1;index < runs.length && consumed < decimalIndex; index += 1) {
    const run = runs[index];
    if (run.kind === "tab" || run.kind === "lineBreak") {
      break;
    }
    if (run.kind !== "text" && run.kind !== "field" && run.kind !== "math") {
      continue;
    }
    const text = paintableText(run, context);
    const take = Math.min(text.length, decimalIndex - consumed);
    if (take > 0) {
      width += automaticRunGap(runs[index - 1], run);
      width += measureTextWidth(text.slice(0, take), runFontStyle(run));
    }
    consumed += text.length;
  }
  return width;
};
var paintParagraphFragment = (options) => {
  const { fragment, block, measure, context, composer } = options;
  const visibleBand = options.visibleBand ?? context.footnoteTextBand;
  const paragraphFrame = getParagraphFrame(block);
  const inlinePictureViewport = paragraphFrame === undefined ? options.inlinePictureViewport ?? context.inlinePictureViewport : { left: fragment.x, right: fragment.x + fragment.width };
  composer.push(paintParagraphChrome(options));
  const { alignment, isRtl } = resolvePhysicalParagraphInlineLayout(block);
  const markerInlineWidthPx = getListMarkerInlineWidth(block);
  const finalLineStretches = justifiedFinalLineStretches(block);
  const totalLines = measure.lines.length;
  let cursorYPx = fragment.y;
  for (let offset = 0;offset < fragment.toLine - fragment.fromLine; offset += 1) {
    const lineIndex = fragment.fromLine + offset;
    const line = measure.lines[lineIndex];
    if (!line) {
      continue;
    }
    cursorYPx += line.floatSkipBefore ?? 0;
    const isFirstLine = lineIndex === 0 && fragment.continuesFromPrev !== true;
    const lineRuns = sliceRunsForLine(block, line);
    const geometry = resolveParagraphLineGeometryForBlock({
      fragment,
      block,
      line,
      lineTopYPx: cursorYPx,
      isFirstLine
    });
    cursorYPx += line.lineHeight;
    if (visibleBand && isTextOutsideBand(visibleBand, geometry.baselineYPx - line.ascent, geometry.baselineYPx + line.descent) && !block.attrs?.listMarker && line.characterFillBand === undefined && lineRuns.every((run) => run.kind === "lineBreak" || run.kind === "text" && !run.positionPx && !run.superscript && !run.subscript))
      continue;
    composer.region({
      kind: lineRegionKind(lineRuns),
      rect: {
        xPx: fragment.x,
        yPx: geometry.lineTopYPx,
        widthPx: fragment.width,
        heightPx: line.lineHeight
      },
      model: lineModel({ block, line, runs: lineRuns, context })
    }, () => {
      const painted = paintLine({
        visibleBand,
        slicedRuns: lineRuns,
        block,
        line,
        geometry,
        context,
        alignment,
        isRtl,
        isFirstLine,
        isLastLine: lineIndex === totalLines - 1,
        finalLineStretches,
        markerInlineWidthPx,
        ...inlinePictureViewport === undefined ? {} : { inlinePictureViewport }
      });
      composer.push(painted.primitives);
      for (const tab of painted.tabRegions) {
        composer.region(tab, () => {
          return;
        });
      }
    });
  }
};
var lineRegionKind = (runs) => runs.some((run) => run.kind === "text" && run.text.length > 0 || run.kind === "field" || run.kind === "math" || run.kind === "image" || run.kind === "tab") ? HIT_REGION_KINDS.line : HIT_REGION_KINDS.emptyRun;
var lineModel = ({
  block,
  line,
  runs,
  context
}) => {
  const positions = runs.flatMap((run) => run.kind === "text" && run.pmStart !== undefined && run.pmEnd !== undefined ? [{ start: run.pmStart, end: run.pmEnd }] : []);
  const commentIds = [
    ...new Set(runs.flatMap((run) => run.kind === "text" ? run.commentIds ?? [] : []))
  ];
  const trailingRun = block.runs.at(-1);
  const trailingBreakEnd = runs.length === 0 && line.fromRun > block.runs.length - 1 && trailingRun?.kind === "lineBreak" ? trailingRun.pmEnd : undefined;
  const emptyStart = trailingBreakEnd ?? (block.pmStart === undefined ? undefined : block.pmStart + 1);
  const start = positions.at(0)?.start ?? emptyStart;
  const end = positions.at(-1)?.end ?? (trailingBreakEnd === undefined ? block.pmEnd ?? emptyStart : trailingBreakEnd);
  return {
    blockId: String(block.id),
    ...start === undefined || end === undefined ? {} : { pmRange: { start, end, story: context.story } },
    ...commentIds.length === 0 ? {} : { commentIds }
  };
};
export {
  paintParagraphFragment
};
