// src/layout-painter/renderParagraph.ts
import { panic } from "better-result";
import { ommlToMathml } from "../docx/mathToMathml.js";
import { parseXmlDocument } from "../docx/xmlParser.js";
import { lineFieldText, paintedFieldText } from "../fields/paintedFieldText.js";
import {
  automaticRunGap,
  automaticTextSpacingGaps
} from "../layout-engine/measure/automaticTextSpacing.js";
import {
  applyComplexScriptFormatting,
  hasComplexScriptFormatting,
  resolveComplexScriptFormatting
} from "../layout-engine/measure/complexScriptFormatting.js";
import { getHyperlinkInstanceIndex } from "../layout-engine/measure/hyperlinkInstance.js";
import { measuredLineBaseline } from "../layout-engine/measure/index.js";
import {
  getListMarkerInlineWidth,
  getListMarkerVisualOffset,
  resolveListMarkerFont
} from "../layout-engine/measure/listMarkerWidth.js";
import {
  mathRunFontStyle,
  measureMathRun
} from "../layout-engine/measure/mathRunMetrics.js";
import {
  buildRunFontStyle,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  docxScriptFontSize,
  getResolvedData
} from "../layout-engine/measure/measureHelpers.js";
import {
  checkboxSide,
  measureFieldWidth,
  runToFontStyle
} from "../layout-engine/measure/paragraphMeasureShared.js";
import { defaultTabStopPastLineEnd } from "../layout-engine/measure/paragraphTabs.js";
import {
  SMALL_CAPS_SCALE,
  smallCapsSegments
} from "../layout-engine/measure/smallCapsCasing.js";
import { calculateTabWidth } from "../layout-engine/measure/tabCalculator.js";
import {
  countCompressibleSpaces,
  FONT_KERNING_MODE,
  getFontKerningMode,
  getRunFontKerningMode,
  toPaintedText
} from "../layout-engine/measure/textMeasurementPolicy.js";
import { writeCommentAnchorIds } from "../render-dom/commentAnchorAttributes.js";
import { LAYOUT_IMAGE_CLASSES } from "../render-dom/imageClassNames.js";
import { AUTHOR_COLORS, getAuthorColorIdx } from "../utils/authorColors.js";
import { resolveFontFamily } from "../utils/fontResolver.js";
import { DOCX_BOLD_FONT_WEIGHT } from "../utils/fontWeights.js";
import { underlineDecorationCss } from "../utils/formatToStyle.js";
import { getHorizontalScaleFactor } from "../utils/horizontalScale.js";
import { itemBefore } from "../utils/listItems.js";
import { writePaintedRange } from "../utils/paintedPositions.js";
import { getParagraphFrame } from "../utils/paragraphFrame.js";
import {
  bordersFormGroup,
  fragmentBorderEdges,
  paragraphsFormBorderGroup,
  resolveParagraphBorderVerticalOffsets,
  resolveParagraphBoxEdges,
  resolveParagraphShadingGapTopPx
} from "../utils/paragraphGrouping.js";
import {
  hangingPunctuationOverflow,
  inlinePictureClipInsets,
  justifiedFinalLineStretches,
  resolveParagraphLineGeometryForBlock,
  resolvePhysicalParagraphInlineLayout
} from "../utils/paragraphInlineLayout.js";
import {
  inlineImageBoundingBox,
  parseRotationDegrees,
  rotatedBoundingBox
} from "../utils/rotationBoundingBox.js";
import { applySanitizedImageSrc } from "../utils/sanitizeImageSrc.js";
import {
  eastAsiaHintApplies,
  hasComplexScript,
  hasDistinctHAnsiFont,
  hasEastAsiaSlotText,
  hasHAnsiSlotText,
  SCRIPT_CLASS,
  segmentByScript
} from "../utils/scriptSegments.js";
import { applyTextAdvanceGaps } from "../utils/textAdvanceGapsDom.js";
import { trailingSpaceStart } from "../utils/trailingText.js";
import { anchorTargetAttrs, sanitizeExternalUrl } from "../utils/urlSecurity.js";
import {
  borderStrokeToCss,
  resolveParagraphBorderHorizontalOutsets
} from "./borderStroke.js";
import { scheduleCharacterFillBand } from "./characterFillBand.js";
import { planCursiveJoiners, withCursiveJoiners } from "./cursiveJoiners.js";
import {
  getAutomaticTextColorForBackground,
  setAuthoredBackgroundColor,
  setAuthoredTextColor
} from "./documentColors.js";
import { paintedImageSource } from "./previewSvg.js";
import {
  applyImageBorder,
  applyImageColorAttrs,
  applyImageVisualAttrs,
  hasImageCrop,
  hasImageVisualAttrs,
  wrapImageWithCrop
} from "./renderImage.js";
import { isFloatingImageRun } from "./renderUtils.js";
import { applySdtDataAttrs } from "./sdtBoundary.js";
var PARAGRAPH_CLASS_NAMES = {
  fragment: "layout-paragraph",
  line: "layout-line",
  run: "layout-run",
  text: "layout-run-text",
  tab: "layout-run-tab",
  image: LAYOUT_IMAGE_CLASSES.runImage,
  lineBreak: "layout-run-linebreak"
};
var applyImageRunSource = (img, src) => {
  if (!applySanitizedImageSrc(img, src)) {
    img.style.visibility = "hidden";
  }
};
var LEFT_TO_RIGHT_DIRECTION = "ltr";
var RIGHT_TO_LEFT_DIRECTION = "rtl";
var DISPLAYED_URL_PATTERN = /^(?:https?:\/\/|www\.)\S+$/iu;
function isTextRun(run) {
  return run.kind === "text";
}
function hyperlinksMatch(left, right) {
  const leftInstanceIndex = getHyperlinkInstanceIndex(left);
  const rightInstanceIndex = getHyperlinkInstanceIndex(right);
  if (leftInstanceIndex !== undefined || rightInstanceIndex !== undefined) {
    return leftInstanceIndex === rightInstanceIndex;
  }
  return left.href === right.href && left.tooltip === right.tooltip && left.noDefaultStyle === right.noDefaultStyle;
}
function collectLeftToRightDisplayedUrlHyperlinks(runs) {
  const result = new Set;
  let index = 0;
  while (index < runs.length) {
    const first = runs[index];
    if (!first || !isTextRun(first) || !first.hyperlink) {
      index += 1;
      continue;
    }
    const hyperlinks = [];
    let displayedText = "";
    let groupEnd = index;
    while (groupEnd < runs.length) {
      const run = runs[groupEnd];
      if (!run || !isTextRun(run) || !run.hyperlink || !hyperlinksMatch(first.hyperlink, run.hyperlink)) {
        break;
      }
      displayedText += toPaintedText(run.text);
      hyperlinks.push(run.hyperlink);
      groupEnd += 1;
    }
    if (DISPLAYED_URL_PATTERN.test(displayedText.trim())) {
      for (const hyperlink of hyperlinks) {
        result.add(hyperlink);
      }
    }
    index = groupEnd;
  }
  return result;
}
function isTabRun(run) {
  return run.kind === "tab";
}
function isImageRun(run) {
  return run.kind === "image";
}
function isLineBreakRun(run) {
  return run.kind === "lineBreak";
}
function isFieldRun(run) {
  return run.kind === "field";
}
function isMathRun(run) {
  return run.kind === "math";
}
var AUTOMATIC_TEXT_COLOR_VALUES = new Set(["auto", "windowtext"]);
var DEFAULT_BLACK_TEXT_COLOR_VALUES = new Set(["000000", "000"]);
var SUGGESTION_COLOR_CSS = "var(--suggestion-color, #6d3bd6)";
var SUGGESTION_TINT_CSS = "var(--suggestion-bg, color-mix(in oklch, #6d3bd6 12%, transparent))";
var SUGGESTION_TINT_LAYER_CSS = `linear-gradient(${SUGGESTION_TINT_CSS}, ${SUGGESTION_TINT_CSS})`;
function normalizeTextColorValue(color) {
  return color.trim().toLowerCase().replace(/^#/u, "");
}
function isAutomaticTextColor(color) {
  return AUTOMATIC_TEXT_COLOR_VALUES.has(normalizeTextColorValue(color));
}
function isDefaultBlackTextColor(color) {
  return DEFAULT_BLACK_TEXT_COLOR_VALUES.has(normalizeTextColorValue(color));
}
function shouldRenderTextColor(color, highlight, textColorSource) {
  if (isAutomaticTextColor(color)) {
    return false;
  }
  if (highlight) {
    return textColorSource !== "paragraphDefault" || !isDefaultBlackTextColor(color);
  }
  return !isDefaultBlackTextColor(color);
}
function getRenderableTextColor(run) {
  const textColor = run.color;
  if (!textColor) {
    return;
  }
  if (!shouldRenderTextColor(textColor, run.highlight, run.textColorSource)) {
    return;
  }
  return textColor.trim();
}
function getRenderableListMarkerColor(color) {
  if (!color || isAutomaticTextColor(color) || isDefaultBlackTextColor(color)) {
    return;
  }
  return color.trim();
}
function getHyperlinkTextColor(run, inheritedColor) {
  const textColor = run.color?.trim();
  if (textColor && !isAutomaticTextColor(textColor) && run.textColorSource === "direct") {
    return textColor;
  }
  return getRenderableTextColor(run) || inheritedColor || "#0563c1";
}
function fontSizePtToPx(fontSizePt) {
  return fontSizePt * 96 / 72;
}
function getRaisedRunFontSize(run) {
  return `${fontSizePtToPx(docxScriptFontSize(run.fontSize || DEFAULT_FONT_SIZE))}px`;
}
function applyHorizontalScaleTransform(element, horizontalScale) {
  const horizontalScaleFactor = getHorizontalScaleFactor(horizontalScale);
  if (horizontalScaleFactor === 1) {
    return;
  }
  element.style.display = "inline-block";
  element.style.transform = `scaleX(${horizontalScaleFactor})`;
  element.style.transformOrigin = "left center";
}
var UNICODE_BIDI_BY_WRAPPER_CONTROL = {
  override: "bidi-override",
  embedding: "embed"
};
function applyRunStyles(element, run) {
  if (run.fontFamily) {
    element.style.fontFamily = resolveFontFamily(run.fontFamily, {
      alternateFontName: run.alternateFontFamily,
      embeddedFontFamilyMap: run.embeddedFontFamilyMap,
      documentFontFacts: run.documentFontFacts
    }).cssFallback;
  }
  if (run.fontSize) {
    element.style.fontSize = `${fontSizePtToPx(run.fontSize)}px`;
  }
  if (run.bold) {
    element.style.fontWeight = DOCX_BOLD_FONT_WEIGHT;
  }
  if (run.italic) {
    element.style.fontStyle = "italic";
  }
  let hasExplicitTextColor = false;
  const textColor = getRenderableTextColor(run);
  if (textColor) {
    setAuthoredTextColor(element.style, textColor);
    hasExplicitTextColor = true;
  }
  if (run.letterSpacing) {
    element.style.letterSpacing = `${run.letterSpacing}px`;
  }
  if (run.allCaps) {
    element.style.textTransform = "uppercase";
  }
  if (run.positionPx) {
    element.style.verticalAlign = `${run.positionPx}px`;
  }
  applyHorizontalScaleTransform(element, run.horizontalScale);
  element.style.fontKerning = getRunFontKerningMode(run, DEFAULT_FONT_SIZE);
  if (run.emboss) {
    element.style.textShadow = "1px 1px 1px rgba(255,255,255,0.5), -1px -1px 1px rgba(0,0,0,0.3)";
  }
  if (run.imprint) {
    element.style.textShadow = "-1px -1px 1px rgba(255,255,255,0.5), 1px 1px 1px rgba(0,0,0,0.3)";
  }
  if (run.textShadow && !run.emboss && !run.imprint) {
    element.style.textShadow = "1px 1px 2px rgba(0,0,0,0.3)";
  }
  if (run.textOutline) {
    element.style.webkitTextStroke = "1px currentColor";
    element.style.webkitTextFillColor = "transparent";
  }
  if (run.rtl === true) {
    element.dir = RIGHT_TO_LEFT_DIRECTION;
  } else if (run.rtl === false) {
    element.dir = LEFT_TO_RIGHT_DIRECTION;
  }
  if (run.bidiWrapper) {
    element.style.unicodeBidi = UNICODE_BIDI_BY_WRAPPER_CONTROL[run.bidiWrapper.control];
    if (run.bidiWrapper.direction !== undefined && run.rtl === undefined) {
      element.dir = run.bidiWrapper.direction === "rtl" ? RIGHT_TO_LEFT_DIRECTION : LEFT_TO_RIGHT_DIRECTION;
    }
  }
  if (run.textEffect) {
    element.classList.add("docx-text-effect", `docx-text-effect-${run.textEffect}`);
    element.dataset["effect"] = run.textEffect;
  }
  if (run.emphasisMark) {
    let variant = "filled dot";
    if (run.emphasisMark === "comma") {
      variant = "filled sesame";
    } else if (run.emphasisMark === "circle") {
      variant = "filled circle";
    }
    const position = run.emphasisMark === "underDot" ? "under right" : "over right";
    element.style.textEmphasis = variant;
    element.style.textEmphasisPosition = position;
    element.style.webkitTextEmphasis = variant;
    element.style.webkitTextEmphasisPosition = position;
  }
  if (run.hidden) {
    element.classList.add("docx-hidden");
    element.style.opacity = "0.4";
  }
  const runBackground = run.highlight ?? run.shading;
  if (runBackground) {
    setAuthoredBackgroundColor(element.style, runBackground);
    const hasTrackedChangeColor = run.isInsertion || run.isDeletion;
    const hasCommentHighlight = run.commentIds !== undefined && run.commentIds.length > 0;
    const automaticTextColor = hasExplicitTextColor || hasTrackedChangeColor || hasCommentHighlight ? undefined : getAutomaticTextColorForBackground(runBackground);
    if (automaticTextColor) {
      setAuthoredTextColor(element.style, automaticTextColor);
    }
  }
  const decorations = [];
  let explicitDecorationStyle = false;
  if (run.underline) {
    const authored = typeof run.underline === "object" ? run.underline.style : undefined;
    const underline = authored === undefined ? undefined : underlineDecorationCss(authored);
    const paintsLine = underline === undefined || underline.decorationStyle !== undefined;
    if (paintsLine && !isNoteReferenceRun(run)) {
      decorations.push("underline");
      element.style.setProperty("text-decoration-skip-ink", "none");
      element.style.setProperty("text-decoration-skip-spaces", "none");
    }
    if (underline?.decorationStyle !== undefined) {
      element.style.textDecorationStyle = underline.decorationStyle;
      explicitDecorationStyle = true;
    }
    if (underline?.decorationThickness !== undefined) {
      element.style.textDecorationThickness = underline.decorationThickness;
    }
    if (typeof run.underline === "object" && run.underline.color) {
      element.style.textDecorationColor = run.underline.color;
    }
  }
  if (run.strike) {
    decorations.push("line-through");
  }
  if (run.hidden) {
    if (!decorations.includes("underline")) {
      decorations.push("underline");
    }
    if (!explicitDecorationStyle) {
      element.style.textDecorationStyle = "dotted";
    }
  }
  if (run.commentIds && run.commentIds.length > 0) {
    element.style.backgroundColor = "rgba(255, 212, 0, 0.08)";
    element.style.borderBottom = "1px solid rgba(180, 130, 0, 0.24)";
    writeCommentAnchorIds(element, run.commentIds);
  }
  if (run.isInsertion) {
    const authorIdx = getAuthorColorIdx(run.changeAuthor ?? "");
    const authorColor = AUTHOR_COLORS[authorIdx];
    const strokeColor = run.isSuggestion ? SUGGESTION_COLOR_CSS : authorColor;
    element.style.color = strokeColor;
    if (!decorations.includes("underline")) {
      decorations.push("underline");
    }
    element.style.textDecorationColor = strokeColor;
    element.classList.add("docx-insertion");
    element.dataset["tcAuthorIdx"] = String(authorIdx);
    if (run.isSuggestion) {
      element.classList.add("docx-insertion--suggested");
      element.style.textDecorationStyle = "dotted";
      element.style.backgroundImage = SUGGESTION_TINT_LAYER_CSS;
      element.dataset["provenance"] = "suggested";
      if (run.suggestionId) {
        element.dataset["suggestionId"] = run.suggestionId;
      }
    }
    const insertionParts = [
      run.changeAuthor,
      run.changeDate ? new Date(run.changeDate).toLocaleDateString() : ""
    ].filter(Boolean);
    if (insertionParts.length > 0) {
      element.title = `${run.isSuggestion ? "Suggested" : "Inserted"}: ${insertionParts.join(", ")}`;
    }
    if (run.changeAuthor) {
      element.dataset["changeAuthor"] = run.changeAuthor;
    }
    if (run.changeDate) {
      element.dataset["changeDate"] = run.changeDate;
    }
    if (run.changeRevisionId !== undefined) {
      element.dataset["revisionId"] = String(run.changeRevisionId);
    }
  }
  if (run.isDeletion) {
    const authorIdx = getAuthorColorIdx(run.changeAuthor ?? "");
    const authorColor = AUTHOR_COLORS[authorIdx];
    const strokeColor = run.isSuggestion ? SUGGESTION_COLOR_CSS : authorColor;
    element.style.color = strokeColor;
    if (!decorations.includes("line-through")) {
      decorations.push("line-through");
    }
    element.style.textDecorationColor = strokeColor;
    element.classList.add("docx-deletion");
    element.dataset["tcAuthorIdx"] = String(authorIdx);
    if (run.isSuggestion) {
      element.classList.add("docx-deletion--suggested");
      element.style.textDecorationStyle = "dotted";
      element.style.backgroundImage = SUGGESTION_TINT_LAYER_CSS;
      element.dataset["provenance"] = "suggested";
      if (run.suggestionId) {
        element.dataset["suggestionId"] = run.suggestionId;
      }
    }
    const deletionParts = [
      run.changeAuthor,
      run.changeDate ? new Date(run.changeDate).toLocaleDateString() : ""
    ].filter(Boolean);
    if (deletionParts.length > 0) {
      element.title = `${run.isSuggestion ? "Suggested deletion" : "Deleted"}: ${deletionParts.join(", ")}`;
    }
    if (run.changeAuthor) {
      element.dataset["changeAuthor"] = run.changeAuthor;
    }
    if (run.changeDate) {
      element.dataset["changeDate"] = run.changeDate;
    }
    if (run.changeRevisionId !== undefined) {
      element.dataset["revisionId"] = String(run.changeRevisionId);
    }
  }
  if (decorations.length > 0) {
    element.style.textDecorationLine = decorations.join(" ");
  }
  if (run.superscript) {
    element.style.position = "relative";
    element.style.top = "-0.4em";
    element.style.fontSize = getRaisedRunFontSize(run);
  }
  if (run.subscript) {
    element.style.position = "relative";
    element.style.top = "0.2em";
    element.style.fontSize = getRaisedRunFontSize(run);
  }
}
function reserveScaledAdvance({
  element,
  unscaledWidth,
  horizontalScale,
  visualSpaceContractionPx
}) {
  const horizontalScaleFactor = getHorizontalScaleFactor(horizontalScale);
  const visualAdvance = Math.max(0, unscaledWidth * horizontalScaleFactor - (visualSpaceContractionPx ?? 0));
  if (horizontalScaleFactor !== 1) {
    element.style.width = `${visualAdvance}px`;
  }
  return visualAdvance;
}
function applyPmPositions(element, pmStart, pmEnd) {
  writePaintedRange(element, pmStart, pmEnd);
}
var NON_COMPRESSIBLE_WHITESPACE_PATTERN = /([^\S ]+)/gu;
var HAS_NON_COMPRESSIBLE_WHITESPACE_PATTERN = /[^\S ]/u;
function fillPaintedText({
  host,
  text,
  doc,
  contractedWordSpacing
}) {
  if (!contractedWordSpacing) {
    host.textContent = text;
    return;
  }
  if (!HAS_NON_COMPRESSIBLE_WHITESPACE_PATTERN.test(text)) {
    host.textContent = text;
    host.style.wordSpacing = countCompressibleSpaces(text) > 0 ? contractedWordSpacing : "0";
    return;
  }
  host.style.wordSpacing = "0";
  for (const segment of text.split(NON_COMPRESSIBLE_WHITESPACE_PATTERN)) {
    if (segment.length === 0) {
      continue;
    }
    const segmentEl = doc.createElement("span");
    segmentEl.textContent = segment;
    segmentEl.style.wordSpacing = countCompressibleSpaces(segment) > 0 ? contractedWordSpacing : "0";
    host.append(segmentEl);
  }
}
function appendPaintedText({
  host,
  text,
  doc,
  contractedWordSpacing,
  smallCapsFontSizePx
}) {
  const wordSpacing = contractedWordSpacing === undefined ? {} : { contractedWordSpacing };
  if (smallCapsFontSizePx === undefined) {
    fillPaintedText({ host, text, doc, ...wordSpacing });
    return;
  }
  const segments = smallCapsSegments(text);
  if (!segments.some((segment) => segment.small)) {
    fillPaintedText({ host, text, doc, ...wordSpacing });
    return;
  }
  for (const segment of segments) {
    const segmentEl = doc.createElement("span");
    if (segment.small) {
      segmentEl.style.fontSize = `${smallCapsFontSizePx}px`;
    }
    fillPaintedText({
      host: segmentEl,
      text: segment.text,
      doc,
      ...wordSpacing
    });
    host.append(segmentEl);
  }
}
function renderTextRun(run, doc, options) {
  const span = doc.createElement("span");
  span.className = `${PARAGRAPH_CLASS_NAMES.run} ${PARAGRAPH_CLASS_NAMES.text}`;
  if (run.footnoteRefId !== undefined) {
    span.dataset["noteKind"] = "footnote";
    span.dataset["noteId"] = String(run.footnoteRefId);
  } else if (run.endnoteRefId !== undefined) {
    span.dataset["noteKind"] = "endnote";
    span.dataset["noteId"] = String(run.endnoteRefId);
  }
  if (run.templatePreview) {
    span.classList.add("folio-template-preview-run");
    if (run.templatePreview === "highlighted") {
      span.classList.add("folio-template-preview-run--highlighted");
    }
  }
  applyRunStyles(span, run);
  applyPmPositions(span, run.pmStart, run.pmEnd);
  const paintedText = toPaintedText(run.text);
  const smallCapsFontSizePx = run.smallCaps && !run.allCaps ? fontSizePtToPx(run.fontSize || DEFAULT_FONT_SIZE) * SMALL_CAPS_SCALE : undefined;
  const visualSpaceContractionPx = options?.visualSpaceContractionPx;
  const effectiveHorizontalScaleFactor = getHorizontalScaleFactor(run.horizontalScale) * (options?.ancestorHorizontalScaleFactor ?? 1);
  const contractedWordSpacing = visualSpaceContractionPx === undefined || effectiveHorizontalScaleFactor === 0 ? undefined : `${-visualSpaceContractionPx / effectiveHorizontalScaleFactor}px`;
  const isBookmarkTarget = run.hyperlink?.href.startsWith("#") === true;
  const hyperlinkHref = resolveHyperlinkHref(run.hyperlink?.href, isBookmarkTarget);
  if (run.hyperlink && hyperlinkHref !== undefined) {
    const anchor = doc.createElement("a");
    anchor.href = hyperlinkHref;
    if (options?.hyperlinkDirection || DISPLAYED_URL_PATTERN.test(paintedText.trim())) {
      anchor.dir = LEFT_TO_RIGHT_DIRECTION;
    }
    if (!isBookmarkTarget) {
      const { target, rel } = anchorTargetAttrs(undefined);
      anchor.target = target;
      anchor.rel = rel;
    }
    if (run.hyperlink.tooltip) {
      anchor.title = run.hyperlink.tooltip;
    }
    appendPaintedText({
      host: anchor,
      text: paintedText,
      doc,
      ...contractedWordSpacing !== undefined ? { contractedWordSpacing } : {},
      ...smallCapsFontSizePx !== undefined ? { smallCapsFontSizePx } : {}
    });
    if (!run.hyperlink.noDefaultStyle) {
      const hyperlinkColor = getHyperlinkTextColor(run, span.style.color);
      setAuthoredTextColor(anchor.style, hyperlinkColor);
      anchor.style.textDecoration = "underline";
      setAuthoredTextColor(span.style, hyperlinkColor);
    }
    span.append(anchor);
  } else {
    appendPaintedText({
      host: span,
      text: paintedText,
      doc,
      ...contractedWordSpacing !== undefined ? { contractedWordSpacing } : {},
      ...smallCapsFontSizePx !== undefined ? { smallCapsFontSizePx } : {}
    });
  }
  const gaps = automaticTextSpacingGaps(paintedText, buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE));
  if ((options?.trailingAutomaticSpacingPx ?? 0) > 0)
    gaps.push({
      offset: paintedText.length,
      advancePx: options?.trailingAutomaticSpacingPx ?? 0
    });
  applyTextAdvanceGaps(span, gaps);
  applyWhitespaceUnderline(span, run);
  return span;
}
function resolveHyperlinkHref(href, isBookmarkTarget) {
  if (href === undefined) {
    return;
  }
  return isBookmarkTarget ? href : sanitizeExternalUrl(href);
}
function isNoteReferenceRun(run) {
  return run.footnoteRefId !== undefined || run.endnoteRefId !== undefined;
}
function removeUnderlineTextDecoration(element) {
  const textDecorationLines = (element.style.textDecorationLine || "").split(/\s+/u).filter((line) => line && line !== "underline");
  element.style.textDecorationLine = textDecorationLines.join(" ");
}
function applyContinuousUnderline(element, underline) {
  removeUnderlineTextDecoration(element);
  const color = typeof underline === "object" && underline.color ? underline.color : "currentColor";
  element.style.boxShadow = `inset 0 -1px 0 ${color}`;
}
function applyWhitespaceUnderline(element, run) {
  if (!run.underline || run.text.trim().length > 0) {
    return;
  }
  applyContinuousUnderline(element, run.underline);
}
var LEADER_FILL_COUNT = 1000;
function renderTabRun(run, doc, width, leader) {
  const span = doc.createElement("span");
  span.className = `${PARAGRAPH_CLASS_NAMES.run} ${PARAGRAPH_CLASS_NAMES.tab}`;
  span.style.display = "inline-block";
  span.style.width = `${width}px`;
  applyRunStyles(span, run);
  applyTabUnderline(span, run);
  applyPmPositions(span, run.pmStart, run.pmEnd);
  const leaderChar = leader && leader !== "none" ? getLeaderChar(leader) : null;
  if (leaderChar) {
    span.style.position = "relative";
    span.textContent = "​";
    const inner = doc.createElement("span");
    inner.style.position = "absolute";
    inner.style.left = "0";
    inner.style.right = "0";
    inner.style.top = "0";
    inner.style.bottom = "0";
    inner.style.overflow = "hidden";
    inner.style.whiteSpace = "nowrap";
    inner.textContent = leaderChar.repeat(LEADER_FILL_COUNT);
    span.append(inner);
  } else {
    span.textContent = " ";
  }
  return span;
}
function canClampTabToRightEdge(alignment, hasPriorRenderedContent, hasPriorTab, isLastLine) {
  if (alignment === "start" || alignment === "default") {
    return hasPriorRenderedContent && (hasPriorTab || isLastLine);
  }
  return true;
}
function applyTabUnderline(element, run) {
  if (!run.underline) {
    return;
  }
  applyContinuousUnderline(element, run.underline);
}
function getLeaderChar(leader) {
  switch (leader) {
    case "dot":
      return ".";
    case "hyphen":
      return "-";
    case "underscore":
      return "_";
    case "middleDot":
      return "·";
    case "heavy":
      return "_";
    default:
      return null;
  }
}
function renderInlineImageRun({
  run,
  doc,
  sizing
}) {
  const img = doc.createElement("img");
  img.className = `${PARAGRAPH_CLASS_NAMES.run} ${PARAGRAPH_CLASS_NAMES.image}`;
  applyImageRunSource(img, paintedImageSource(run));
  img.width = run.width;
  img.height = run.height;
  img.style.width = `${run.width}px`;
  img.style.height = `${run.height}px`;
  if (run.alt) {
    img.alt = run.alt;
  }
  if (run.transform) {
    img.style.transform = run.transform;
    img.style.transformOrigin = "center center";
  }
  applyImageColorAttrs(img, run);
  if (!hasImageCrop(run)) {
    applyImageBorder(img, run);
  }
  const rotation = parseRotationDegrees(run.transform);
  if (rotation !== 0) {
    const bbox = rotatedBoundingBox(run.width, run.height, rotation);
    const wrapper = doc.createElement("span");
    wrapper.className = PARAGRAPH_CLASS_NAMES.run;
    wrapper.style.display = "inline-block";
    wrapper.style.position = "relative";
    wrapper.style.width = `${bbox.width}px`;
    wrapper.style.height = `${bbox.height}px`;
    wrapper.style.verticalAlign = "middle";
    if (run.distTop) {
      wrapper.style.marginTop = `${run.distTop}px`;
    }
    if (run.distBottom) {
      wrapper.style.marginBottom = `${run.distBottom}px`;
    }
    img.style.position = "absolute";
    img.style.left = `${(bbox.width - run.width) / 2}px`;
    img.style.top = `${(bbox.height - run.height) / 2}px`;
    applyPmPositions(wrapper, run.pmStart, run.pmEnd);
    wrapper.append(img);
    return wrapper;
  }
  if (hasImageVisualAttrs(run)) {
    const wrapper = wrapImageWithCrop(img, run, doc, {
      display: "inline-block",
      widthPx: run.width,
      heightPx: run.height
    });
    wrapper.className = `${PARAGRAPH_CLASS_NAMES.run} ${PARAGRAPH_CLASS_NAMES.image}`;
    wrapper.style.verticalAlign = "middle";
    if (run.distTop) {
      wrapper.style.marginTop = `${run.distTop}px`;
    }
    if (run.distBottom) {
      wrapper.style.marginBottom = `${run.distBottom}px`;
    }
    if (hasImageCrop(run)) {
      applyImageBorder(wrapper, run);
    }
    applyPmPositions(wrapper, run.pmStart, run.pmEnd);
    return wrapper;
  }
  if (hasImageVisualAttrs(run)) {
    applyImageVisualAttrs(img, run);
  }
  img.style.display = "inline";
  img.style.verticalAlign = "middle";
  if (run.width > 0 && run.height > 0 && sizing === "textColumnFit") {
    img.style.height = "auto";
    img.style.aspectRatio = `${run.width} / ${run.height}`;
    img.style.maxWidth = "100%";
  }
  if (run.distTop) {
    img.style.marginTop = `${run.distTop}px`;
  }
  if (run.distBottom) {
    img.style.marginBottom = `${run.distBottom}px`;
  }
  applyPmPositions(img, run.pmStart, run.pmEnd);
  return img;
}
function renderBlockImage(run, doc) {
  const container = doc.createElement("div");
  container.className = LAYOUT_IMAGE_CLASSES.blockImage;
  container.style.display = "block";
  container.style.textAlign = "center";
  container.style.marginTop = `${run.distTop ?? 6}px`;
  container.style.marginBottom = `${run.distBottom ?? 6}px`;
  const img = doc.createElement("img");
  applyImageRunSource(img, paintedImageSource(run));
  img.width = run.width;
  img.height = run.height;
  if (run.alt) {
    img.alt = run.alt;
  }
  if (run.transform) {
    img.style.transform = run.transform;
    img.style.transformOrigin = "center center";
  }
  applyImageColorAttrs(img, run);
  if (!hasImageCrop(run)) {
    applyImageBorder(img, run);
  }
  const rotation = parseRotationDegrees(run.transform);
  if (rotation !== 0) {
    const bbox = rotatedBoundingBox(run.width, run.height, rotation);
    container.style.width = `${bbox.width}px`;
    container.style.height = `${bbox.height}px`;
    container.style.position = "relative";
    img.style.position = "absolute";
    img.style.left = `${(bbox.width - run.width) / 2}px`;
    img.style.top = `${(bbox.height - run.height) / 2}px`;
    img.style.width = `${run.width}px`;
    img.style.height = `${run.height}px`;
    img.style.marginLeft = "0";
    img.style.marginRight = "0";
    img.style.marginTop = "0";
  }
  if (hasImageVisualAttrs(run)) {
    const wrapper = wrapImageWithCrop(img, run, doc, {
      display: "inline-block",
      widthPx: run.width,
      heightPx: run.height
    });
    if (hasImageCrop(run)) {
      applyImageBorder(wrapper, run);
    }
    applyPmPositions(container, run.pmStart, run.pmEnd);
    container.append(wrapper);
    return container;
  }
  if (rotation === 0) {
    img.style.marginLeft = "auto";
    img.style.marginRight = "auto";
  }
  if (hasImageVisualAttrs(run)) {
    applyImageVisualAttrs(img, run);
  }
  applyPmPositions(container, run.pmStart, run.pmEnd);
  container.append(img);
  return container;
}
var clipInlineImageToViewport = ({
  content,
  doc,
  insets
}) => {
  if (insets.left === 0 && insets.right === 0)
    return content;
  const wrapper = doc.createElement("span");
  wrapper.className = PARAGRAPH_CLASS_NAMES.run;
  wrapper.style.display = "inline-block";
  wrapper.style.verticalAlign = "middle";
  wrapper.style.clipPath = `inset(0px ${insets.right}px 0px ${insets.left}px)`;
  wrapper.append(content);
  return wrapper;
};
var inlinePictureSizingForParagraph = (block, context) => getParagraphFrame(block) === undefined ? context?.inlinePictureSizing ?? "textColumnFit" : "textColumnFit";
function renderImageRun({
  run,
  doc,
  context,
  sizing,
  imageLeft
}) {
  let el;
  if (isFloatingImageRun(run) || run.displayMode === "block" || run.wrapType === "topAndBottom") {
    el = renderBlockImage(run, doc);
  } else {
    el = renderInlineImageRun({ run, doc, sizing });
    if (context?.inlinePictureViewport !== undefined) {
      el = clipInlineImageToViewport({
        content: el,
        doc,
        insets: inlinePictureClipInsets({
          pictureLeft: imageLeft,
          pictureWidth: inlineImageBoundingBox(run).width,
          viewport: context.inlinePictureViewport
        })
      });
    }
  }
  applyImageRevisionStyle(getImageRevisionStyleTarget(el), run);
  return el;
}
function isStyleableHTMLElement(value) {
  return typeof value === "object" && "style" in value;
}
function getImageRevisionStyleTarget(el) {
  if (!el.className.split(/\s+/u).includes(LAYOUT_IMAGE_CLASSES.blockImage)) {
    return el;
  }
  const firstChild = el.children[0];
  if (isStyleableHTMLElement(firstChild)) {
    return firstChild;
  }
  return el;
}
function applyImageRevisionStyle(el, run) {
  if (run.isInsertion) {
    el.style.outline = "2px solid #2e7d32";
    el.style.outlineOffset = "1px";
    el.classList.add("docx-insertion");
  } else if (run.isDeletion) {
    el.style.outline = "2px solid #c62828";
    el.style.outlineOffset = "1px";
    el.style.opacity = "0.6";
    el.classList.add("docx-deletion");
  } else {
    return;
  }
  if (run.changeAuthor !== undefined) {
    el.dataset["changeAuthor"] = run.changeAuthor;
  }
  if (run.changeDate !== undefined) {
    el.dataset["changeDate"] = run.changeDate;
  }
  if (run.changeRevisionId !== undefined) {
    el.dataset["revisionId"] = String(run.changeRevisionId);
  }
}
function renderLineBreakRun(run, doc) {
  const br = doc.createElement("br");
  br.className = `${PARAGRAPH_CLASS_NAMES.run} ${PARAGRAPH_CLASS_NAMES.lineBreak}`;
  applyPmPositions(br, run.pmStart, run.pmEnd);
  return br;
}
function resolveFieldText(run, context) {
  return context === undefined ? run.fallback ?? "" : paintedFieldText(run, context.lineFields, context);
}
function renderFieldRun(run, doc, { context, visualSpaceContractionPx }) {
  const text = resolveFieldText(run, context);
  const resolvedRun = {
    ...run,
    kind: "text",
    text
  };
  if (run.resultShape === "checkbox") {
    const element = renderTextRun(resolvedRun, doc);
    element.style.display = "inline-block";
    element.style.width = `${checkboxSide(runToFontStyle(run))}px`;
    return element;
  }
  if (resolvedRun.forceComplexScript && hasComplexScriptFormatting(resolvedRun)) {
    return renderTextRun(applyComplexScriptFormatting(resolvedRun, resolvedRun), doc, {
      ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
    });
  }
  if (needsPerScriptSpans({ ...resolvedRun, text })) {
    const wrapper = doc.createElement("span");
    applyPmPositions(wrapper, resolvedRun.pmStart, resolvedRun.pmEnd);
    const horizontalScaleFactor = getHorizontalScaleFactor(resolvedRun.horizontalScale);
    applyHorizontalScaleTransform(wrapper, resolvedRun.horizontalScale);
    const {
      pmStart: _pmStart,
      pmEnd: _pmEnd,
      horizontalScale: _horizontalScale,
      ...segmentBase
    } = resolvedRun;
    for (const segment of segmentByScript(text, {
      eastAsiaHint: eastAsiaHintApplies(resolvedRun),
      hasHAnsiFont: hasDistinctHAnsiFont(resolvedRun)
    })) {
      const segmentRun = formatTextRunForScript({
        ...segmentBase,
        text: segment.text
      }, segment.script);
      wrapper.append(renderTextRun(segmentRun, doc, {
        ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {},
        ancestorHorizontalScaleFactor: horizontalScaleFactor
      }));
    }
    return wrapper;
  }
  return renderTextRun(resolvedRun, doc, {
    ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
  });
}
function renderMathRun(run, doc) {
  const fallbackText = run.plainText || "[equation]";
  let mathml = null;
  try {
    const ommlEl = parseXmlDocument(run.ommlXml);
    if (ommlEl) {
      mathml = ommlToMathml(ommlEl);
    }
  } catch {}
  if (!mathml) {
    return renderMathFallback(run, doc, fallbackText, "1");
  }
  const host = doc.createElement("span");
  host.className = `${PARAGRAPH_CLASS_NAMES.run} docx-math docx-math-${run.display}`;
  host.dataset["display"] = run.display;
  host.dataset["ommlRender"] = "mathml";
  if (run.display === "block") {
    host.style.display = "inline-block";
    host.style.verticalAlign = "middle";
  }
  const font = mathRunFontStyle(run);
  host.style.fontFamily = getResolvedData(font.fontFamily, font).cssFallback;
  applyMathFontSize(host, run);
  applyHorizontalScaleTransform(host, run.horizontalScale);
  try {
    host.innerHTML = mathml;
  } catch {
    return renderMathFallback(run, doc, fallbackText, "1");
  }
  const mathRoot = host.firstElementChild;
  if (mathRoot && mathRoot.tagName.toLowerCase() === "math") {
    mathRoot.setAttribute("alttext", fallbackText);
  }
  applyPmPositions(host, run.pmStart, run.pmEnd);
  return host;
}
function renderMathFallback(run, doc, fallbackText, errorFlag) {
  const span = doc.createElement("span");
  span.className = `${PARAGRAPH_CLASS_NAMES.run} docx-math docx-math-${run.display} docx-math-fallback`;
  span.dataset["display"] = run.display;
  span.dataset["ommlRender"] = "fallback";
  if (errorFlag === "1") {
    span.dataset["ommlRenderError"] = "1";
    span.title = "[equation render failed]";
  }
  span.style.fontStyle = "italic";
  const font = mathRunFontStyle(run);
  span.style.fontFamily = getResolvedData(font.fontFamily, font).cssFallback;
  applyMathFontSize(span, run);
  applyHorizontalScaleTransform(span, run.horizontalScale);
  span.textContent = fallbackText;
  applyPmPositions(span, run.pmStart, run.pmEnd);
  return span;
}
function applyMathFontSize(element, run) {
  if (run.fontSize !== undefined) {
    element.style.fontSize = `${fontSizePtToPx(run.fontSize)}px`;
  }
}
function renderRun({
  run,
  doc,
  context,
  sizing,
  imageLeft
}) {
  if (isTextRun(run)) {
    return renderTextRun(run, doc);
  }
  if (isTabRun(run)) {
    return renderTabRun(run, doc, 48);
  }
  if (isImageRun(run)) {
    return renderImageRun({
      run,
      doc,
      ...context === undefined ? {} : { context },
      sizing,
      imageLeft
    });
  }
  if (isLineBreakRun(run)) {
    return renderLineBreakRun(run, doc);
  }
  if (isFieldRun(run) && context) {
    return renderFieldRun(run, doc, { context });
  }
  if (isMathRun(run)) {
    return renderMathRun(run, doc);
  }
  if (run.kind === "renderedPageBreak") {
    const span = doc.createElement("span");
    span.className = PARAGRAPH_CLASS_NAMES.run;
    span.style.display = "none";
    span.dataset["docxRenderedPageBreak"] = "true";
    applyPmPositions(span, run.pmStart, run.pmEnd);
    return span;
  }
  const span = doc.createElement("span");
  span.className = PARAGRAPH_CLASS_NAMES.run;
  return span;
}
function sliceRunsForLine(block, line) {
  const result = [];
  const runs = block.runs;
  for (let runIndex = line.fromRun;runIndex <= line.toRun; runIndex++) {
    const run = runs[runIndex];
    if (!run) {
      continue;
    }
    if (isTextRun(run)) {
      const startChar = runIndex === line.fromRun ? line.fromChar : 0;
      const endChar = runIndex === line.toRun ? line.toChar : run.text.length;
      if (startChar > 0 || endChar < run.text.length) {
        const slicedText = run.text.slice(startChar, endChar);
        const clampPm = (position) => run.pmEnd === undefined ? position : Math.min(position, run.pmEnd);
        result.push({
          ...run,
          text: slicedText,
          ...run.pmStart !== undefined ? {
            pmStart: clampPm(run.pmStart + startChar),
            pmEnd: clampPm(run.pmStart + endChar)
          } : {}
        });
      } else {
        result.push(run);
      }
    } else {
      result.push(run);
    }
  }
  return result;
}
var formatTextRunForScript = (run, script) => {
  if (run.forceComplexScript || script === SCRIPT_CLASS.complex) {
    return applyComplexScriptFormatting(run, run);
  }
  if (script === SCRIPT_CLASS.eastAsia && run.eastAsiaFontFamily !== undefined) {
    const result = { ...run, fontFamily: run.eastAsiaFontFamily };
    delete result.alternateFontFamily;
    if (run.eastAsiaAlternateFontFamily !== undefined) {
      result.alternateFontFamily = run.eastAsiaAlternateFontFamily;
    }
    return result;
  }
  if (script === SCRIPT_CLASS.hAnsi && run.hAnsiFontFamily !== undefined) {
    const result = { ...run, fontFamily: run.hAnsiFontFamily };
    delete result.alternateFontFamily;
    if (run.hAnsiAlternateFontFamily !== undefined) {
      result.alternateFontFamily = run.hAnsiAlternateFontFamily;
    }
    return result;
  }
  return run;
};
var needsPerScriptSpans = (run) => {
  if (run.letterSpacing)
    return false;
  if (run.eastAsiaFontFamily !== undefined && hasEastAsiaSlotText(run.text, eastAsiaHintApplies(run))) {
    return true;
  }
  if (hasDistinctHAnsiFont(run) && hasHAnsiSlotText(run.text, {
    eastAsiaHint: eastAsiaHintApplies(run)
  })) {
    return true;
  }
  return hasComplexScriptFormatting(run) && hasComplexScript(run.text);
};
function splitTextRunsByEastAsia(runs) {
  const result = [];
  for (const run of runs) {
    if (isTextRun(run) && run.forceComplexScript && hasComplexScriptFormatting(run)) {
      result.push(applyComplexScriptFormatting(run, run));
      continue;
    }
    if (!isTextRun(run) || !needsPerScriptSpans(run)) {
      result.push(run);
      continue;
    }
    let offset = 0;
    for (const segment of segmentByScript(run.text, {
      eastAsiaHint: eastAsiaHintApplies(run),
      hasHAnsiFont: hasDistinctHAnsiFont(run)
    })) {
      result.push(formatTextRunForScript({
        ...run,
        text: segment.text,
        ...run.pmStart !== undefined ? {
          pmStart: run.pmStart + offset,
          pmEnd: run.pmStart + offset + segment.text.length
        } : {}
      }, segment.script));
      offset += segment.text.length;
    }
  }
  return result;
}
var paintsLineEdgeSpaces = (run) => Boolean(run.hyperlink || run.hidden || run.templatePreview || run.isInsertion || run.isDeletion || run.commentIds?.length || run.textEffect || run.emphasisMark);
var stripCollapsedLineEdgeFormatting = (run) => {
  if (run.underline === undefined && run.strike === undefined && run.highlight === undefined && run.shading === undefined) {
    return run;
  }
  const {
    underline: _underline,
    strike: _strike,
    highlight: _highlight,
    shading: _shading,
    ...rest
  } = run;
  return rest;
};
var splitTextRunAt = (run, index) => {
  const leading = { ...run, text: run.text.slice(0, index) };
  const trailing = { ...run, text: run.text.slice(index) };
  if (run.pmStart === undefined) {
    return [leading, trailing];
  }
  const splitPosition = Math.min(run.pmStart + index, run.pmEnd ?? Number.POSITIVE_INFINITY);
  leading.pmEnd = splitPosition;
  trailing.pmStart = splitPosition;
  return [leading, trailing];
};
var splitCollapsibleLineEdgeSpaces = (sourceRuns, collapseLeading) => {
  const runs = [...sourceRuns];
  const collapsedLeadingRuns = new Set;
  const collapsedTrailingRuns = new Set;
  for (let index = runs.length - 1;index >= 0; index--) {
    const run = runs[index];
    if (!run || !isTextRun(run)) {
      break;
    }
    if (run.text.length === 0) {
      continue;
    }
    const spacesStart = trailingSpaceStart(run.text);
    if (spacesStart === run.text.length || paintsLineEdgeSpaces(run)) {
      break;
    }
    if (spacesStart === 0) {
      collapsedTrailingRuns.add(run);
      continue;
    }
    const [leading, trailing] = splitTextRunAt(run, spacesStart);
    runs.splice(index, 1, leading, trailing);
    collapsedTrailingRuns.add(trailing);
    break;
  }
  if (collapseLeading) {
    for (let index = 0;index < runs.length; index++) {
      const run = runs[index];
      if (!run || !isTextRun(run)) {
        break;
      }
      if (run.text.length === 0) {
        continue;
      }
      const leadingSpaces = /^ +/u.exec(run.text);
      if (!leadingSpaces || paintsLineEdgeSpaces(run)) {
        break;
      }
      if (leadingSpaces[0].length === run.text.length) {
        collapsedLeadingRuns.add(run);
        continue;
      }
      const [leading, trailing] = splitTextRunAt(run, leadingSpaces[0].length);
      runs.splice(index, 1, leading, trailing);
      collapsedLeadingRuns.add(leading);
      break;
    }
  }
  return { runs, collapsedLeadingRuns, collapsedTrailingRuns };
};
var planJustifiedLineSpaces = (sourceRuns, justified) => {
  const runs = [...sourceRuns];
  const lastTabIndex = runs.findLastIndex(isTabRun);
  const closedByBreak = runs.at(-1)?.kind === "lineBreak";
  if (lastTabIndex < 0 || !justified) {
    return {
      runs,
      lastTabIndex,
      stretchStartIndex: lastTabIndex + 1,
      closedByBreak
    };
  }
  let stretchStartIndex = runs.length;
  for (let index = lastTabIndex + 1;index < runs.length; index++) {
    const run = runs[index];
    if (!run || !isTextRun(run)) {
      stretchStartIndex = index;
      break;
    }
    const textStart = [...run.text].findIndex((char) => char !== " ");
    if (textStart === -1) {
      continue;
    }
    if (textStart === 0) {
      stretchStartIndex = index;
      break;
    }
    runs.splice(index, 1, ...splitTextRunAt(run, textStart));
    stretchStartIndex = index + 1;
    break;
  }
  return { runs, lastTabIndex, stretchStartIndex, closedByBreak };
};
var takesJustifiedSlack = (plan, index, lastTabStop) => {
  if (index < plan.stretchStartIndex) {
    return false;
  }
  if (plan.lastTabIndex < 0 || !plan.closedByBreak) {
    return true;
  }
  return lastTabStop !== "center" && lastTabStop !== "end" && lastTabStop !== "decimal";
};
var startsAfterSoftWrap = (block, line) => {
  if (line.fromChar > 0) {
    return true;
  }
  if (line.fromRun === 0) {
    return false;
  }
  const previousRun = itemBefore(block.runs, line.fromRun);
  return previousRun !== undefined && !isLineBreakRun(previousRun) && !isTabRun(previousRun);
};
var RIGHT_EDGE_EPSILON_PX = 0.5;
function countShrinkableSpaces(runs, context) {
  let count = 0;
  for (const run of runs) {
    if (isTextRun(run)) {
      if (getHorizontalScaleFactor(run.horizontalScale) === 0) {
        continue;
      }
      count += countCompressibleSpaces(run.text ?? "");
    } else if (isFieldRun(run)) {
      if (getHorizontalScaleFactor(run.horizontalScale) === 0) {
        continue;
      }
      count += countCompressibleSpaces(resolveFieldText(run, context));
    }
  }
  return count;
}
function runVisualSpaceContraction({
  text,
  horizontalScale,
  visualSpaceContractionPx
}) {
  if (visualSpaceContractionPx === undefined || getHorizontalScaleFactor(horizontalScale) === 0) {
    return 0;
  }
  return countCompressibleSpaces(text) * visualSpaceContractionPx;
}
function runMeasureStyle(run) {
  return {
    ...buildRunFontStyle(run, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE),
    ...run.embeddedFontFamilyMap ? { embeddedFontFamilyMap: run.embeddedFontFamilyMap } : {},
    ...run.documentFontFacts ? { documentFontFacts: run.documentFontFacts } : {},
    ...run.bold !== undefined ? { bold: run.bold } : {},
    ...run.italic !== undefined ? { italic: run.italic } : {},
    ...run.letterSpacing !== undefined ? { letterSpacing: run.letterSpacing } : {},
    ...run.smallCaps !== undefined ? { smallCaps: run.smallCaps } : {},
    ...run.alternateFontFamily !== undefined ? { alternateFontFamily: run.alternateFontFamily } : {},
    ...run.eastAsiaFontFamily !== undefined ? { eastAsiaFontFamily: run.eastAsiaFontFamily } : {},
    ...run.eastAsiaAlternateFontFamily !== undefined ? { eastAsiaAlternateFontFamily: run.eastAsiaAlternateFontFamily } : {},
    ...eastAsiaHintApplies(run) ? { eastAsiaHint: true } : {},
    ...run.complexScriptFontFamily !== undefined ? { complexScriptFontFamily: run.complexScriptFontFamily } : {},
    ...run.complexScriptAlternateFontFamily !== undefined ? {
      complexScriptAlternateFontFamily: run.complexScriptAlternateFontFamily
    } : {},
    ...run.complexScriptFontSize !== undefined ? { complexScriptFontSize: run.complexScriptFontSize } : {},
    ...run.complexScriptBold !== undefined ? { complexScriptBold: run.complexScriptBold } : {},
    ...run.complexScriptItalic !== undefined ? { complexScriptItalic: run.complexScriptItalic } : {},
    ...run.forceComplexScript !== undefined ? { forceComplexScript: run.forceComplexScript } : {},
    kerning: getRunFontKerningMode(run, DEFAULT_FONT_SIZE) === FONT_KERNING_MODE.enabled
  };
}
var mathMetricsForPaint = (run, measureText) => measureMathRun(run, (text, style) => measureText(text, style.fontSize, style.fontFamily, style));
function measureFollowingContentWidth(runs, tabRunIndex, measureText, context) {
  let width = 0;
  for (let i = tabRunIndex + 1;i < runs.length; i++) {
    const run = runs[i];
    if (isTabRun(run) || isLineBreakRun(run)) {
      break;
    }
    if (isTextRun(run)) {
      width += automaticRunGap(runs[i - 1], run);
      const text = run.allCaps ? run.text.toLocaleUpperCase() : run.text;
      width += measureText(text, run.fontSize ?? 11, run.fontFamily ?? DEFAULT_FONT_FAMILY, runMeasureStyle(run)) * getHorizontalScaleFactor(run.horizontalScale);
    } else if (isFieldRun(run)) {
      const fieldText = resolveFieldText(run, context);
      width += run.resultShape === "checkbox" ? measureFieldWidth(run, fieldText) : measureText(run.allCaps ? fieldText.toLocaleUpperCase() : fieldText, run.fontSize ?? 11, run.fontFamily ?? DEFAULT_FONT_FAMILY, runMeasureStyle(run)) * getHorizontalScaleFactor(run.horizontalScale);
    } else if (isImageRun(run) && !isFloatingImageRun(run)) {
      width += inlineImageBoundingBox(run).width || 0;
    } else if (isMathRun(run)) {
      width += mathMetricsForPaint(run, measureText).width;
    }
  }
  return width;
}
function measureDecimalPrefixWidth(runs, tabRunIndex, decimalIndex, measureText, context) {
  let width = 0;
  let consumed = 0;
  for (let i = tabRunIndex + 1;i < runs.length && consumed < decimalIndex; i++) {
    const run = runs[i];
    if (isTabRun(run) || isLineBreakRun(run)) {
      break;
    }
    if (!isTextRun(run) && !isFieldRun(run) && !isMathRun(run)) {
      continue;
    }
    let runText;
    if (isFieldRun(run)) {
      const resolved = resolveFieldText(run, context);
      runText = run.allCaps ? resolved.toLocaleUpperCase() : resolved;
    } else if (isMathRun(run)) {
      runText = run.plainText;
    } else {
      runText = run.allCaps ? run.text.toLocaleUpperCase() : run.text;
    }
    const take = Math.min(runText.length, decimalIndex - consumed);
    if (take > 0) {
      width += automaticRunGap(runs[i - 1], run);
      const horizontalScaleFactor = getHorizontalScaleFactor(run.horizontalScale);
      width += measureText(runText.slice(0, take), run.fontSize ?? 11, run.fontFamily ?? DEFAULT_FONT_FAMILY, runMeasureStyle(run)) * horizontalScaleFactor;
    }
    consumed += runText.length;
  }
  return width;
}
function getInlineImageRunKey(run) {
  return [
    run.pmStart ?? "no-start",
    run.pmEnd ?? "no-end",
    run.src,
    run.width,
    run.height,
    run.displayMode ?? "inline",
    run.wrapType ?? "none"
  ].join("|");
}
function convertTabStopToCalc(stop) {
  return {
    val: stop.val,
    pos: stop.pos,
    ...stop.leader !== undefined ? { leader: stop.leader } : {}
  };
}
function getTextAfterTab(runs, tabRunIndex, context) {
  let text = "";
  for (let i = tabRunIndex + 1;i < runs.length; i++) {
    const run = runs[i];
    if (isTextRun(run)) {
      text += run.text;
    } else if (isFieldRun(run)) {
      text += resolveFieldText(run, context);
    } else if (isTabRun(run) || isLineBreakRun(run)) {
      break;
    } else if (isMathRun(run)) {
      text += run.plainText;
    }
  }
  return text;
}
function applyLetterSpacingToMeasuredWidth(width, text, letterSpacing) {
  if (!letterSpacing || text.length <= 1) {
    return width;
  }
  return width + letterSpacing * (text.length - 1);
}
function createTextMeasurer(doc) {
  const canvas = doc.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const naturalWidth = (text, fontSize = 11, fontFamily = DEFAULT_FONT_FAMILY, style = {}) => {
    if (!ctx) {
      return applyLetterSpacingToMeasuredWidth(text.length * 7, text, style.letterSpacing);
    }
    ctx.fontKerning = getFontKerningMode(style);
    const fontString = (family, size, bold, italic, alternateFamily) => {
      const fontPrefixParts = [];
      if (italic) {
        fontPrefixParts.push("italic");
      }
      if (style.smallCaps) {
        fontPrefixParts.push("small-caps");
      }
      if (bold) {
        fontPrefixParts.push(DOCX_BOLD_FONT_WEIGHT);
      }
      fontPrefixParts.push(`${size * 96 / 72}px`);
      return `${fontPrefixParts.join(" ")} ${resolveFontFamily(family, { alternateFontName: alternateFamily, embeddedFontFamilyMap: style.embeddedFontFamilyMap, documentFontFacts: style.documentFontFacts }).cssFallback}`;
    };
    const baseFont = fontString(fontFamily, fontSize, style.bold, style.italic, style.alternateFontFamily);
    const complex = resolveComplexScriptFormatting(style);
    const complexFont = fontString(complex.fontFamily ?? fontFamily, complex.fontSize ?? fontSize, complex.bold ?? style.bold, complex.italic ?? style.italic, complex.alternateFontFamily ?? style.alternateFontFamily);
    if (style.forceComplexScript) {
      ctx.font = complexFont;
      return applyLetterSpacingToMeasuredWidth(ctx.measureText(text).width, text, style.letterSpacing);
    }
    if (!style.letterSpacing && (style.eastAsiaFontFamily && hasEastAsiaSlotText(text, style.eastAsiaHint) || hasDistinctHAnsiFont(style) && hasHAnsiSlotText(text, { eastAsiaHint: style.eastAsiaHint }) || hasComplexScriptFormatting(style) && hasComplexScript(text))) {
      let segmentedWidth = 0;
      for (const segment of segmentByScript(text, {
        eastAsiaHint: style.eastAsiaHint,
        hasHAnsiFont: hasDistinctHAnsiFont(style)
      })) {
        if (segment.script === SCRIPT_CLASS.eastAsia && style.eastAsiaFontFamily) {
          ctx.font = fontString(style.eastAsiaFontFamily, fontSize, style.bold, style.italic, style.eastAsiaAlternateFontFamily);
        } else if (segment.script === SCRIPT_CLASS.hAnsi && style.hAnsiFontFamily) {
          ctx.font = fontString(style.hAnsiFontFamily, fontSize, style.bold, style.italic, style.hAnsiAlternateFontFamily);
        } else if (segment.script === SCRIPT_CLASS.complex) {
          ctx.font = complexFont;
        } else {
          ctx.font = baseFont;
        }
        segmentedWidth += ctx.measureText(segment.text).width;
      }
      return segmentedWidth;
    }
    ctx.font = baseFont;
    return applyLetterSpacingToMeasuredWidth(ctx.measureText(text).width, text, style.letterSpacing);
  };
  return (text, fontSize = DEFAULT_FONT_SIZE, fontFamily = DEFAULT_FONT_FAMILY, style = {}) => {
    let width = naturalWidth(text, fontSize, fontFamily, style);
    for (const gap of automaticTextSpacingGaps(text, {
      ...style,
      fontSize,
      fontFamily
    }))
      width += gap.advancePx;
    return width;
  };
}
function renderLine(block, line, alignment, doc, lineOptions) {
  const options = lineOptions?.context === undefined ? lineOptions : {
    ...lineOptions,
    context: {
      ...lineOptions.context,
      lineFields: lineFieldText(block, line)
    }
  };
  const lineEl = doc.createElement("div");
  lineEl.className = PARAGRAPH_CLASS_NAMES.line;
  lineEl.style.boxSizing = "content-box";
  lineEl.style.height = `${line.lineHeight}px`;
  lineEl.style.lineHeight = `${line.textHeight ?? line.lineHeight}px`;
  lineEl.dataset["measuredWidth"] = String(line.width);
  const splitRuns = splitTextRunsByEastAsia(sliceRunsForLine(block, line));
  const {
    runs: lineEdgeRuns,
    collapsedLeadingRuns: collapsedLeadingSpaceRuns,
    collapsedTrailingRuns: collapsedTrailingSpaceRuns
  } = splitCollapsibleLineEdgeSpaces(splitRuns, startsAfterSoftWrap(block, line));
  const justifiedSpaces = planJustifiedLineSpaces(lineEdgeRuns, alignment === "justify");
  const runsForLine = justifiedSpaces.runs;
  const isCollapsedLineEdgeSpaceRun = (run) => collapsedLeadingSpaceRuns.has(run) || collapsedTrailingSpaceRuns.has(run);
  const hasCollapsedLineEdgeSpaceRuns = collapsedLeadingSpaceRuns.size > 0 || collapsedTrailingSpaceRuns.size > 0;
  const trailingAutomaticSpacing = new Map(runsForLine.map((run, index) => [
    run,
    automaticRunGap(run, runsForLine.at(index + 1))
  ]));
  const trailingAutomaticSpacingOf = (run) => trailingAutomaticSpacing.get(run) ?? panic("Missing automatic spacing for a run on this line.");
  const collapsedSpaceMeasureText = hasCollapsedLineEdgeSpaceRuns ? createTextMeasurer(doc) : undefined;
  const applyJoinerRunStyles = (element, run) => {
    if (isTextRun(run) || isTabRun(run)) {
      applyRunStyles(element, run);
    }
  };
  const cursiveJoinerPlan = planCursiveJoiners({
    runs: runsForLine,
    textOf: (run) => isTextRun(run) ? toPaintedText(run.text) : undefined,
    applyRunStyles: applyJoinerRunStyles,
    doc
  });
  const withJoiners = (runEl, run) => {
    if (lineEl.style.display === "flex") {
      return [runEl];
    }
    return withCursiveJoiners(runEl, run, cursiveJoinerPlan, applyJoinerRunStyles, doc);
  };
  let lineSpaceContractionPx;
  let lastTabStop;
  let visualSpaceContractionPx;
  const takeSpaceContractionAt = (index) => {
    visualSpaceContractionPx = takesJustifiedSlack(justifiedSpaces, index, lastTabStop) ? lineSpaceContractionPx : undefined;
  };
  const renderLineTextRun = (run) => {
    const isCollapsedEdge = isCollapsedLineEdgeSpaceRun(run);
    const hyperlinkDirection = run.hyperlink && options?.leftToRightDisplayedUrlHyperlinks?.has(run.hyperlink) ? LEFT_TO_RIGHT_DIRECTION : undefined;
    const runEl = renderTextRun(isCollapsedEdge ? stripCollapsedLineEdgeFormatting(run) : run, doc, {
      trailingAutomaticSpacingPx: trailingAutomaticSpacingOf(run),
      ...hyperlinkDirection !== undefined ? { hyperlinkDirection } : {},
      ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
    });
    if (collapsedLeadingSpaceRuns.has(run)) {
      runEl.dataset["collapsedLeadingSpaces"] = "true";
    }
    if (collapsedTrailingSpaceRuns.has(run)) {
      runEl.dataset["collapsedTrailingSpaces"] = "true";
    }
    if (isCollapsedEdge) {
      const spaceAdvance = (collapsedSpaceMeasureText?.(" ", run.fontSize || 11, run.fontFamily || DEFAULT_FONT_FAMILY, runMeasureStyle(run)) ?? 0) * getHorizontalScaleFactor(run.horizontalScale);
      runEl.dataset["collapsedSpaceAdvance"] = String(spaceAdvance);
      runEl.style.fontSize = "0";
      runEl.style.letterSpacing = "0";
      runEl.style.wordSpacing = "0";
    }
    return runEl;
  };
  const nonBreakRuns = runsForLine.filter((r) => !isLineBreakRun(r));
  const onlyRun = nonBreakRuns.length === 1 ? nonBreakRuns[0] : undefined;
  if (onlyRun && isMathRun(onlyRun) && onlyRun.display === "block" && (options?.explicitAlignment ?? resolvePhysicalParagraphInlineLayout(block).explicitAlignment) !== "right") {
    lineEl.style.textAlign = "center";
  }
  if (onlyRun && isImageRun(onlyRun)) {
    lineEl.style.display = "flex";
    const footprint = inlineImageBoundingBox(onlyRun).height + (onlyRun.distTop ?? 0) + (onlyRun.distBottom ?? 0);
    lineEl.style.alignItems = line.descent > 0 && line.ascent === footprint ? "flex-start" : "center";
    const imageAlign = alignment;
    if (imageAlign === "center") {
      lineEl.style.justifyContent = "center";
    } else if (imageAlign === "right") {
      lineEl.style.justifyContent = "flex-end";
    }
  } else if (runsForLine.some((r) => isImageRun(r) && !isFloatingImageRun(r))) {
    lineEl.style.display = "flex";
    lineEl.style.alignItems = "baseline";
    if (alignment === "center") {
      lineEl.style.justifyContent = "center";
    } else if (alignment === "right") {
      lineEl.style.justifyContent = "flex-end";
    }
    lineEl.style.lineHeight = "normal";
  }
  if (runsForLine.length === 0) {
    const emptySpan = doc.createElement("span");
    emptySpan.className = `${PARAGRAPH_CLASS_NAMES.run} layout-empty-run`;
    const trailingRun = block.runs.at(-1);
    const trailingBreakEnd = line.fromRun > block.runs.length - 1 && trailingRun !== undefined && isLineBreakRun(trailingRun) ? trailingRun.pmEnd : undefined;
    const contentStart = trailingBreakEnd ?? (block.pmStart === undefined ? undefined : block.pmStart + 1);
    const contentEnd = trailingBreakEnd !== undefined ? contentStart : block.pmEnd ?? contentStart;
    applyPmPositions(emptySpan, contentStart, contentEnd);
    emptySpan.innerHTML = "&nbsp;";
    lineEl.append(emptySpan);
    return lineEl;
  }
  const hasTabRuns = runsForLine.some(isTabRun);
  const isJustify = alignment === "justify";
  if (isJustify && options) {
    const firstLineIndentPx = options.isFirstLine ? options.firstLineIndentPx ?? 0 : 0;
    const firstLinePositiveIndentPx = Math.max(0, firstLineIndentPx);
    const firstLineHangingPx = Math.max(0, -firstLineIndentPx);
    const hasVisibleListMarker = options.isFirstLine && block.attrs?.listMarker != null && !block.attrs.listMarkerHidden;
    const firstLineHangingExpansionPx = hasVisibleListMarker ? Math.min(firstLineHangingPx, Math.max(0, options.leftIndentPx ?? 0)) : firstLineHangingPx;
    const justifyCapacityPx = hasVisibleListMarker ? options.availableWidth - firstLinePositiveIndentPx + firstLineHangingPx - getListMarkerInlineWidth(block) : options.availableWidth - firstLinePositiveIndentPx + firstLineHangingExpansionPx;
    const hangingOverflowPx = hangingPunctuationOverflow(line, justifyCapacityPx);
    const overfullPx = line.width - justifyCapacityPx - hangingOverflowPx;
    const shrinkableSpaces = countShrinkableSpaces(runsForLine.slice(justifiedSpaces.stretchStartIndex).filter((run) => !isTextRun(run) || !isCollapsedLineEdgeSpaceRun(run)), options.context);
    const shouldJustify = !options.isLastLine || options.finalLineStretches;
    const finalContractionPx = line.justificationPaint?.type === "space-contraction" ? line.justificationPaint.contractionPx : undefined;
    const shouldCompressFinalLine = options.isLastLine && finalContractionPx !== undefined && finalContractionPx > RIGHT_EDGE_EPSILON_PX && overfullPx > RIGHT_EDGE_EPSILON_PX && shrinkableSpaces > 0;
    if (shouldJustify || shouldCompressFinalLine) {
      const contractionPx = shouldCompressFinalLine ? finalContractionPx : overfullPx;
      if (contractionPx > RIGHT_EDGE_EPSILON_PX && shrinkableSpaces > 0) {
        lineEl.style.textAlign = "left";
        lineEl.style.textAlignLast = "auto";
        lineSpaceContractionPx = contractionPx / shrinkableSpaces;
        lineEl.style.wordSpacing = "0";
      } else if (hasTabRuns) {
        lineEl.style.textAlign = "left";
        lineEl.style.textAlignLast = "auto";
        lineEl.style.wordSpacing = "0";
        if (shrinkableSpaces > 0 && -overfullPx > RIGHT_EDGE_EPSILON_PX) {
          lineSpaceContractionPx = overfullPx / shrinkableSpaces;
        }
      } else {
        lineEl.style.textAlign = "justify";
        lineEl.style.textAlignLast = "justify";
      }
      const listFirstLineOffset = hasVisibleListMarker ? Math.max(firstLineIndentPx, -firstLineHangingExpansionPx) : 0;
      lineEl.style.width = `${options.availableWidth - listFirstLineOffset + hangingOverflowPx}px`;
    }
  }
  lineEl.style.whiteSpace = "pre";
  lineEl.style.overflow = block.attrs?.suppressEmptyParagraphHeight ? "hidden" : "visible";
  let tabContext;
  const hasScaledTextRun = runsForLine.some((run) => (isTextRun(run) || isFieldRun(run) || isMathRun(run)) && getHorizontalScaleFactor(run.horizontalScale) !== 1);
  const measureText = collapsedSpaceMeasureText ?? (hasTabRuns || hasScaledTextRun ? createTextMeasurer(doc) : undefined);
  if (hasTabRuns) {
    const explicitStops = options?.tabStops?.map(convertTabStopToCalc);
    const tabLeftIndentPx = options?.tabLeftIndentPx ?? options?.leftIndentPx ?? 0;
    const leftIndentTwips = Math.round(tabLeftIndentPx * 15);
    tabContext = {
      ...explicitStops !== undefined ? { explicitStops } : {},
      ...block.attrs?.defaultTabStopTwips !== undefined ? { defaultTabInterval: block.attrs.defaultTabStopTwips } : {},
      leftIndent: leftIndentTwips
    };
  }
  let currentX;
  const leftIndentPx = options?.leftIndentPx ?? 0;
  const tabLeftIndentPx = options?.tabLeftIndentPx ?? leftIndentPx;
  const floatingLeftOffsetPx = options?.floatingMargins?.leftMargin ?? 0;
  if (options?.isFirstLine) {
    const firstLineIndentPx = options.firstLineIndentPx ?? 0;
    const markerInlineWidth = getListMarkerInlineWidth(block);
    currentX = tabLeftIndentPx + firstLineIndentPx + markerInlineWidth + floatingLeftOffsetPx;
  } else {
    currentX = tabLeftIndentPx + floatingLeftOffsetPx;
  }
  const imageFlowStartX = currentX;
  const imageLeftAtCurrentX = () => options?.inlineImageLineStartX === undefined ? (options?.imageOriginX ?? 0) + currentX : options.inlineImageLineStartX + currentX - imageFlowStartX;
  const fixedLineHeight = block.attrs?.spacing?.lineRule === "exact";
  const onlyImage = onlyRun !== undefined && isImageRun(onlyRun);
  const renderLineImage = (run) => {
    const element = renderImageRun({
      run,
      doc,
      ...options?.context === undefined ? {} : { context: options.context },
      sizing: inlinePictureSizingForParagraph(block, options?.context),
      imageLeft: imageLeftAtCurrentX()
    });
    const offset = run.baselineOffsetPx;
    if (!offset)
      return element;
    if (onlyImage) {
      lineEl.style.alignItems = "flex-start";
      const top = measuredLineBaseline(line) - inlineImageBoundingBox(run).height - offset;
      element.style.position = "relative";
      element.style.top = `${top - (run.distTop ?? 0)}px`;
    } else if (fixedLineHeight) {
      element.style.position = "relative";
      element.style.top = `${-offset}px`;
    } else {
      element.style.marginTop = `${(run.distTop ?? 0) + offset}px`;
      element.style.marginBottom = `${(run.distBottom ?? 0) - offset}px`;
    }
    return element;
  };
  for (let i = 0;i < runsForLine.length; i++) {
    const run = runsForLine[i];
    takeSpaceContractionAt(i);
    if (isTabRun(run) && tabContext && measureText) {
      const followingWidth = measureFollowingContentWidth(runsForLine, i, measureText, options?.context);
      const followingText = getTextAfterTab(runsForLine, i, options?.context);
      const decimalIndex = followingText.indexOf(".");
      const tabResult = calculateTabWidth(currentX, tabContext, {
        followingWidth,
        ...decimalIndex === -1 ? {} : {
          decimalPrefixWidth: measureDecimalPrefixWidth(runsForLine, i, decimalIndex, measureText, options?.context)
        }
      });
      if (i === justifiedSpaces.lastTabIndex) {
        lastTabStop = tabResult.alignment;
      }
      const lineRightEdgeX = options?.lineRightEdgePx;
      const followingWidthForCheck = followingWidth;
      let hasFollowingTab = false;
      for (let j = i + 1;j < runsForLine.length; j++) {
        const next = runsForLine[j];
        if (isLineBreakRun(next)) {
          break;
        }
        if (isTabRun(next)) {
          hasFollowingTab = true;
          break;
        }
      }
      const authoredEndpoint = currentX + tabResult.width + followingWidthForCheck;
      const activeContentRightEdge = options?.contentWidthPx === undefined ? undefined : options.contentWidthPx - (options.floatingMargins?.rightMargin ?? 0);
      const preservesAuthoredEndStop = activeContentRightEdge !== undefined && tabResult.alignment === "end" && (options?.context?.section === "header" || options?.context?.section === "footer" || authoredEndpoint <= activeContentRightEdge + RIGHT_EDGE_EPSILON_PX);
      const preservesAuthoredEndStopPastIndent = lineRightEdgeX !== undefined && preservesAuthoredEndStop && authoredEndpoint > lineRightEdgeX + RIGHT_EDGE_EPSILON_PX;
      const useRightAnchor = lineRightEdgeX !== undefined && options?.isRtl !== true && tabResult.alignment === "end" && !hasFollowingTab && !preservesAuthoredEndStopPastIndent && authoredEndpoint >= lineRightEdgeX - RIGHT_EDGE_EPSILON_PX;
      if (useRightAnchor) {
        lineEl.style.display = "flex";
        lineEl.style.alignItems = "baseline";
        lineEl.style.whiteSpace = "pre";
        lineEl.style.textIndent = "0";
        if (alignment === "center") {
          lineEl.style.justifyContent = "center";
        } else if (alignment === "right") {
          lineEl.style.justifyContent = "flex-end";
        }
        lineEl.dataset["flexLine"] = "true";
        const tabEl = renderTabRun(run, doc, 0, tabResult.leader);
        tabEl.style.flex = "1 1 0";
        tabEl.style.minWidth = "0";
        tabEl.style.width = "auto";
        lineEl.append(tabEl);
        const firstFlexChild = lineEl.firstElementChild ?? undefined;
        if (options?.isFirstLine && options.firstLineIndentPx !== undefined && options.firstLineIndentPx !== 0 && isStyleableHTMLElement(firstFlexChild)) {
          firstFlexChild.style.marginLeft = `${options.firstLineIndentPx}px`;
        }
        for (let j = i + 1;j < runsForLine.length; j++) {
          const next = runsForLine[j];
          if (isTabRun(next) || isLineBreakRun(next)) {
            break;
          }
          takeSpaceContractionAt(j);
          if (isTextRun(next)) {
            lineEl.append(...withJoiners(renderLineTextRun(next), next));
          } else if (isFieldRun(next) && options?.context) {
            lineEl.append(renderFieldRun(next, doc, {
              context: options.context,
              ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
            }));
          } else if (isImageRun(next)) {
            if (isFloatingImageRun(next)) {
              continue;
            }
            const imageKey = getInlineImageRunKey(next);
            if (!options?.renderedInlineImageKeys?.has(imageKey)) {
              options?.renderedInlineImageKeys?.add(imageKey);
              lineEl.append(renderLineImage(next));
            }
          } else {
            lineEl.append(renderRun({
              run: next,
              doc,
              ...options?.context === undefined ? {} : { context: options.context },
              sizing: inlinePictureSizingForParagraph(block, options?.context),
              imageLeft: imageLeftAtCurrentX()
            }));
          }
        }
        break;
      }
      let tabWidth = tabResult.width;
      const landsOnLeftIndent = tabResult.alignment === "start" && tabLeftIndentPx > 0 && Math.abs(currentX + tabWidth - tabLeftIndentPx) <= RIGHT_EDGE_EPSILON_PX;
      const followingContentEndsOnLine = options?.isLastLine === true || runsForLine.slice(i + 1).some((next) => isTabRun(next) || isLineBreakRun(next));
      const preservesAuthoredStop = preservesAuthoredEndStop || activeContentRightEdge !== undefined && tabResult.explicit === true && followingContentEndsOnLine && authoredEndpoint <= activeContentRightEdge + RIGHT_EDGE_EPSILON_PX;
      if (!preservesAuthoredStop && !landsOnLeftIndent && i > 0 && i === runsForLine.length - 1 && options?.isLastLine !== true && lineRightEdgeX !== undefined && defaultTabStopPastLineEnd(tabResult, currentX + tabWidth, lineRightEdgeX)) {
        tabWidth = 0;
      } else if (!preservesAuthoredStop && !landsOnLeftIndent && lineRightEdgeX !== undefined && canClampTabToRightEdge(tabResult.alignment, i > 0, runsForLine.slice(0, i).some(isTabRun), options?.isLastLine === true) && currentX + tabWidth + followingWidthForCheck > lineRightEdgeX) {
        tabWidth = Math.max(1, lineRightEdgeX - currentX - followingWidthForCheck);
      }
      const tabEl = renderTabRun(run, doc, tabWidth, tabResult.leader);
      lineEl.append(tabEl);
      currentX += tabWidth;
    } else if (isTextRun(run)) {
      const runEl = renderLineTextRun(run);
      lineEl.append(...withJoiners(runEl, run));
      if (isCollapsedLineEdgeSpaceRun(run)) {
        continue;
      }
      if (!measureText) {
        continue;
      }
      const fontSize = run.fontSize || 11;
      const fontFamily = run.fontFamily || DEFAULT_FONT_FAMILY;
      const measuredWidth = measureText(run.allCaps ? run.text.toLocaleUpperCase() : run.text, fontSize, fontFamily, runMeasureStyle(run));
      const runContractionPx = runVisualSpaceContraction({
        text: run.text,
        ...run.horizontalScale !== undefined ? { horizontalScale: run.horizontalScale } : {},
        ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
      });
      currentX += reserveScaledAdvance({
        element: runEl,
        unscaledWidth: measuredWidth,
        ...run.horizontalScale !== undefined ? { horizontalScale: run.horizontalScale } : {},
        ...runContractionPx === 0 ? {} : { visualSpaceContractionPx: runContractionPx }
      });
      currentX += trailingAutomaticSpacingOf(run);
    } else if (isImageRun(run)) {
      if (isFloatingImageRun(run)) {
        continue;
      }
      const imageKey = getInlineImageRunKey(run);
      if (options?.renderedInlineImageKeys?.has(imageKey)) {
        continue;
      }
      options?.renderedInlineImageKeys?.add(imageKey);
      lineEl.append(renderLineImage(run));
      if (run.displayMode !== "block" && run.wrapType !== "topAndBottom") {
        currentX += inlineImageBoundingBox(run).width;
      }
    } else if (isLineBreakRun(run)) {
      const runEl = renderLineBreakRun(run, doc);
      lineEl.append(runEl);
    } else if (isFieldRun(run) && options?.context) {
      const runEl = renderFieldRun(run, doc, {
        context: options.context,
        ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
      });
      lineEl.append(runEl);
      if (!measureText) {
        continue;
      }
      const fieldText = resolveFieldText(run, options.context);
      const fontSize = run.fontSize || 11;
      const fontFamily = run.fontFamily || DEFAULT_FONT_FAMILY;
      const measuredWidth = run.resultShape === "checkbox" ? checkboxSide(runToFontStyle(run)) : measureText(run.allCaps ? fieldText.toLocaleUpperCase() : fieldText, fontSize, fontFamily, runMeasureStyle(run));
      const runContractionPx = runVisualSpaceContraction({
        text: fieldText,
        ...run.horizontalScale !== undefined ? { horizontalScale: run.horizontalScale } : {},
        ...visualSpaceContractionPx !== undefined ? { visualSpaceContractionPx } : {}
      });
      currentX += reserveScaledAdvance({
        element: runEl,
        unscaledWidth: measuredWidth,
        ...run.horizontalScale !== undefined ? { horizontalScale: run.horizontalScale } : {},
        ...runContractionPx === 0 ? {} : { visualSpaceContractionPx: runContractionPx }
      });
    } else if (isMathRun(run)) {
      const runEl = renderMathRun(run, doc);
      lineEl.append(runEl);
      if (!measureText) {
        continue;
      }
      currentX += reserveScaledAdvance({
        element: runEl,
        unscaledWidth: mathMetricsForPaint(run, measureText).naturalWidth,
        ...run.horizontalScale !== undefined ? { horizontalScale: run.horizontalScale } : {}
      });
    } else {
      const runEl = renderRun({
        run,
        doc,
        ...options?.context === undefined ? {} : { context: options.context },
        sizing: inlinePictureSizingForParagraph(block, options?.context),
        imageLeft: imageLeftAtCurrentX()
      });
      lineEl.append(runEl);
    }
  }
  if (line.discretionaryHyphen) {
    const sourceRun = block.runs[line.discretionaryHyphen.runIndex];
    if (sourceRun && isTextRun(sourceRun)) {
      const hyphenRun = { ...sourceRun, text: "-" };
      Reflect.deleteProperty(hyphenRun, "pmStart");
      Reflect.deleteProperty(hyphenRun, "pmEnd");
      const hyphenEl = renderTextRun(hyphenRun, doc);
      hyphenEl.dataset["discretionaryHyphen"] = "true";
      lineEl.append(hyphenEl);
    }
  }
  const inFlowRuns = runsForLine.filter((run) => !(isImageRun(run) && isFloatingImageRun(run)));
  const blankBreakRun = inFlowRuns.length > 0 && inFlowRuns.every(isLineBreakRun) ? inFlowRuns.find(isLineBreakRun) : undefined;
  if (blankBreakRun?.pmStart !== undefined) {
    const marker = doc.createElement("span");
    marker.className = PARAGRAPH_CLASS_NAMES.run;
    applyPmPositions(marker, blankBreakRun.pmStart, blankBreakRun.pmStart);
    marker.textContent = "​";
    lineEl.prepend(marker);
  }
  if (line.characterFillBand && runsForLine.some((run) => (isTextRun(run) || isFieldRun(run)) && (run.highlight || run.shading) && !run.commentIds?.length))
    scheduleCharacterFillBand(lineEl, line.characterFillBand, PARAGRAPH_CLASS_NAMES.text);
  return lineEl;
}
var paragraphHasTrackedChanges = (block) => block.reviewIndicator === "change-bar" || block.attrs?.listMarkerRevision !== undefined || block.attrs?.formattingRevision === true || block.runs.some((run) => run.kind !== "lineBreak" && (run.isInsertion === true || run.isDeletion === true));
function renderParagraphFragment(fragment, block, measure, context, options = {}) {
  const doc = options.document ?? document;
  const renderContext = getParagraphFrame(block) === undefined ? context : {
    ...context,
    inlinePictureSizing: "textColumnFit",
    inlinePictureViewport: {
      left: fragment.x,
      right: fragment.x + fragment.width
    },
    inlinePictureOriginX: fragment.x
  };
  const fragmentEl = doc.createElement("div");
  fragmentEl.className = PARAGRAPH_CLASS_NAMES.fragment;
  fragmentEl.style.position = "relative";
  fragmentEl.dataset["blockId"] = String(fragment.blockId);
  if (block.paraId) {
    fragmentEl.dataset["paraId"] = block.paraId;
  }
  fragmentEl.dataset["fromLine"] = String(fragment.fromLine);
  fragmentEl.dataset["toLine"] = String(fragment.toLine);
  if (paragraphHasTrackedChanges(block)) {
    fragmentEl.dataset["trackedChanges"] = "true";
  }
  applyPmPositions(fragmentEl, fragment.pmStart, fragment.pmEnd);
  applySdtDataAttrs(fragmentEl, fragment.sdtGroups);
  if (fragment.continuesFromPrev) {
    fragmentEl.dataset["continuesFromPrev"] = "true";
  }
  if (fragment.continuesOnNext) {
    fragmentEl.dataset["continuesOnNext"] = "true";
  }
  const lines = measure.lines.slice(fragment.fromLine, fragment.toLine);
  const inlineLayout = resolvePhysicalParagraphInlineLayout(block);
  const { alignment, indentLeft, indentRight, isRtl } = inlineLayout;
  if (block.attrs?.styleId) {
    fragmentEl.dataset["styleId"] = block.attrs.styleId;
  }
  if (isRtl) {
    fragmentEl.dir = "rtl";
  }
  let fragmentAlignment = alignment;
  if (alignment === "justify") {
    fragmentAlignment = isRtl ? "right" : "left";
  }
  fragmentEl.style.textAlign = fragmentAlignment;
  const indent = block.attrs?.indent;
  const allBorders = block.attrs?.borders;
  if (allBorders) {
    fragmentEl.style.boxSizing = "border-box";
    const borderToCss = (border) => borderStrokeToCss(border);
    const groupedWithPrev = options.prevParagraph ? paragraphsFormBorderGroup(options.prevParagraph.block, block) : bordersFormGroup(options.prevBorders, allBorders);
    const groupedWithNext = options.nextParagraph ? paragraphsFormBorderGroup(block, options.nextParagraph.block) : bordersFormGroup(allBorders, options.nextBorders);
    const borders = fragmentBorderEdges(fragment, allBorders);
    const renderedTopBorder = groupedWithPrev ? borders.between : borders.top;
    const renderedBottomBorder = !groupedWithNext ? borders.bottom : undefined;
    const borderBox = doc.createElement("div");
    borderBox.className = "layout-paragraph-border";
    borderBox.style.position = "absolute";
    borderBox.style.pointerEvents = "none";
    borderBox.style.boxSizing = "border-box";
    const horizontalOutsets = resolveParagraphBorderHorizontalOutsets(borders, renderedTopBorder !== undefined || renderedBottomBorder !== undefined);
    const boxEdges = resolveParagraphBoxEdges(block);
    const verticalOffsets = resolveParagraphBorderVerticalOffsets({
      block,
      borders,
      groupedWithPrev,
      groupedWithNext,
      ...options.prevParagraph === undefined ? {} : { prevParagraph: options.prevParagraph },
      ...options.nextParagraph === undefined ? {} : { nextParagraph: options.nextParagraph }
    });
    borderBox.style.left = `${boxEdges.leftPx - horizontalOutsets.left}px`;
    borderBox.style.right = `${boxEdges.rightPx - horizontalOutsets.right}px`;
    borderBox.style.top = `${verticalOffsets.topOffsetPx}px`;
    borderBox.style.bottom = `${-verticalOffsets.bottomExtendPx}px`;
    if (renderedTopBorder) {
      borderBox.style.borderTop = borderToCss(renderedTopBorder);
    }
    if (renderedBottomBorder) {
      borderBox.style.borderBottom = borderToCss(renderedBottomBorder);
    }
    if (borders.left) {
      borderBox.style.borderLeft = borderToCss(borders.left);
    }
    if (borders.right) {
      borderBox.style.borderRight = borderToCss(borders.right);
    }
    const hasBorder = renderedTopBorder || renderedBottomBorder || borders.left || borders.right;
    if (hasBorder) {
      fragmentEl.style.position = "relative";
      fragmentEl.append(borderBox);
    }
    if (borders.bar) {
      const barEl = doc.createElement("div");
      barEl.style.position = "absolute";
      barEl.style.left = "-8px";
      barEl.style.top = "0";
      barEl.style.bottom = "0";
      barEl.style.borderLeft = borderToCss(borders.bar);
      fragmentEl.style.position = "relative";
      fragmentEl.append(barEl);
    }
  }
  if (block.attrs?.shading) {
    setAuthoredBackgroundColor(fragmentEl.style, block.attrs.shading);
    const automaticTextColor = getAutomaticTextColorForBackground(block.attrs.shading);
    if (automaticTextColor) {
      setAuthoredTextColor(fragmentEl.style, automaticTextColor);
    }
    if (!options.leadingSpacingIncludedInFragment) {
      const shadingGapTopPx = resolveParagraphShadingGapTopPx({
        block,
        ...options.prevParagraph === undefined ? {} : { prevParagraph: options.prevParagraph }
      });
      if (shadingGapTopPx > 0) {
        const shadingGapEl = doc.createElement("div");
        shadingGapEl.className = "layout-paragraph-shading-gap";
        shadingGapEl.style.position = "absolute";
        shadingGapEl.style.pointerEvents = "none";
        shadingGapEl.style.left = "0";
        shadingGapEl.style.right = "0";
        shadingGapEl.style.top = `${-shadingGapTopPx}px`;
        shadingGapEl.style.height = `${shadingGapTopPx}px`;
        setAuthoredBackgroundColor(shadingGapEl.style, block.attrs.shading);
        fragmentEl.prepend(shadingGapEl);
      }
    }
  }
  const availableWidth = fragment.width - indentLeft - indentRight;
  const finalLineStretches = justifiedFinalLineStretches(block);
  const totalLines = measure.lines.length;
  let firstLineIndentPx = 0;
  if (indent?.hanging && indent.hanging > 0) {
    firstLineIndentPx = -indent.hanging;
  } else if (indent?.firstLine && indent.firstLine > 0) {
    firstLineIndentPx = indent.firstLine;
  }
  let _cumulativeLineY = 0;
  const renderedInlineImageKeys = options.renderedInlineImageKeys ?? new Set;
  const leftToRightDisplayedUrlHyperlinks = isRtl ? collectLeftToRightDisplayedUrlHyperlinks(block.runs) : undefined;
  for (let i = 0;i < lines.length; i++) {
    const line = lines[i];
    const lineIndex = fragment.fromLine + i;
    const isLastLine = lineIndex === totalLines - 1;
    const isFirstLine = lineIndex === 0 && !fragment.continuesFromPrev;
    const lineLeftOffset = line.leftOffset ?? 0;
    const lineRightOffset = line.rightOffset ?? 0;
    const lineAvailableWidth = availableWidth;
    const lineGeometry = resolveParagraphLineGeometryForBlock({
      fragment,
      block,
      line,
      lineTopYPx: fragment.y + _cumulativeLineY + (line.floatSkipBefore ?? 0),
      isFirstLine
    });
    const lineEl = renderLine(block, line, lineGeometry.alignment, doc, {
      availableWidth: lineAvailableWidth - lineLeftOffset - lineRightOffset,
      isLastLine,
      isFirstLine,
      finalLineStretches,
      ...block.attrs?.tabs !== undefined ? { tabStops: block.attrs.tabs } : {},
      leftIndentPx: indentLeft,
      tabLeftIndentPx: indent?.left ?? 0,
      firstLineIndentPx: isFirstLine ? firstLineIndentPx : 0,
      isRtl,
      ...inlineLayout.explicitAlignment === undefined ? {} : { explicitAlignment: inlineLayout.explicitAlignment },
      contentWidthPx: fragment.width,
      context: renderContext,
      imageOriginX: renderContext.inlinePictureOriginX ?? fragment.x,
      inlineImageLineStartX: (renderContext.inlinePictureOriginX ?? fragment.x) + lineGeometry.paintStartXPx - fragment.x,
      floatingMargins: {
        leftMargin: lineLeftOffset,
        rightMargin: lineRightOffset
      },
      renderedInlineImageKeys,
      ...leftToRightDisplayedUrlHyperlinks === undefined ? {} : { leftToRightDisplayedUrlHyperlinks },
      lineRightEdgePx: fragment.width - indentRight - lineRightOffset
    });
    const isFlexLine = lineEl.dataset["flexLine"] === "true";
    const lineMarginLeft = Math.min(indentLeft, 0) + lineLeftOffset;
    const lineMarginRight = Math.min(indentRight, 0) + lineRightOffset;
    if (lineMarginLeft !== 0 || lineRightOffset > 0 || indentLeft < 0 || indentRight < 0) {
      lineEl.style.marginLeft = `${lineMarginLeft}px`;
      if (lineMarginRight !== 0) {
        lineEl.style.marginRight = `${lineMarginRight}px`;
      }
      const constrainedWidth = lineAvailableWidth - lineLeftOffset - lineRightOffset;
      if (constrainedWidth > 0) {
        lineEl.style.width = `${constrainedWidth}px`;
      }
    }
    _cumulativeLineY += line.lineHeight;
    if (line.floatSkipBefore !== undefined && line.floatSkipBefore > 0) {
      lineEl.style.marginTop = `${line.floatSkipBefore}px`;
      _cumulativeLineY += line.floatSkipBefore;
    }
    const hasHanging = indent?.hanging && indent.hanging > 0;
    const hasFirstLine = indent?.firstLine && indent.firstLine > 0;
    if (isFirstLine) {
      if (indentLeft > 0) {
        lineEl.style.paddingLeft = `${indentLeft}px`;
      }
      if (hasHanging && !isFlexLine) {
        lineEl.style.textIndent = `-${indent.hanging ?? 0}px`;
      } else if (hasFirstLine && !isFlexLine) {
        lineEl.style.textIndent = `${indent.firstLine ?? 0}px`;
      }
    } else if (indentLeft > 0) {
      lineEl.style.paddingLeft = `${indentLeft}px`;
    }
    if (indentRight > 0) {
      lineEl.style.paddingRight = `${indentRight}px`;
    }
    if (isFirstLine && block.attrs?.listMarker != null && !block.attrs.listMarkerHidden) {
      const hanging = indent?.hanging ?? 0;
      const firstLine = indent?.firstLine ?? 0;
      const markerPhysicalStart = isRtl ? "right" : "left";
      const markerIndent = markerPhysicalStart === "right" ? indentRight : indentLeft;
      const markerStart = hanging > 0 ? markerIndent - hanging : markerIndent + firstLine;
      const logicalMarkerVisualOffset = getListMarkerVisualOffset(block);
      if (markerPhysicalStart === "right") {
        lineEl.style.paddingRight = `${Math.max(0, markerStart)}px`;
      } else {
        lineEl.style.paddingLeft = `${Math.max(0, markerStart)}px`;
      }
      lineEl.style.textIndent = "0";
      const marker = renderListMarker({
        marker: block.attrs.listMarker,
        inlineWidth: getListMarkerInlineWidth(block),
        visualOffset: markerPhysicalStart === "right" ? -logicalMarkerVisualOffset : logicalMarkerVisualOffset,
        doc,
        formatting: resolveListMarkerFont(block),
        ...block.attrs.listMarkerRevision === undefined ? {} : { revision: block.attrs.listMarkerRevision },
        ...block.attrs.listMarkerSecondSlotOffsetTwips === undefined ? {} : {
          secondSlotOffsetTwips: block.attrs.listMarkerSecondSlotOffsetTwips
        },
        physicalStart: markerPhysicalStart
      });
      const markerLineMargin = markerPhysicalStart === "right" ? Math.min(indentRight, 0) : Math.min(indentLeft, 0);
      const markerMarginLeft = markerStart - markerLineMargin;
      if (markerMarginLeft < 0) {
        if (markerPhysicalStart === "right") {
          marker.style.marginRight = `${markerMarginLeft}px`;
        } else {
          marker.style.marginLeft = `${markerMarginLeft}px`;
        }
      }
      lineEl.prepend(marker);
    }
    fragmentEl.append(lineEl);
  }
  return fragmentEl;
}
function renderListMarker({
  marker,
  inlineWidth,
  visualOffset,
  doc,
  formatting,
  revision,
  secondSlotOffsetTwips,
  physicalStart
}) {
  const span = doc.createElement("span");
  span.className = "layout-list-marker";
  span.style.display = "inline-block";
  span.style.fontFamily = resolveFontFamily(formatting.fontFamily, {
    alternateFontName: formatting.alternateFontFamily,
    embeddedFontFamilyMap: formatting.embeddedFontFamilyMap,
    documentFontFacts: formatting.documentFontFacts
  }).cssFallback;
  if (formatting.fontSize) {
    span.style.fontSize = `${formatting.fontSize * 96 / 72}px`;
  }
  if (formatting.bold !== undefined) {
    span.style.fontWeight = formatting.bold ? DOCX_BOLD_FONT_WEIGHT : "normal";
  }
  if (formatting.italic !== undefined) {
    span.style.fontStyle = formatting.italic ? "italic" : "normal";
  }
  if (formatting.rtl !== undefined) {
    span.dir = formatting.rtl ? "rtl" : "ltr";
  }
  const appendMarkerText = (container, text) => {
    if (!hasDistinctHAnsiFont(formatting)) {
      container.textContent = text;
      return;
    }
    for (const segment of segmentByScript(text, { hasHAnsiFont: true })) {
      const part = doc.createElement("span");
      if (segment.script === SCRIPT_CLASS.hAnsi) {
        part.style.fontFamily = resolveFontFamily(formatting.hAnsiFontFamily ?? formatting.fontFamily, {
          alternateFontName: formatting.hAnsiAlternateFontFamily,
          embeddedFontFamilyMap: formatting.embeddedFontFamilyMap
        }).cssFallback;
      }
      part.textContent = segment.text;
      container.append(part);
    }
  };
  const markerColor = revision ? undefined : getRenderableListMarkerColor(formatting.color);
  if (markerColor) {
    setAuthoredTextColor(span.style, markerColor);
  }
  span.style.textAlign = physicalStart;
  span.style.textAlignLast = physicalStart;
  span.style.boxSizing = "border-box";
  span.style.width = `${inlineWidth}px`;
  if (visualOffset !== 0) {
    span.style.transform = `translateX(${visualOffset}px)`;
  }
  if (revision) {
    const authorIdx = getAuthorColorIdx(revision.author ?? "");
    const authorColor = AUTHOR_COLORS[authorIdx];
    span.style.color = authorColor;
    span.style.textDecorationColor = authorColor;
    span.dataset["tcAuthorIdx"] = String(authorIdx);
    if (revision.author) {
      span.dataset["changeAuthor"] = revision.author;
    }
    if (revision.date) {
      span.dataset["changeDate"] = revision.date;
    }
    if (revision.revisionId !== undefined) {
      span.dataset["revisionId"] = String(revision.revisionId);
    }
    const titleParts = [
      revision.author,
      revision.date ? new Date(revision.date).toLocaleDateString() : ""
    ].filter(Boolean);
    if (revision.kind === "ins") {
      span.classList.add("docx-insertion");
      span.style.textDecorationLine = "underline";
      if (titleParts.length > 0) {
        span.title = `Inserted: ${titleParts.join(", ")}`;
      }
    } else {
      span.classList.add("docx-deletion");
      span.style.textDecorationLine = "line-through";
      if (titleParts.length > 0) {
        span.title = `Deleted: ${titleParts.join(", ")}`;
      }
    }
  }
  const tabIdx = marker.indexOf("\t");
  if (tabIdx !== -1 && secondSlotOffsetTwips !== undefined) {
    const firstSlot = doc.createElement("span");
    appendMarkerText(firstSlot, marker.slice(0, tabIdx));
    firstSlot.style.display = "inline-block";
    const secondSlot = doc.createElement("span");
    appendMarkerText(secondSlot, marker.slice(tabIdx + 1));
    secondSlot.style.display = "inline-block";
    span.style.position = "relative";
    secondSlot.style.position = "absolute";
    if (physicalStart === "right") {
      secondSlot.style.right = `${secondSlotOffsetTwips / 15}px`;
    } else {
      secondSlot.style.left = `${secondSlotOffsetTwips / 15}px`;
    }
    secondSlot.style.top = "0";
    span.append(firstSlot, secondSlot);
    return span;
  }
  appendMarkerText(span, marker);
  return span;
}
export {
  PARAGRAPH_CLASS_NAMES,
  UNICODE_BIDI_BY_WRAPPER_CONTROL,
  getLeaderChar,
  getRenderableListMarkerColor,
  getRenderableTextColor,
  paragraphHasTrackedChanges,
  planJustifiedLineSpaces,
  renderLine,
  renderParagraphFragment,
  sliceRunsForLine,
  splitCollapsibleLineEdgeSpaces,
  splitTextRunsByEastAsia,
  startsAfterSoftWrap,
  takesJustifiedSlack
};
