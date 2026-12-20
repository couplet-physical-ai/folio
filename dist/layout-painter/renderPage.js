// src/layout-painter/renderPage.ts
import { panic } from "better-result";
import { statesNoBorder } from "@stll/docx-core/model";
import { releaseDisplayPageResources } from "../display-list/pageResourceOwnership.js";
import {
  layoutPageFieldContext,
  pageFieldsOf
} from "../fields/paintedFieldText.js";
import {
  documentFontFactsCacheIdentity
} from "../fonts/documentFontFacts.js";
import { embeddedFontFingerprint } from "../fonts/embeddedFontFingerprint.js";
import { resolveFloatingTableWrapMargins } from "../layout-engine/measure/floatingTablePosition.js";
import {
  headerFooterSpaceBefore,
  isPositionedHeaderFooterTextBoxBlock,
  resolveHeaderFooterFloatingTablePosition,
  resolveHeaderFooterFloatLeft,
  resolveHeaderFooterFloatTop,
  resolveHeaderFooterIntrinsicFrameHorizontalPosition,
  resolveHeaderFooterTextBoxPosition
} from "../layout-engine/measure/headerFooterPlacement.js";
import {
  measuredFieldValues,
  measureParagraph,
  rectsToFloatingZones
} from "../layout-engine/measure/index.js";
import { DEFAULT_FONT_FAMILY } from "../layout-engine/measure/measureHelpers.js";
import { MIN_WRAP_SEGMENT_WIDTH } from "../layout-engine/measure/measureParagraph.js";
import {
  fragmentMeasureSignature,
  measureSignature
} from "../layout-engine/measure/measureSignature.js";
import { hasSettledRaisedTableWrap } from "../layout-engine/measure/raisedTableWrap.js";
import { noteSpaceBefore } from "../layout-engine/measure/storyParagraphSpacing.js";
import { resolveTableInlineOffset } from "../layout-engine/measure/tableInlinePlacement.js";
import { tableCellKeepsNoWrap } from "../layout-engine/measure/tableNoWrapWidths.js";
import {
  DEFAULT_FOOTNOTE_SEPARATOR_BAND,
  floatingTextBoxReservesBand,
  floatingTextBoxWrapsText,
  FOOTNOTE_ENTRY_MARGIN_BOTTOM,
  FOOTNOTE_FALLBACK_LINE_HEIGHT,
  footnoteSeparatorBandOf,
  isFloatingTextBoxBlock,
  NOTE_SEPARATOR_RULE_THICKNESS,
  NOTE_SEPARATOR_WIDTH_FRACTION,
  stripFlowBlockPmAnchors
} from "../layout-engine/types.js";
import { getEditorScrollRoot } from "../paged-layout/editorScrollRoot.js";
import { LAYOUT_IMAGE_CLASSES } from "../render-dom/imageClassNames.js";
import { cssBorderStyle } from "../utils/borderCss.js";
import { resolveFontFamily } from "../utils/fontResolver.js";
import { borderToStyle } from "../utils/formatToStyle.js";
import { normalizeHorizontalScalePercent } from "../utils/horizontalScale.js";
import {
  shiftPaintedPositions,
  writePaintedRange
} from "../utils/paintedPositions.js";
import {
  adjacentParagraphNeighbor
} from "../utils/paragraphGrouping.js";
import {
  pageHorizontalColumns,
  paragraphInlinePictureViewport
} from "../utils/paragraphInlineLayout.js";
import { applySanitizedImageSrc } from "../utils/sanitizeImageSrc.js";
import { eighthsToPixels, pointsToPixels } from "../utils/units.js";
import {
  resolveAnchoredImagePosition as resolveAnchoredImagePositionShared
} from "./anchoredImagePosition.js";
import { appendPageLayers, insertPageLayer } from "./pagePaintLayers.js";
import { applyPageShellStyles } from "./pageShellStyles.js";
import { paintedImageSource } from "./previewSvg.js";
import { reconcileRenderedContent } from "./reconcileRenderedContent.js";
import { renderFragment } from "./renderFragment.js";
import {
  applyImageVisualAttrs,
  hasImageVisualAttrs,
  renderImageFragment
} from "./renderImage.js";
import {
  PARAGRAPH_CLASS_NAMES,
  renderParagraphFragment
} from "./renderParagraph.js";
import { renderNestedTable, renderTableFragment } from "./renderTable.js";
import { renderTextBoxFragment } from "./renderTextBox.js";
import {
  isFloatingImageRun,
  isTextWrappingFloatingImageRun
} from "./renderUtils.js";
import { emuToPixels, isFloatingImageRun as isFloatingImageRun2 } from "./renderUtils.js";
import { renderWatermarkLayer } from "./renderWatermark.js";
var floatingTableReservesBand = ({
  contentX,
  tableWidth,
  contentWidth,
  distLeft,
  distRight
}) => {
  const leftClearance = Math.max(0, contentX - distLeft);
  const rightClearance = Math.max(0, contentWidth - contentX - tableWidth - distRight);
  return Math.max(leftClearance, rightClearance) < MIN_WRAP_SEGMENT_WIDTH;
};
var PAGE_CLASS_NAMES = {
  page: "layout-page",
  content: "layout-page-content",
  header: "layout-page-header",
  footer: "layout-page-footer"
};
var HEADER_FOOTER_RULE_CLIP_MARGIN = pointsToPixels(1.5);
var DEFAULT_MARGIN_GUIDE_COLOR = "#c0c0c0";
var getDefaultPageFontFamily = () => resolveFontFamily(DEFAULT_FONT_FAMILY).cssFallback;
var windowOfNote = (windows, noteId) => windows?.find((candidate) => candidate.noteId === noteId);
function applyPageStyles(element, width, height, options) {
  applyPageShellStyles(element, width, height, options);
}
function pageBorderShouldRender(pageNumber, display) {
  switch (display ?? "allPages") {
    case "firstPage":
      return pageNumber === 1;
    case "notFirstPage":
      return pageNumber !== 1;
    case "allPages":
      return true;
  }
}
function pageBorderSpacePx(border) {
  return border?.space !== undefined ? pointsToPixels(border.space) : 0;
}
function pageBorderWidthPx(border) {
  if (!border || statesNoBorder(border.style)) {
    return 0;
  }
  const widthPx = border.size !== undefined && border.size !== 0 ? eighthsToPixels(border.size) : 1;
  const floored = Math.max(1, widthPx);
  return cssBorderStyle(border.style) === "double" ? Math.max(3, floored) : floored;
}
function applyPageBorderSide(element, border, side, theme) {
  if (!border || statesNoBorder(border.style)) {
    return;
  }
  const styles = borderToStyle(border, side, theme);
  for (const [key, value] of Object.entries(styles)) {
    element.style[key] = String(value);
  }
  const styleKey = `border${side}Style`;
  const widthKey = `border${side}Width`;
  const styleValue = element.style[styleKey];
  if (styleValue === "double") {
    const widthValue = Number.parseFloat(element.style[widthKey] ?? "");
    if (!Number.isFinite(widthValue) || widthValue < 3) {
      element.style[widthKey] = "3px";
    }
  }
}
function renderPageBorderOverlay(page, options, doc) {
  const pb = options.pageBorders;
  if (!pb || !pageBorderShouldRender(page.number, pb.display)) {
    return null;
  }
  const hasBorder = [pb.top, pb.bottom, pb.left, pb.right].some((border) => border !== undefined && !statesNoBorder(border.style));
  if (!hasBorder) {
    return null;
  }
  const offsetFrom = pb.offsetFrom ?? "text";
  const topOffset = pageBorderSpacePx(pb.top);
  const rightOffset = pageBorderSpacePx(pb.right);
  const bottomOffset = pageBorderSpacePx(pb.bottom);
  const leftOffset = pageBorderSpacePx(pb.left);
  const overlay = doc.createElement("div");
  overlay.className = "layout-page-border";
  overlay.style.position = "absolute";
  overlay.style.pointerEvents = "none";
  overlay.style.boxSizing = "border-box";
  overlay.style.zIndex = pb.zOrder === "back" ? "0" : "20";
  if (offsetFrom === "page") {
    overlay.style.top = `${topOffset}px`;
    overlay.style.right = `${rightOffset}px`;
    overlay.style.bottom = `${bottomOffset}px`;
    overlay.style.left = `${leftOffset}px`;
  } else {
    const topWidth = pageBorderWidthPx(pb.top);
    const rightWidth = pageBorderWidthPx(pb.right);
    const bottomWidth = pageBorderWidthPx(pb.bottom);
    const leftWidth = pageBorderWidthPx(pb.left);
    overlay.style.top = `${Math.max(0, page.margins.top - topOffset - topWidth)}px`;
    overlay.style.right = `${Math.max(0, page.margins.right - rightOffset - rightWidth)}px`;
    overlay.style.bottom = `${Math.max(0, page.margins.bottom - bottomOffset - bottomWidth)}px`;
    overlay.style.left = `${Math.max(0, page.margins.left - leftOffset - leftWidth)}px`;
  }
  applyPageBorderSide(overlay, pb.top, "Top", options.theme);
  applyPageBorderSide(overlay, pb.bottom, "Bottom", options.theme);
  applyPageBorderSide(overlay, pb.left, "Left", options.theme);
  applyPageBorderSide(overlay, pb.right, "Right", options.theme);
  return overlay;
}
function renderPageMarginGuideOverlay(page, options, doc) {
  if (options.showMarginGuides !== true) {
    return null;
  }
  const overlay = doc.createElement("div");
  overlay.className = "layout-page-margin-guide";
  overlay.style.position = "absolute";
  overlay.style.top = `${page.margins.top}px`;
  overlay.style.right = `${page.margins.right}px`;
  overlay.style.bottom = `${page.margins.bottom}px`;
  overlay.style.left = `${page.margins.left}px`;
  overlay.style.boxSizing = "border-box";
  overlay.style.border = `1px dashed ${options.marginGuideColor ?? DEFAULT_MARGIN_GUIDE_COLOR}`;
  overlay.style.pointerEvents = "none";
  overlay.style.zIndex = "19";
  return overlay;
}
function syncPageMarginGuideOverlay(pageEl, page, options, doc) {
  for (const stale of Array.from(pageEl.querySelectorAll(":scope > .layout-page-margin-guide"))) {
    releaseDisplayPageResources(stale);
    stale.remove();
  }
  const overlay = renderPageMarginGuideOverlay(page, options, doc);
  if (overlay) {
    pageEl.append(overlay);
  }
}
function syncPageBorderOverlay(pageEl, page, options, doc) {
  for (const stale of Array.from(pageEl.querySelectorAll(":scope > .layout-page-border"))) {
    releaseDisplayPageResources(stale);
    stale.remove();
  }
  const overlay = renderPageBorderOverlay(page, options, doc);
  if (!overlay) {
    return;
  }
  insertPageLayer(pageEl, options.pageBorders?.zOrder === "back" ? "backBorder" : "frontBorder", overlay);
}
function syncPageWatermarkOverlay(pageEl, page, options, doc) {
  for (const stale of Array.from(pageEl.querySelectorAll(":scope > .layout-page-watermark"))) {
    releaseDisplayPageResources(stale);
    stale.remove();
  }
  const watermark = options.watermark;
  if (!watermark) {
    return;
  }
  const overlay = renderWatermarkLayer(watermark, page, doc, {
    ...options.watermarkImageSrc !== undefined ? { imageSrc: options.watermarkImageSrc } : {},
    ...options.embeddedFontFamilyMap ? { embeddedFontFamilyMap: options.embeddedFontFamilyMap } : {},
    ...options.documentFontFacts ? { documentFontFacts: options.documentFontFacts } : {}
  });
  if (!overlay) {
    return;
  }
  insertPageLayer(pageEl, "watermark", overlay);
}
function floatingZonesForFragment(pageWideZones, scopedZones, fragmentIndex) {
  if (scopedZones.length === 0) {
    return pageWideZones;
  }
  let activeZones;
  for (const scopedZone of scopedZones) {
    if (scopedZone.startsAtFragmentIndex > fragmentIndex) {
      continue;
    }
    activeZones ??= [...pageWideZones];
    activeZones.push(scopedZone.zone);
  }
  return activeZones ?? pageWideZones;
}
function applyContentAreaStyles(element, page) {
  const margins = page.margins;
  element.style.position = "absolute";
  element.style.top = `${margins.top}px`;
  element.style.left = `${margins.left}px`;
  element.style.right = `${margins.right}px`;
  element.style.bottom = `${margins.bottom}px`;
  element.style.overflow = "visible";
}
function applyHeaderFooterFloatHorizontalPosition(img, floatImg, layout) {
  img.style.left = resolveHeaderFooterFloatLeft(floatImg.width, floatImg.position.horizontal, layout);
}
function applyFragmentStyles(element, fragment, margins) {
  element.style.position = "absolute";
  element.style.left = `${fragment.x - margins.left}px`;
  element.style.top = `${fragment.y - margins.top}px`;
  element.style.width = `${fragment.width}px`;
  if ("height" in fragment) {
    element.style.height = `${fragment.height}px`;
  }
}
function resolveAnchoredImagePosition(imgRun, fragmentY, geometry) {
  return resolveAnchoredImagePositionShared(imgRun, fragmentY, geometry);
}
function extractFloatingImagesFromParagraph(block, fragmentY, geometry) {
  const floatingImages = [];
  for (const run of block.runs) {
    if (run.kind !== "image") {
      continue;
    }
    const imgRun = run;
    if (!isFloatingImageRun(imgRun)) {
      continue;
    }
    const distTop = imgRun.distTop ?? 0;
    const distBottom = imgRun.distBottom ?? 0;
    const distLeft = imgRun.distLeft ?? 12;
    const distRight = imgRun.distRight ?? 12;
    const { x, y, side } = resolveAnchoredImagePosition(imgRun, fragmentY, geometry);
    let wrapText;
    if (imgRun.cssFloat === "left") {
      wrapText = "right";
    } else if (imgRun.cssFloat === "right") {
      wrapText = "left";
    }
    floatingImages.push({
      src: imgRun.src,
      ...imgRun.preview ? { preview: imgRun.preview } : {},
      width: imgRun.width,
      height: imgRun.height,
      ...imgRun.alt !== undefined ? { alt: imgRun.alt } : {},
      ...imgRun.transform !== undefined ? { transform: imgRun.transform } : {},
      ...imgRun.opacity != null ? { opacity: imgRun.opacity } : {},
      ...imgRun.brightness != null ? { brightness: imgRun.brightness } : {},
      ...imgRun.contrast != null ? { contrast: imgRun.contrast } : {},
      side,
      x,
      y,
      distTop,
      distBottom,
      distLeft,
      distRight,
      ...imgRun.pmStart !== undefined ? { pmStart: imgRun.pmStart } : {},
      ...imgRun.pmEnd !== undefined ? { pmEnd: imgRun.pmEnd } : {},
      ...wrapText !== undefined ? { wrapText } : {},
      ...imgRun.wrapType !== undefined ? { wrapType: imgRun.wrapType } : {},
      affectsTextWrap: isTextWrappingFloatingImageRun(imgRun),
      behindDoc: imgRun.wrapType === "behind"
    });
  }
  return floatingImages;
}
function renderFloatingImagesLayer(floatingImages, doc, layerMode = "front") {
  const layer = doc.createElement("div");
  layer.className = layerMode === "behind" ? "layout-floating-images-layer layout-floating-images-layer-behind" : "layout-floating-images-layer";
  layer.style.position = "absolute";
  layer.style.top = "0";
  layer.style.left = "0";
  layer.style.right = "0";
  layer.style.bottom = "0";
  layer.style.pointerEvents = "none";
  if (layerMode === "front") {
    layer.style.zIndex = "10";
  }
  for (const floatImg of floatingImages) {
    const container = doc.createElement("div");
    container.className = LAYOUT_IMAGE_CLASSES.pageFloatingImage;
    container.style.position = "absolute";
    container.style.pointerEvents = "auto";
    container.style.top = `${floatImg.y}px`;
    container.style.left = `${floatImg.x}px`;
    writePaintedRange(container, floatImg.pmStart, floatImg.pmEnd);
    const img = doc.createElement("img");
    applySanitizedImageSrc(img, paintedImageSource(floatImg));
    img.style.width = `${floatImg.width}px`;
    img.style.height = `${floatImg.height}px`;
    img.style.display = "block";
    img.style.maxWidth = "none";
    img.style.maxHeight = "none";
    if (floatImg.alt) {
      img.alt = floatImg.alt;
    }
    if (floatImg.transform) {
      img.style.transform = floatImg.transform;
    }
    if (hasImageVisualAttrs(floatImg)) {
      applyImageVisualAttrs(img, floatImg);
    }
    container.append(img);
    layer.append(container);
  }
  return layer;
}
function renderHeaderFooterContent(content, context, options, layout) {
  const doc = options.document ?? document;
  const containerEl = doc.createElement("div");
  containerEl.style.position = "relative";
  const contentWidth = context.contentWidth ?? 600;
  const floatingImages = [];
  let cursorY = 0;
  const hfContext = { ...context, positioning: "absolute" };
  const paragraphTopById = new Map;
  for (let i = 0;i < content.blocks.length; i++) {
    const block = content.blocks[i];
    const measure = content.measures[i];
    if (!block || !measure) {
      continue;
    }
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const paragraphBlock = block;
      const paragraphMeasure = measure;
      const paragraphStartY = cursorY;
      paragraphTopById.set(paragraphBlock.id, paragraphStartY);
      const inlineRuns = [];
      for (const run of paragraphBlock.runs) {
        if (run.kind === "image" && (isFloatingImageRun(run) || run.position)) {
          floatingImages.push({
            src: run.src,
            ...run.preview ? { preview: run.preview } : {},
            width: run.width,
            height: run.height,
            ...run.alt !== undefined ? { alt: run.alt } : {},
            ...run.opacity != null ? { opacity: run.opacity } : {},
            ...run.brightness != null ? { brightness: run.brightness } : {},
            ...run.contrast != null ? { contrast: run.contrast } : {},
            ...run.pmStart !== undefined ? { pmStart: run.pmStart } : {},
            ...run.pmEnd !== undefined ? { pmEnd: run.pmEnd } : {},
            paragraphY: paragraphStartY,
            behindDoc: run.wrapType === "behind",
            position: run.position ?? {}
          });
        } else {
          inlineRuns.push(run);
        }
      }
      const inlineBlock = {
        ...paragraphBlock,
        runs: inlineRuns
      };
      const syntheticFragment = {
        kind: "paragraph",
        blockId: paragraphBlock.id,
        x: 0,
        y: cursorY,
        width: contentWidth,
        height: paragraphMeasure.totalHeight,
        fromLine: 0,
        toLine: paragraphMeasure.lines.length
      };
      const fragEl = renderParagraphFragment(syntheticFragment, inlineBlock, paragraphMeasure, hfContext, { document: doc });
      const spaceBefore = headerFooterSpaceBefore(paragraphBlock, paragraphMeasure);
      fragEl.style.position = "absolute";
      fragEl.style.top = `${cursorY + spaceBefore}px`;
      fragEl.style.left = "0";
      fragEl.style.width = `${contentWidth}px`;
      containerEl.append(fragEl);
      cursorY += paragraphMeasure.totalHeight;
    } else if (block.kind === "table" && measure.kind === "table") {
      const syntheticFragment = {
        kind: "table",
        blockId: block.id,
        x: 0,
        y: cursorY,
        width: measure.totalWidth,
        height: measure.totalHeight,
        fromRow: 0,
        toRow: measure.rows.length,
        ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
        ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
      };
      const fragEl = renderTableFragment(syntheticFragment, block, measure, hfContext, {
        document: doc
      });
      if (block.floating) {
        const { left, top } = resolveHeaderFooterFloatingTablePosition(block.floating, measure, layout, cursorY);
        fragEl.style.position = "absolute";
        fragEl.style.top = `${top}px`;
        fragEl.style.left = `${left}px`;
        containerEl.append(fragEl);
      } else {
        const inlineLeft = resolveTableInlineOffset({
          table: block,
          frameWidth: contentWidth,
          tableWidth: measure.totalWidth
        });
        fragEl.style.position = "absolute";
        fragEl.style.top = `${cursorY}px`;
        fragEl.style.left = `${inlineLeft}px`;
        containerEl.append(fragEl);
        cursorY += measure.totalHeight;
      }
    } else if (block.kind === "textBox" && measure.kind === "textBox") {
      const syntheticFragment = {
        kind: "textBox",
        blockId: block.id,
        x: 0,
        y: cursorY,
        width: measure.width,
        height: measure.height,
        ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
        ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
      };
      const fragEl = renderTextBoxFragment(syntheticFragment, block, measure, hfContext, {
        document: doc,
        renderTable: renderNestedTable
      });
      const { left, top } = resolveHeaderFooterTextBoxPosition({
        block,
        measure,
        flowY: cursorY,
        paragraphTopById,
        layout
      });
      fragEl.style.top = `${top}px`;
      fragEl.style.left = `${left}px`;
      if (block.widthMode === "intrinsic") {
        const horizontalPosition = resolveHeaderFooterIntrinsicFrameHorizontalPosition(block.position?.horizontal, layout);
        fragEl.style.width = "max-content";
        fragEl.style.left = horizontalPosition.left;
        fragEl.style.transform = horizontalPosition.transform ?? "";
      }
      if (block.wrapType === "behind") {
        fragEl.style.zIndex = "-1";
      }
      containerEl.append(fragEl);
      if (!isPositionedHeaderFooterTextBoxBlock(block)) {
        cursorY += measure.height;
      }
    }
  }
  for (const floatImg of floatingImages) {
    const img = doc.createElement("img");
    applySanitizedImageSrc(img, paintedImageSource(floatImg));
    img.width = floatImg.width;
    img.height = floatImg.height;
    if (floatImg.alt) {
      img.alt = floatImg.alt;
    }
    img.classList.add(PARAGRAPH_CLASS_NAMES.run, PARAGRAPH_CLASS_NAMES.image);
    writePaintedRange(img, floatImg.pmStart, floatImg.pmEnd);
    img.style.position = "absolute";
    img.style.display = "block";
    img.style.width = `${floatImg.width}px`;
    img.style.height = `${floatImg.height}px`;
    img.style.maxWidth = "none";
    img.style.maxHeight = "none";
    if (floatImg.behindDoc) {
      img.style.zIndex = "-1";
    }
    if (hasImageVisualAttrs(floatImg)) {
      applyImageVisualAttrs(img, floatImg);
    }
    applyHeaderFooterFloatHorizontalPosition(img, floatImg, layout);
    img.style.top = `${resolveHeaderFooterFloatTop(floatImg, layout)}px`;
    containerEl.append(img);
  }
  return containerEl;
}
function calculateFootnoteAreaRenderHeight(footnotes, windows, separator = DEFAULT_FOOTNOTE_SEPARATOR_BAND) {
  let height = separator.height;
  for (const fn of footnotes) {
    const noteWindow = windowOfNote(windows, fn.noteId);
    const entryHeight = noteWindow ? noteWindow.to - noteWindow.from : fn.content?.height ?? FOOTNOTE_FALLBACK_LINE_HEIGHT;
    height += entryHeight + FOOTNOTE_ENTRY_MARGIN_BOTTOM;
  }
  return height;
}
function applyNoteSeparatorRuleStyles(element, width) {
  element.style.width = `${width}px`;
  element.style.height = `${NOTE_SEPARATOR_RULE_THICKNESS}px`;
  element.style.backgroundColor = "var(--doc-canvas-text, #000)";
}
function renderFlowedNoteSeparators(page, contentEl, doc) {
  for (const rule of page.noteSeparators ?? []) {
    const ruleEl = doc.createElement("div");
    ruleEl.className = "layout-note-separator";
    applyNoteSeparatorRuleStyles(ruleEl, rule.width);
    ruleEl.style.position = "absolute";
    ruleEl.style.left = `${rule.x - page.margins.left}px`;
    ruleEl.style.top = `${rule.y - page.margins.top}px`;
    ruleEl.style.pointerEvents = "none";
    contentEl.append(ruleEl);
  }
}
function footnoteAreaSeparatorWidthFraction(firstNoteId, windows) {
  const continued = windows?.some(({ noteId, from }) => noteId === firstNoteId && from > 0);
  return continued ? 1 : NOTE_SEPARATOR_WIDTH_FRACTION;
}
function renderFootnoteArea(footnotes, contentWidth, doc, context, windows, separatorBand = DEFAULT_FOOTNOTE_SEPARATOR_BAND) {
  const container = doc.createElement("div");
  container.className = "layout-footnote-area";
  container.style.width = `${contentWidth}px`;
  const separator = doc.createElement("div");
  applyNoteSeparatorRuleStyles(separator, contentWidth * footnoteAreaSeparatorWidthFraction(footnotes[0]?.noteId, windows));
  separator.style.marginTop = `${separatorBand.ruleTop}px`;
  separator.style.marginBottom = `${separatorBand.height - separatorBand.ruleTop - NOTE_SEPARATOR_RULE_THICKNESS}px`;
  container.append(separator);
  for (const fn of footnotes) {
    const fnEl = doc.createElement("div");
    if (fn.noteId !== undefined) {
      fnEl.dataset["noteKind"] = "footnote";
      fnEl.dataset["noteId"] = String(fn.noteId);
    }
    fnEl.style.marginBottom = `${FOOTNOTE_ENTRY_MARGIN_BOTTOM}px`;
    fnEl.style.color = "var(--doc-canvas-text, #000)";
    if (fn.content) {
      const contentEl = renderFootnoteContent(fn, contentWidth, doc, context, windowOfNote(windows, fn.noteId));
      fnEl.append(contentEl);
    } else {
      fnEl.style.fontSize = "10px";
      fnEl.style.lineHeight = `${FOOTNOTE_FALLBACK_LINE_HEIGHT / 10}`;
      const sup = doc.createElement("sup");
      sup.textContent = fn.displayNumber;
      sup.style.fontSize = "7px";
      sup.style.marginRight = "2px";
      fnEl.append(sup);
      const textNode = doc.createTextNode(` ${fn.text ?? ""}`);
      fnEl.append(textNode);
    }
    container.append(fnEl);
  }
  return container;
}
function renderFootnoteContent(footnote, contentWidth, doc, context, noteWindow) {
  const content = footnote.content;
  if (!content) {
    panic("Missing structured footnote content");
  }
  const wrapper = doc.createElement("div");
  wrapper.className = "layout-footnote-content";
  wrapper.style.position = "relative";
  wrapper.style.width = `${contentWidth}px`;
  wrapper.style.height = `${content.height}px`;
  const shown = noteWindow ? doc.createElement("div") : wrapper;
  if (noteWindow) {
    shown.className = "layout-footnote-window";
    shown.style.position = "relative";
    shown.style.overflow = "hidden";
    shown.style.width = `${contentWidth}px`;
    shown.style.height = `${noteWindow.to - noteWindow.from}px`;
    wrapper.style.top = `${-noteWindow.from}px`;
    shown.append(wrapper);
  }
  const renderContext = {
    ...pageFieldsOf(context),
    section: context.section,
    contentWidth,
    inlinePictureSizing: "textColumnFit",
    inlinePictureViewport: { left: 0, right: contentWidth },
    inlinePictureOriginX: 0
  };
  let y = 0;
  for (let index = 0;index < content.blocks.length; index++) {
    const block = content.blocks[index];
    const measure = content.measures[index];
    if (!block || !measure) {
      continue;
    }
    const prevBlock = content.blocks[index - 1];
    const nextBlock = content.blocks[index + 1];
    const nextMeasure = content.measures[index + 1];
    const prevParagraph = prevBlock?.kind === "paragraph" ? { block: prevBlock, gapPx: noteSpaceBefore(block, measure) } : undefined;
    const nextParagraph = nextBlock?.kind === "paragraph" && nextMeasure ? { block: nextBlock, gapPx: noteSpaceBefore(nextBlock, nextMeasure) } : undefined;
    const blockEl = renderFootnoteBlock(block, measure, contentWidth, y, renderContext, doc, prevParagraph, nextParagraph);
    if (!blockEl) {
      continue;
    }
    wrapper.append(blockEl);
    y += getFootnoteMeasureHeight(measure);
  }
  return shown;
}
function renderFootnoteBlock(block, measure, contentWidth, y, context, doc, prevParagraph, nextParagraph) {
  const renderBlock = stripFlowBlockPmAnchors(block);
  if (renderBlock.kind === "paragraph" && measure.kind === "paragraph") {
    const spaceBefore = noteSpaceBefore(renderBlock, measure);
    const top = y + spaceBefore;
    const height = measure.totalHeight - spaceBefore;
    const fragment = {
      kind: "paragraph",
      blockId: renderBlock.id,
      x: 0,
      y: top,
      width: contentWidth,
      height,
      fromLine: 0,
      toLine: measure.lines.length
    };
    const element = renderParagraphFragment(fragment, renderBlock, measure, context, {
      document: doc,
      ...prevParagraph !== undefined ? { prevParagraph } : {},
      ...nextParagraph !== undefined ? { nextParagraph } : {}
    });
    positionFootnoteBlock(element, top, contentWidth, height);
    return element;
  }
  if (renderBlock.kind === "table" && measure.kind === "table") {
    const fragment = {
      kind: "table",
      blockId: renderBlock.id,
      x: 0,
      y,
      width: measure.totalWidth,
      height: measure.totalHeight,
      fromRow: 0,
      toRow: renderBlock.rows.length
    };
    const element = renderTableFragment(fragment, renderBlock, measure, context, {
      document: doc
    });
    positionFootnoteBlock(element, y, measure.totalWidth, measure.totalHeight);
    return element;
  }
  if (renderBlock.kind === "image" && measure.kind === "image") {
    const fragment = {
      kind: "image",
      blockId: renderBlock.id,
      x: 0,
      y,
      width: measure.width,
      height: measure.height
    };
    const element = renderImageFragment(fragment, renderBlock, measure, context, {
      document: doc
    });
    positionFootnoteBlock(element, y, measure.width, measure.height);
    return element;
  }
  if (renderBlock.kind === "textBox" && measure.kind === "textBox") {
    const fragment = {
      kind: "textBox",
      blockId: renderBlock.id,
      x: 0,
      y,
      width: measure.width,
      height: measure.height
    };
    const element = renderTextBoxFragment(fragment, renderBlock, measure, context, {
      document: doc,
      renderTable: renderNestedTable
    });
    positionFootnoteBlock(element, y, measure.width, measure.height);
    return element;
  }
  return null;
}
function positionFootnoteBlock(element, top, width, height) {
  element.style.position = "absolute";
  element.style.left = "0";
  element.style.top = `${top}px`;
  element.style.width = `${width}px`;
  element.style.height = `${height}px`;
}
function getFootnoteMeasureHeight(measure) {
  if (measure.kind === "paragraph" || measure.kind === "table") {
    return measure.totalHeight;
  }
  if (measure.kind === "image" || measure.kind === "textBox") {
    return measure.height;
  }
  return 0;
}
function renderPage(page, context, options = {}) {
  const doc = options.document ?? document;
  const painted = options.paintPage?.({ page, context, options });
  if (painted) {
    return painted;
  }
  const pageEl = doc.createElement("div");
  pageEl.className = options.pageClassName ?? PAGE_CLASS_NAMES.page;
  pageEl.dataset["pageNumber"] = String(page.number);
  applyPageStyles(pageEl, page.size.w, page.size.h, options);
  const pageBorderEl = renderPageBorderOverlay(page, options, doc);
  let watermarkEl = null;
  if (options.watermark) {
    watermarkEl = renderWatermarkLayer(options.watermark, page, doc, {
      ...options.watermarkImageSrc !== undefined ? { imageSrc: options.watermarkImageSrc } : {},
      ...options.embeddedFontFamilyMap ? { embeddedFontFamilyMap: options.embeddedFontFamilyMap } : {},
      ...options.documentFontFacts ? { documentFontFacts: options.documentFontFacts } : {}
    });
  }
  const contentEl = doc.createElement("div");
  contentEl.className = PAGE_CLASS_NAMES.content;
  applyContentAreaStyles(contentEl, page);
  const contentWidth = page.size.w - page.margins.left - page.margins.right;
  const allFloatingImages = [];
  const floatingRects = [];
  const scopedFloatingRects = [];
  const pageGeometry = {
    pageWidth: page.size.w,
    pageHeight: page.size.h,
    marginLeft: page.margins.left,
    marginTop: page.margins.top,
    marginRight: page.margins.right,
    marginBottom: page.margins.bottom,
    ...page.authoredMargins ? { authoredMargins: page.authoredMargins } : {},
    contentWidth,
    contentHeight: page.size.h - page.margins.top - page.margins.bottom
  };
  for (const fragment of page.fragments) {
    if (fragment.kind === "paragraph" && options.blockLookup) {
      const blockData = options.blockLookup.get(String(fragment.blockId));
      if (blockData?.block.kind === "paragraph") {
        const paragraphBlock = blockData.block;
        const contentRelativeY = fragment.y - page.margins.top;
        const extracted = extractFloatingImagesFromParagraph(paragraphBlock, contentRelativeY, pageGeometry);
        allFloatingImages.push(...extracted);
      }
    }
  }
  for (const img of allFloatingImages) {
    if (!img.affectsTextWrap) {
      continue;
    }
    floatingRects.push({
      side: img.side,
      x: img.x,
      y: img.y,
      width: img.width,
      height: img.height,
      distTop: img.distTop,
      distBottom: img.distBottom,
      distLeft: img.distLeft,
      distRight: img.distRight,
      ...img.wrapText !== undefined ? { wrapText: img.wrapText } : {},
      ...img.wrapType !== undefined ? { wrapType: img.wrapType } : {}
    });
  }
  let firstTableExclusion = Number.POSITIVE_INFINITY;
  if (options.blockLookup) {
    for (let fragmentIndex = 0;fragmentIndex < page.fragments.length; fragmentIndex++) {
      const fragment = page.fragments[fragmentIndex];
      if (fragment.kind !== "table") {
        continue;
      }
      const blockData = options.blockLookup.get(String(fragment.blockId));
      if (blockData?.block.kind !== "table") {
        continue;
      }
      const tableBlock = blockData.block;
      const floating = tableBlock.floating;
      if (!floating) {
        continue;
      }
      const contentX = fragment.x - page.margins.left;
      const contentY = fragment.y - page.margins.top;
      const distTop = floating.topFromText ?? 0;
      const distBottom = floating.bottomFromText ?? 0;
      const distLeft = floating.leftFromText ?? 12;
      const distRight = floating.rightFromText ?? 12;
      const { rightMargin: tableRightMargin } = resolveFloatingTableWrapMargins({
        exclusionLeft: contentX - distLeft,
        exclusionRight: contentX + fragment.width + distRight,
        frameWidth: contentWidth
      });
      const rect = {
        side: tableRightMargin > 0 ? "right" : "left",
        x: contentX,
        y: contentY,
        width: fragment.width,
        height: fragment.height,
        distTop,
        distBottom,
        distLeft,
        distRight
      };
      if (floatingTableReservesBand({
        contentX,
        tableWidth: fragment.width,
        contentWidth,
        distLeft,
        distRight
      })) {
        rect.wrapType = "topAndBottom";
      }
      firstTableExclusion = Math.min(firstTableExclusion, floating.vertAnchor === "text" ? fragmentIndex : 0);
      if (floating.vertAnchor === "text") {
        scopedFloatingRects.push({
          startsAtFragmentIndex: fragmentIndex,
          rect
        });
      } else {
        floatingRects.push(rect);
      }
    }
  }
  if (options.blockLookup) {
    for (let fragmentIndex = 0;fragmentIndex < page.fragments.length; fragmentIndex++) {
      const fragment = page.fragments[fragmentIndex];
      if (fragment.kind !== "textBox") {
        continue;
      }
      const blockData = options.blockLookup.get(String(fragment.blockId));
      if (blockData?.block.kind !== "textBox") {
        continue;
      }
      const textBoxBlock = blockData.block;
      if (!isFloatingTextBoxBlock(textBoxBlock)) {
        continue;
      }
      const reservesBand = floatingTextBoxReservesBand(textBoxBlock);
      if (!reservesBand && !floatingTextBoxWrapsText(textBoxBlock)) {
        continue;
      }
      const contentX = fragment.x - page.margins.left;
      const contentY = fragment.y - page.margins.top;
      const distTop = textBoxBlock.distTop ?? 0;
      const distBottom = textBoxBlock.distBottom ?? 0;
      const distLeft = textBoxBlock.distLeft ?? 12;
      const distRight = textBoxBlock.distRight ?? 12;
      let side = contentX < contentWidth / 2 ? "left" : "right";
      if (textBoxBlock.cssFloat === "left") {
        side = "left";
      } else if (textBoxBlock.cssFloat === "right") {
        side = "right";
      }
      const rect = {
        side,
        x: contentX,
        y: contentY,
        width: fragment.width,
        height: fragment.height,
        distTop,
        distBottom,
        distLeft,
        distRight
      };
      if (textBoxBlock.wrapText !== undefined) {
        rect.wrapText = textBoxBlock.wrapText;
      }
      if (textBoxBlock.wrapType !== undefined) {
        rect.wrapType = textBoxBlock.wrapType;
      }
      if (reservesBand) {
        scopedFloatingRects.push({
          startsAtFragmentIndex: fragmentIndex,
          rect
        });
      } else {
        floatingRects.push(rect);
      }
    }
  }
  const floatingZones = floatingRects.length > 0 ? rectsToFloatingZones(floatingRects, contentWidth) : [];
  const scopedFloatingZones = scopedFloatingRects.flatMap(({ startsAtFragmentIndex, rect }) => rectsToFloatingZones([rect], contentWidth).map((zone) => ({
    startsAtFragmentIndex,
    zone
  })));
  const behindFloatingImages = allFloatingImages.filter((img) => img.behindDoc);
  const frontFloatingImages = allFloatingImages.filter((img) => !img.behindDoc);
  if (behindFloatingImages.length > 0) {
    const behindLayer = renderFloatingImagesLayer(behindFloatingImages, doc, "behind");
    contentEl.append(behindLayer);
  }
  const getFragmentBlock = (frag) => frag && options.blockLookup && frag.blockId ? options.blockLookup.get(String(frag.blockId))?.block : undefined;
  const renderedInlineImageKeysByBlock = new Map;
  const paperPictureViewport = { left: 0, right: page.size.w };
  const pictureColumns = pageHorizontalColumns({
    layout: page.columns,
    contentLeft: page.margins.left,
    contentWidth
  });
  for (let i = 0;i < page.fragments.length; i++) {
    const fragment = page.fragments[i];
    let fragmentEl;
    const fragmentBlock = options.blockLookup?.get(String(fragment.blockId))?.block;
    const inlinePictureViewport = fragment.kind === "paragraph" && fragmentBlock?.kind === "paragraph" ? paragraphInlinePictureViewport({
      block: fragmentBlock,
      fragment,
      paper: paperPictureViewport,
      columns: pictureColumns
    }) : undefined;
    const fragmentContext = {
      ...context,
      section: "body",
      contentWidth,
      inlinePictureSizing: "authoredExtent",
      ...inlinePictureViewport === undefined ? {} : { inlinePictureViewport },
      inlinePictureOriginX: fragment.x
    };
    const fragmentContentY = fragment.y - page.margins.top;
    if (options.blockLookup && fragment.blockId) {
      const blockData = options.blockLookup.get(String(fragment.blockId));
      if (fragment.kind === "paragraph" && blockData?.block.kind === "paragraph" && blockData.measure.kind === "paragraph") {
        const paragraphBlock = blockData.block;
        const prevFragment = i > 0 ? page.fragments[i - 1] : undefined;
        const nextFragment = i + 1 < page.fragments.length ? page.fragments[i + 1] : undefined;
        const prevParagraph = adjacentParagraphNeighbor(fragment, prevFragment, getFragmentBlock(prevFragment), "prev");
        const nextParagraph = adjacentParagraphNeighbor(fragment, nextFragment, getFragmentBlock(nextFragment), "next");
        const blockKey = String(fragment.blockId);
        let renderedInlineImageKeys = renderedInlineImageKeysByBlock.get(blockKey);
        if (!renderedInlineImageKeys) {
          renderedInlineImageKeys = new Set;
          renderedInlineImageKeysByBlock.set(blockKey, renderedInlineImageKeys);
        }
        let paragraphMeasure = blockData.measure;
        const fragmentFloatingZones = floatingZonesForFragment(floatingZones, scopedFloatingZones, i);
        if (fragmentFloatingZones.length > 0 && (i < firstTableExclusion || fragment.width === contentWidth && fragment.x === page.margins.left) && !hasSettledRaisedTableWrap(paragraphMeasure)) {
          paragraphMeasure = measureParagraph(paragraphBlock, contentWidth, {
            fieldValues: measuredFieldValues(paragraphBlock, paragraphMeasure),
            floatingZones: fragmentFloatingZones,
            paragraphYOffset: fragmentContentY
          });
        }
        fragmentEl = renderParagraphFragment(fragment, paragraphBlock, paragraphMeasure, fragmentContext, {
          document: doc,
          fragmentContentY,
          ...prevParagraph !== undefined ? { prevParagraph } : {},
          ...nextParagraph !== undefined ? { nextParagraph } : {},
          renderedInlineImageKeys
        });
      } else if (fragment.kind === "table" && blockData?.block.kind === "table" && blockData.measure.kind === "table") {
        fragmentEl = renderTableFragment(fragment, blockData.block, blockData.measure, fragmentContext, { document: doc, pageGeometry });
      } else if (fragment.kind === "image" && blockData?.block.kind === "image" && blockData.measure.kind === "image") {
        fragmentEl = renderImageFragment(fragment, blockData.block, blockData.measure, fragmentContext, { document: doc });
      } else if (fragment.kind === "textBox" && blockData?.block.kind === "textBox" && blockData.measure.kind === "textBox") {
        fragmentEl = renderTextBoxFragment(fragment, blockData.block, blockData.measure, fragmentContext, { document: doc, renderTable: renderNestedTable });
      } else {
        fragmentEl = renderFragment(fragment, fragmentContext, {
          document: doc
        });
      }
    } else {
      fragmentEl = renderFragment(fragment, fragmentContext, { document: doc });
    }
    applyFragmentStyles(fragmentEl, fragment, {
      left: page.margins.left,
      top: page.margins.top
    });
    const noteStory = options.blockLookup?.get(String(fragment.blockId))?.noteStory;
    if (noteStory) {
      fragmentEl.dataset["noteKind"] = noteStory.kind;
      fragmentEl.dataset["noteId"] = String(noteStory.noteId);
    }
    contentEl.append(fragmentEl);
  }
  if (frontFloatingImages.length > 0) {
    const frontLayer = renderFloatingImagesLayer(frontFloatingImages, doc, "front");
    contentEl.append(frontLayer);
  }
  if (page.columns && page.columns.separator && page.columns.count > 1) {
    const colCount = page.columns.count;
    const colGap = page.columns.gap;
    const colWidth = (contentWidth - (colCount - 1) * colGap) / colCount;
    const contentHeight = page.size.h - page.margins.top - page.margins.bottom;
    for (let col = 0;col < colCount - 1; col++) {
      const lineX = (col + 1) * colWidth + col * colGap + colGap / 2;
      const line = doc.createElement("div");
      line.style.position = "absolute";
      line.style.left = `${lineX}px`;
      line.style.top = "0";
      line.style.height = `${contentHeight}px`;
      line.style.width = "0.5px";
      line.style.backgroundColor = "var(--doc-canvas-text, #000)";
      line.style.pointerEvents = "none";
      contentEl.append(line);
    }
  }
  renderFlowedNoteSeparators(page, contentEl, doc);
  if (options.footnoteArea && options.footnoteArea.length > 0) {
    const fnAreaEl = renderFootnoteArea(options.footnoteArea, contentWidth, doc, context, page.footnoteWindows, footnoteSeparatorBandOf(page));
    fnAreaEl.style.position = "absolute";
    const reservedHeight = Math.max(page.footnoteReservedHeight ?? 0, calculateFootnoteAreaRenderHeight(options.footnoteArea, page.footnoteWindows, footnoteSeparatorBandOf(page)));
    const contentAreaBottom = page.size.h - page.margins.bottom - page.margins.top;
    fnAreaEl.style.top = `${Math.max(-page.margins.top, contentAreaBottom - reservedHeight)}px`;
    fnAreaEl.style.left = "0";
    fnAreaEl.style.right = "0";
    contentEl.append(fnAreaEl);
  }
  const headerFooterBehindEls = [];
  const headerFooterSlotEls = [];
  {
    const defaultHeaderDistance = 48;
    const headerDistance = options.headerDistance ?? page.margins.header ?? defaultHeaderDistance;
    const headerContentWidth = page.size.w - page.margins.left - page.margins.right;
    const availableHeaderHeight = Math.max(page.margins.top - headerDistance, 48);
    const headerVisualTop = options.headerContent?.visualTop ?? 0;
    const headerVisualBottom = options.headerContent?.visualBottom ?? options.headerContent?.height ?? 0;
    const headerFlowHeight = options.headerContent?.height ?? 0;
    const interactiveHeaderHeight = Math.max(headerFlowHeight - Math.min(0, headerVisualTop), 24);
    const headerOverflows = headerVisualBottom > availableHeaderHeight;
    const headerContentFitsBox = headerVisualBottom - headerVisualTop <= interactiveHeaderHeight;
    const headerEl = doc.createElement("div");
    headerEl.className = PAGE_CLASS_NAMES.header;
    if (options.headerContent?.rId) {
      headerEl.dataset["rid"] = options.headerContent.rId;
    }
    headerEl.style.position = "absolute";
    headerEl.style.isolation = "isolate";
    headerEl.style.top = `${headerDistance + headerVisualTop}px`;
    headerEl.style.left = `${page.margins.left}px`;
    headerEl.style.right = `${page.margins.right}px`;
    headerEl.style.width = `${headerContentWidth}px`;
    headerEl.style.height = `${interactiveHeaderHeight}px`;
    headerEl.style.minHeight = `${interactiveHeaderHeight}px`;
    let shouldClipHeader = !headerOverflows && headerContentFitsBox;
    if (options.headerContent && options.headerContent.blocks.length > 0) {
      const headerContentEl = renderHeaderFooterContent(options.headerContent, {
        ...context,
        section: "header",
        contentWidth: headerContentWidth,
        inlinePictureSizing: "authoredExtent",
        inlinePictureViewport: { left: 0, right: page.size.w },
        inlinePictureOriginX: page.margins.left
      }, options, {
        flowTop: headerDistance,
        flowLeft: page.margins.left,
        contentWidth: headerContentWidth,
        pageWidth: page.size.w,
        pageHeight: page.size.h,
        margins: page.margins
      });
      headerContentEl.style.top = `${-headerVisualTop}px`;
      if (headerContentEl.querySelector("img")) {
        shouldClipHeader = false;
      }
      headerEl.append(headerContentEl);
    }
    if (shouldClipHeader) {
      headerEl.style.maxHeight = `${availableHeaderHeight}px`;
      headerEl.style.overflowX = "visible";
      headerEl.style.overflowY = "clip";
      headerEl.style.overflowClipMargin = `${HEADER_FOOTER_RULE_CLIP_MARGIN}px`;
    }
    headerFooterBehindEls.push(...liftBehindHeaderFooterElements(headerEl, headerDistance, page.margins.left));
    headerFooterSlotEls.push(headerEl);
  }
  {
    const defaultFooterDistance = 48;
    const footerDistance = options.footerDistance ?? page.margins.footer ?? defaultFooterDistance;
    const footerContentWidth = page.size.w - page.margins.left - page.margins.right;
    const availableFooterHeight = Math.max(page.margins.bottom - footerDistance, 48);
    const footerFlowHeight = options.footerContent?.height ?? 0;
    const footerVisualTop = options.footerContent?.visualTop ?? 0;
    const footerVisualBottom = options.footerContent?.visualBottom ?? footerFlowHeight;
    const actualFooterHeight = Math.max(footerVisualBottom - footerVisualTop, 24);
    const footerOverflows = actualFooterHeight > availableFooterHeight;
    const interactiveFooterHeight = Math.max(footerFlowHeight, 24);
    const footerNaturalTop = page.size.h - footerDistance - footerFlowHeight;
    const footerEl = doc.createElement("div");
    footerEl.className = PAGE_CLASS_NAMES.footer;
    if (options.footerContent?.rId) {
      footerEl.dataset["rid"] = options.footerContent.rId;
    }
    footerEl.style.position = "absolute";
    footerEl.style.isolation = "isolate";
    footerEl.style.top = `${footerNaturalTop}px`;
    footerEl.style.left = `${page.margins.left}px`;
    footerEl.style.right = `${page.margins.right}px`;
    footerEl.style.width = `${footerContentWidth}px`;
    footerEl.style.height = `${interactiveFooterHeight}px`;
    footerEl.style.minHeight = `${interactiveFooterHeight}px`;
    const footerContentFitsBox = footerVisualBottom - footerVisualTop <= interactiveFooterHeight;
    let shouldClipFooter = !footerOverflows && footerContentFitsBox;
    if (options.footerContent && options.footerContent.blocks.length > 0) {
      const footerContentEl = renderHeaderFooterContent(options.footerContent, {
        ...context,
        section: "footer",
        contentWidth: footerContentWidth,
        inlinePictureSizing: "authoredExtent",
        inlinePictureViewport: { left: 0, right: page.size.w },
        inlinePictureOriginX: page.margins.left
      }, options, {
        flowTop: footerNaturalTop,
        flowLeft: page.margins.left,
        contentWidth: footerContentWidth,
        pageWidth: page.size.w,
        pageHeight: page.size.h,
        margins: page.margins
      });
      footerContentEl.style.top = "0px";
      if (footerContentEl.querySelector("img")) {
        shouldClipFooter = false;
      }
      footerEl.append(footerContentEl);
    }
    if (shouldClipFooter) {
      footerEl.style.maxHeight = `${availableFooterHeight}px`;
      footerEl.style.overflowX = "visible";
      footerEl.style.overflowY = "clip";
      footerEl.style.overflowClipMargin = `${HEADER_FOOTER_RULE_CLIP_MARGIN}px`;
    }
    headerFooterBehindEls.push(...liftBehindHeaderFooterElements(footerEl, footerNaturalTop, page.margins.left));
    headerFooterSlotEls.push(footerEl);
  }
  const pageBorderBehind = options.pageBorders?.zOrder === "back";
  appendPageLayers(pageEl, {
    ...pageBorderEl && pageBorderBehind ? { backBorder: [pageBorderEl] } : {},
    ...pageBorderEl && !pageBorderBehind ? { frontBorder: [pageBorderEl] } : {},
    ...watermarkEl ? { watermark: [watermarkEl] } : {},
    headerFooter: [...headerFooterBehindEls, ...headerFooterSlotEls],
    body: [contentEl]
  });
  const marginGuideEl = renderPageMarginGuideOverlay(page, options, doc);
  if (marginGuideEl) {
    pageEl.append(marginGuideEl);
  }
  return pageEl;
}
function liftBehindHeaderFooterElements(slotEl, contentTop, contentLeft) {
  const slotKind = slotEl.className.split(" ").includes(PAGE_CLASS_NAMES.header) ? "header" : "footer";
  const slotRId = slotEl.dataset["rid"];
  const lifted = [];
  for (const element of Array.from(slotEl.querySelectorAll('img[style*="z-index"], .layout-textbox[style*="z-index"]'))) {
    if (element.style.zIndex !== "-1") {
      continue;
    }
    const currentTop = Number.parseFloat(element.style.top) || 0;
    const currentLeft = Number.parseFloat(element.style.left) || 0;
    element.style.top = `${currentTop + contentTop}px`;
    element.style.left = `${currentLeft + contentLeft}px`;
    if (slotRId) {
      element.dataset["hfSlotKind"] = slotKind;
      element.dataset["hfRid"] = slotRId;
    }
    element.style.zIndex = "0";
    lifted.push(element);
  }
  return lifted;
}
function selectSectionHeaderFooterRIds(page) {
  const refs = page.headerFooterRefs;
  if (!refs) {
    return { headerRId: undefined, footerRId: undefined };
  }
  const useFirst = refs.titlePg === true && page.sectionPageNumber === 1;
  const useEven = refs.evenAndOddHeaders === true && page.logicalNumber % 2 === 0;
  const pick = (variants) => {
    if (useFirst) {
      return variants.first;
    }
    if (useEven) {
      return variants.even;
    }
    return variants.fallback;
  };
  return {
    headerRId: pick({
      first: refs.headerFirst,
      even: refs.headerEven,
      fallback: refs.headerDefault
    }),
    footerRId: pick({
      first: refs.footerFirst,
      even: refs.footerEven,
      fallback: refs.footerDefault
    })
  };
}
function applySectionHeaderFooterOptions(page, pageOptions, options) {
  const refs = page.headerFooterRefs;
  if (!refs) {
    return false;
  }
  const { headerRId, footerRId } = selectSectionHeaderFooterRIds(page);
  if (headerRId) {
    const content = options.headerContentByRId?.get(headerRId);
    if (content) {
      pageOptions.headerContent = content;
    } else {
      delete pageOptions.headerContent;
    }
  } else {
    delete pageOptions.headerContent;
  }
  if (footerRId) {
    const content = options.footerContentByRId?.get(footerRId);
    if (content) {
      pageOptions.footerContent = content;
    } else {
      delete pageOptions.footerContent;
    }
  } else {
    delete pageOptions.footerContent;
  }
  const watermarkByRId = options.watermarkByHeaderRId;
  if (watermarkByRId) {
    const pageWatermark = headerRId ? watermarkByRId.get(headerRId) : undefined;
    if (pageWatermark) {
      pageOptions.watermark = pageWatermark;
    } else {
      delete pageOptions.watermark;
    }
  }
  return true;
}
var NO_SECTION_PAGE_COUNTS = new Map;
function buildPageRenderArgs(page, totalPages, options) {
  const context = {
    ...layoutPageFieldContext({
      page,
      totalPages,
      sectionPageCounts: options.sectionPageCounts ?? NO_SECTION_PAGE_COUNTS,
      runningStyleReferences: options.runningStyleReferences
    }),
    section: "body"
  };
  const pageOptions = { ...options };
  const hasSectionHeaderFooter = applySectionHeaderFooterOptions(page, pageOptions, options);
  if (!hasSectionHeaderFooter && options.titlePg && page.number === 1) {
    if (options.firstPageHeaderContent !== undefined) {
      pageOptions.headerContent = options.firstPageHeaderContent;
    } else {
      delete pageOptions.headerContent;
    }
    if (options.firstPageFooterContent !== undefined) {
      pageOptions.footerContent = options.firstPageFooterContent;
    } else {
      delete pageOptions.footerContent;
    }
  }
  if (options.footnotesByPage) {
    const fns = options.footnotesByPage.get(page.number);
    if (fns && fns.length > 0) {
      pageOptions.footnoteArea = fns;
    }
  }
  return { context, pageOptions };
}
function computePageFingerprint(page, blockLookup, footnotes) {
  return computePageFingerprintInternal(page, blockLookup, {
    includePmPositions: true,
    footnotes
  });
}
function computePageRenderFingerprint(page, blockLookup, footnotes) {
  return computePageFingerprintInternal(page, blockLookup, {
    includePmPositions: false,
    footnotes
  });
}
var pageMarginsFingerprint = (margins) => [
  margins.top,
  margins.right,
  margins.bottom,
  margins.left,
  margins.header ?? "",
  margins.footer ?? ""
].join(",");
function computePageFingerprintInternal(page, blockLookup, options) {
  const parts = [];
  parts.push(`s:${page.size.w},${page.size.h}`);
  parts.push(`m:${pageMarginsFingerprint(page.margins)}`);
  if (page.authoredMargins) {
    parts.push(`am:${pageMarginsFingerprint(page.authoredMargins)}`);
  }
  parts.push(`n:${page.number}`);
  parts.push(`ln:${page.logicalNumber},${page.logicalNumberFormat ?? ""}`);
  if (page.sectionIndex !== undefined) {
    parts.push(`si:${page.sectionIndex}`);
  }
  if (page.sectionPageNumber !== undefined) {
    parts.push(`sp:${page.sectionPageNumber}`);
  }
  if (page.headerFooterRefs) {
    parts.push(`hf:${JSON.stringify(page.headerFooterRefs)}`);
  }
  if (page.footnoteReservedHeight) {
    parts.push(`fn:${page.footnoteReservedHeight}`);
    if (page.footnoteWindows) {
      parts.push(`fnw:${JSON.stringify(page.footnoteWindows)}`);
    }
  }
  for (const note of options.footnotes ?? []) {
    parts.push(`fnc:${note.noteId ?? ""},${note.displayNumber},${note.text ?? ""}`);
    for (const block of note.content?.blocks ?? []) {
      parts.push(computeContentFingerprint(block), computeAnnotationFingerprint(block, false));
    }
    for (const measure of note.content?.measures ?? []) {
      parts.push(measureSignature(measure));
    }
  }
  for (const frag of page.fragments) {
    let fp = `${frag.kind}:${frag.blockId},${frag.x},${frag.y},${frag.width},${frag.height}`;
    if (options.includePmPositions && frag.pmStart !== undefined) {
      fp += `,ps:${frag.pmStart}`;
    }
    if (options.includePmPositions && frag.pmEnd !== undefined) {
      fp += `,pe:${frag.pmEnd}`;
    }
    if (frag.kind === "paragraph") {
      fp += `,fl:${frag.fromLine},tl:${frag.toLine}`;
    } else if (frag.kind === "table") {
      fp += `,fr:${frag.fromRow},tr:${frag.toRow}`;
      if (frag.headerRowCount !== undefined) {
        fp += `,hr:${frag.headerRowCount}`;
      }
      if (frag.opening !== undefined) {
        fp += tableOpeningFingerprint(frag.opening);
      }
      if (frag.topClip !== undefined) {
        fp += `,tc:${frag.topClip}`;
      }
      if (frag.bottomClip !== undefined) {
        fp += `,bc:${frag.bottomClip}`;
      }
      if (frag.cellLineBand !== undefined) {
        fp += `,clb:${frag.cellLineBand.shownThrough}:${frag.cellLineBand.cut}:${JSON.stringify(frag.cellLineBand.rows)}`;
      }
      if (frag.continuesFromPrev) {
        fp += ",cfp";
      }
      if (frag.continuesOnNext) {
        fp += ",con";
      }
    }
    if (blockLookup) {
      const entry = blockLookup.get(String(frag.blockId));
      const block = entry?.block;
      if (entry) {
        fp += `,ms:${fragmentMeasureSignature(frag, entry.measure)}`;
      }
      const annotationFingerprint = block ? computeAnnotationFingerprint(block, options.includePmPositions) : "";
      if (annotationFingerprint) {
        fp += `,ann:${annotationFingerprint}`;
      }
      const contentFingerprint = block ? computeContentFingerprint(block) : "";
      if (contentFingerprint) {
        fp += `,c:${contentFingerprint}`;
      }
    }
    parts.push(fp);
  }
  return parts.join("|");
}
function tableOpeningFingerprint({
  cells,
  cellsAbove,
  gaps,
  rows,
  nested
}) {
  let fp = "";
  for (const [tag, list] of [
    ["op", cells],
    ["oa", cellsAbove]
  ]) {
    for (const { rowIndex, column, rowAbove } of list) {
      switch (rowAbove.kind) {
        case "row":
          fp += `,${tag}:${rowIndex}.${column}:${rowAbove.rowIndex}`;
          break;
        case "opensFragment":
          fp += `,${tag}:${rowIndex}.${column}:${rowAbove.kind}`;
          break;
        default:
          return panic("unhandled table row above");
      }
    }
  }
  for (const { rowIndex, cellIndex, anchor, by } of gaps) {
    switch (anchor.kind) {
      case "line":
        fp += `,gl:${rowIndex}.${cellIndex}:${anchor.block}.${anchor.line}+${by}`;
        break;
      case "block":
        fp += `,gb:${rowIndex}.${cellIndex}:${anchor.block}+${by}`;
        break;
      case "end":
        fp += `,ge:${rowIndex}.${cellIndex}+${by}`;
        break;
      default:
        return panic("unhandled table gap anchor");
    }
  }
  for (const row of rows) {
    fp += `:${row.rowIndex}=${row.height}`;
  }
  for (const [blockId, opening] of nested) {
    fp += `,nt:${blockId}{${tableOpeningFingerprint(opening)}}`;
  }
  return fp;
}
function computeAnnotationFingerprint(block, includePmPositions) {
  const parts = [];
  collectAnnotationFingerprint(block, parts, includePmPositions);
  return parts.join(";");
}
function computeContentFingerprint(block) {
  const parts = [];
  collectContentFingerprint(block, parts);
  return parts.join(";");
}
function collectAnnotationFingerprint(block, parts, includePmPositions) {
  if (block.kind === "paragraph") {
    for (let index = 0;index < block.runs.length; index++) {
      const run = block.runs[index];
      if (!run) {
        continue;
      }
      if (run.kind !== "text" && run.kind !== "tab" && run.kind !== "field") {
        continue;
      }
      const runParts = [];
      if (run.commentIds?.length) {
        runParts.push(`c:${run.commentIds.join(",")}`);
      }
      if (run.isInsertion) {
        runParts.push(`ins:${run.changeRevisionId ?? ""}`);
      }
      if (run.isDeletion) {
        runParts.push(`del:${run.changeRevisionId ?? ""}`);
      }
      if (runParts.length > 0) {
        parts.push(includePmPositions ? `${index}:${run.pmStart ?? ""}-${run.pmEnd ?? ""}:${runParts.join("|")}` : `${index}:${runParts.join("|")}`);
      }
    }
    return;
  }
  if (block.kind === "table") {
    for (const row of block.rows) {
      for (const cell of row.cells) {
        for (const child of cell.blocks) {
          collectAnnotationFingerprint(child, parts, includePmPositions);
        }
      }
    }
    return;
  }
  if (block.kind === "textBox") {
    for (const child of block.content) {
      collectAnnotationFingerprint(child, parts, includePmPositions);
    }
  }
}
function collectContentFingerprint(block, parts) {
  if (block.kind === "paragraph") {
    if (block.attrs?.styleId) {
      parts.push(`p:st:${block.attrs.styleId}`);
    }
    if (block.attrs?.alignment) {
      parts.push(`p:al:${block.attrs.alignment}`);
    }
    const spacing = block.attrs?.spacing;
    if (spacing?.lineRule !== undefined || spacing?.line !== undefined) {
      parts.push(`p:ls:${spacing.lineRule ?? ""}:${spacing.lineUnit ?? ""}:${spacing.line ?? ""}`);
    }
    if (block.reviewIndicator) {
      parts.push(`p:ri:${block.reviewIndicator}`);
    }
    for (let index = 0;index < block.runs.length; index++) {
      const run = block.runs[index];
      if (!run) {
        continue;
      }
      parts.push(`${index}:${runContentKey(run)}`);
    }
    return;
  }
  if (block.kind === "table") {
    for (const [rowIndex, row] of block.rows.entries()) {
      for (const [cellIndex, cell] of row.cells.entries()) {
        if (tableCellKeepsNoWrap(block, cell)) {
          parts.push(`nowrap:${rowIndex}:${cellIndex}`);
        }
        if (cell.borders) {
          for (const side of ["top", "right", "bottom", "left"]) {
            const edge = cell.borders[side];
            if (edge?.authoredStyle)
              parts.push(`c:b:${rowIndex}:${cellIndex}:${side}:${edge.authoredStyle}:${edge.width ?? ""}:${edge.color ?? ""}`);
          }
        }
        for (const child of cell.blocks) {
          collectContentFingerprint(child, parts);
        }
      }
    }
    return;
  }
  if (block.kind === "textBox") {
    for (const child of block.content) {
      collectContentFingerprint(child, parts);
    }
  }
}
function runContentKey(run) {
  if (run.kind === "lineBreak") {
    return "lb";
  }
  if (run.kind === "renderedPageBreak") {
    return "rpb";
  }
  if (run.kind === "image") {
    return `img:${paintedImageSource(run)}|${run.width}x${run.height}${run.transform ? `|tr:${run.transform}` : ""}${run.baselineOffsetPx === undefined ? "" : `|pos:${run.baselineOffsetPx}`}`;
  }
  const parts = [run.kind];
  if (run.kind === "text") {
    parts.push(`t:${run.text}`);
    if (run.templatePreview) {
      parts.push(`tp:${run.templatePreview}`);
    }
  } else if (run.kind === "tab") {
    if (run.width !== undefined) {
      parts.push(`w:${run.width}`);
    }
  } else if (run.kind === "math") {
    parts.push(`md:${run.display}`);
    parts.push(`mx:${run.ommlXml}`);
  } else {
    parts.push(`ft:${run.fieldType}`);
    if (run.instruction !== undefined) {
      parts.push(`fi:${run.instruction}`);
    }
    if (run.fallback !== undefined) {
      parts.push(`fb:${run.fallback}`);
    }
    if (run.fldLock) {
      parts.push("fl");
    }
  }
  if (run.bold) {
    parts.push("b");
  }
  if (run.italic) {
    parts.push("i");
  }
  if (run.underline) {
    parts.push(typeof run.underline === "boolean" ? "u" : `u:${run.underline.style ?? ""}:${run.underline.color ?? ""}`);
  }
  if (run.strike) {
    parts.push("s");
  }
  if (run.color) {
    parts.push(`c:${run.color}`);
  }
  if (run.highlight) {
    parts.push(`hi:${run.highlight}`);
  }
  if (run.fontFamily) {
    parts.push(`ff:${run.fontFamily}`);
  }
  if (run.alternateFontFamily) {
    parts.push(`ff-alt:${run.alternateFontFamily}`);
  }
  if (run.hAnsiFontFamily) {
    parts.push(`hAnsi:${run.hAnsiFontFamily}`);
  }
  if (run.hAnsiAlternateFontFamily) {
    parts.push(`hAnsi-alt:${run.hAnsiAlternateFontFamily}`);
  }
  if (run.complexScriptFontFamily) {
    parts.push(`cs:${run.complexScriptFontFamily}`);
  }
  if (run.complexScriptAlternateFontFamily) {
    parts.push(`cs-alt:${run.complexScriptAlternateFontFamily}`);
  }
  if (run.complexScriptFontSize !== undefined) {
    parts.push(`cs-size:${run.complexScriptFontSize}`);
  }
  if (run.complexScriptBold !== undefined) {
    parts.push(`cs-bold:${run.complexScriptBold}`);
  }
  if (run.complexScriptItalic !== undefined) {
    parts.push(`cs-italic:${run.complexScriptItalic}`);
  }
  if (run.forceComplexScript !== undefined) {
    parts.push(`cs-force:${run.forceComplexScript}`);
  }
  if (run.eastAsiaFontFamily) {
    parts.push(`ea:${run.eastAsiaFontFamily}`);
  }
  if (run.eastAsiaAlternateFontFamily) {
    parts.push(`ea-alt:${run.eastAsiaAlternateFontFamily}`);
  }
  if (run.eastAsiaHint !== undefined) {
    parts.push(`ea-hint:${run.eastAsiaHint}`);
  }
  if (run.fontSize !== undefined) {
    parts.push(`fs:${run.fontSize}`);
  }
  if (run.letterSpacing !== undefined) {
    parts.push(`ls:${run.letterSpacing}`);
  }
  if (run.superscript) {
    parts.push("sup");
  }
  if (run.subscript) {
    parts.push("sub");
  }
  if (run.allCaps) {
    parts.push("ac");
  }
  if (run.smallCaps) {
    parts.push("sc");
  }
  if (run.positionPx !== undefined) {
    parts.push(`pp:${run.positionPx}`);
  }
  const horizontalScale = normalizeHorizontalScalePercent(run.horizontalScale);
  if (horizontalScale !== undefined && horizontalScale !== 100) {
    parts.push(`hs:${horizontalScale}`);
  }
  if (run.imprint) {
    parts.push("imp");
  }
  if (run.emboss) {
    parts.push("emb");
  }
  if (run.textShadow) {
    parts.push("sh");
  }
  if (run.textOutline) {
    parts.push("ol");
  }
  if (run.emphasisMark) {
    parts.push(`emk:${run.emphasisMark}`);
  }
  if (run.hyperlink) {
    parts.push(`hl:${run.hyperlink.href}`);
  }
  return parts.join("|");
}
function headerFooterContentFingerprint(prefix, entries) {
  if (!entries) {
    return [];
  }
  return Array.from(entries.entries()).toSorted(([left], [right]) => left.localeCompare(right)).map(([rId, content]) => `${prefix}:${rId},${content.blocks.length},${content.height},${content.visualTop ?? 0},${content.visualBottom ?? content.height},${content.textSig ?? ""}`);
}
function computeOptionsHash(options) {
  const parts = [];
  if (options.embeddedFontFamilyMap) {
    parts.push(`embedded-fonts:${embeddedFontFingerprint(options.embeddedFontFamilyMap)}`);
  }
  const documentFactsIdentity = documentFontFactsCacheIdentity(options.documentFontFacts);
  if (documentFactsIdentity !== undefined) {
    parts.push(`document-font-facts:${documentFactsIdentity}`);
  }
  if (options.headerContent) {
    parts.push(`hdr:${options.headerContent.blocks.length},${options.headerContent.height},${options.headerContent.visualTop ?? 0},${options.headerContent.visualBottom ?? options.headerContent.height},${options.headerContent.rId ?? ""},${options.headerContent.textSig ?? ""}`);
  }
  if (options.footerContent) {
    parts.push(`ftr:${options.footerContent.blocks.length},${options.footerContent.height},${options.footerContent.visualTop ?? 0},${options.footerContent.visualBottom ?? options.footerContent.height},${options.footerContent.rId ?? ""},${options.footerContent.textSig ?? ""}`);
  }
  parts.push(...headerFooterContentFingerprint("hdr-map", options.headerContentByRId));
  parts.push(...headerFooterContentFingerprint("ftr-map", options.footerContentByRId));
  if (options.firstPageHeaderContent) {
    parts.push(`fp-hdr:${options.firstPageHeaderContent.blocks.length},${options.firstPageHeaderContent.height},${options.firstPageHeaderContent.rId ?? ""},${options.firstPageHeaderContent.textSig ?? ""}`);
  }
  if (options.firstPageFooterContent) {
    parts.push(`fp-ftr:${options.firstPageFooterContent.blocks.length},${options.firstPageFooterContent.height},${options.firstPageFooterContent.rId ?? ""},${options.firstPageFooterContent.textSig ?? ""}`);
  }
  if (options.titlePg) {
    parts.push("titlePg");
  }
  if (options.theme) {
    parts.push(`thm:${options.theme.name ?? "default"}`);
  }
  if (options.pageBorders) {
    parts.push(`pb:${JSON.stringify(options.pageBorders)}`);
  }
  if (options.showMarginGuides === true) {
    parts.push(`mg:${options.marginGuideColor ?? DEFAULT_MARGIN_GUIDE_COLOR}`);
  }
  if (options.headerDistance !== undefined) {
    parts.push(`hd:${options.headerDistance}`);
  }
  if (options.footerDistance !== undefined) {
    parts.push(`fd:${options.footerDistance}`);
  }
  if (options.watermark) {
    parts.push(`wm:${JSON.stringify(options.watermark)}`);
  }
  if (options.watermarkImageSrc !== undefined) {
    parts.push(`wmsrc:${options.watermarkImageSrc}`);
  }
  if (options.watermarkByHeaderRId) {
    const entries = [];
    for (const [rId, wm] of options.watermarkByHeaderRId) {
      entries.push([rId, wm]);
    }
    entries.sort(([a], [b]) => a.localeCompare(b));
    parts.push(`wm-map:${JSON.stringify(entries)}`);
  }
  return parts.join("|");
}
function sortedMapFingerprint(prefix, map) {
  if (!map || map.size === 0) {
    return [];
  }
  const entries = [];
  for (const [key, value] of map) {
    entries.push(`${String(key)}=${String(value)}`);
  }
  entries.sort();
  return [`${prefix}:${entries.join(",")}`];
}
function computeFieldContextHash(options) {
  const parts = [];
  parts.push(...sortedMapFingerprint("section-pages", options.sectionPageCounts));
  if (options.runningStyleReferences?.size) {
    parts.push(JSON.stringify([...options.runningStyleReferences]));
  }
  return parts.join("|");
}
function applyContainerStyles(container, pageGap) {
  container.style.display = "flex";
  container.style.flexDirection = "column";
  container.style.alignItems = "center";
  container.style.gap = `${pageGap}px`;
  container.style.padding = "0";
  container.style.backgroundColor = "transparent";
}
var VIRTUALIZATION_BUFFER = 1;
var VIRTUALIZATION_ROOT_MARGIN_PX = 1000;
var VIRTUALIZATION_RETAIN_MARGIN_PERCENT = 300;
var INITIAL_EAGER_RENDER_PAGES = 3;
var VIRTUALIZATION_THRESHOLD = 8;
function renderPages(pages, container, options = {}) {
  const totalPages = pages.length;
  const pageGap = options.pageGap ?? 24;
  const pc = container;
  const prevState = pc.__pageRenderState;
  const currentOptionsHash = computeOptionsHash(options);
  const currentFieldContextHash = computeFieldContextHash(options);
  const useVirtualization = totalPages >= VIRTUALIZATION_THRESHOLD;
  const canIncremental = prevState && prevState.optionsHash === currentOptionsHash && useVirtualization;
  if (canIncremental) {
    const prevShells = prevState.pageStates;
    const prevDataMap = prevState.pageDataMap;
    const observers = pc.__pageObservers;
    const totalPagesChanged = prevState.totalPages !== totalPages;
    const fieldContextChanged = prevState.fieldContextHash !== currentFieldContextHash;
    const commonCount = Math.min(prevShells.length, pages.length);
    for (let i = 0;i < commonCount; i++) {
      const prev = prevShells[i];
      const page = pages[i];
      const data = prevDataMap.get(prev.element);
      if (!data) {
        continue;
      }
      const oldPage = data.page;
      data.page = page;
      if (!data.rendered) {
        prev.fingerprint = null;
        prev.renderFingerprint = null;
        applyPageStyles(prev.element, page.size.w, page.size.h, options);
        syncPageBorderOverlay(prev.element, page, options, options.document ?? document);
        syncPageMarginGuideOverlay(prev.element, page, options, options.document ?? document);
        prev.element.dataset["pageNumber"] = String(page.number);
        continue;
      }
      const pageFootnotes = options.footnotesByPage?.get(page.number);
      const newFp = computePageFingerprint(page, options.blockLookup, pageFootnotes);
      if (prev.fingerprint === newFp && !totalPagesChanged && !fieldContextChanged) {
        continue;
      }
      const shell = prev.element;
      const pageContextChanged = totalPagesChanged || fieldContextChanged;
      if (pageContextChanged) {
        clearRenderedPage(shell);
        data.rendered = false;
        populatePageShell(shell, prevDataMap, totalPages, options);
        applyPageStyles(shell, page.size.w, page.size.h, options);
        syncPageBorderOverlay(shell, page, options, options.document ?? document);
        syncPageMarginGuideOverlay(shell, page, options, options.document ?? document);
        shell.dataset["pageNumber"] = String(page.number);
        continue;
      }
      const newRenderFp = computePageRenderFingerprint(page, options.blockLookup, pageFootnotes);
      const renderChanged = prev.renderFingerprint !== newRenderFp;
      const positionsSynced = !renderChanged && syncRenderedPmPositionData(shell, oldPage, data.page);
      if (!positionsSynced) {
        repopulatePageContent(shell, prevDataMap, totalPages, options);
      }
      prev.fingerprint = newFp;
      prev.renderFingerprint = newRenderFp;
      applyPageStyles(shell, page.size.w, page.size.h, options);
      syncPageBorderOverlay(shell, page, options, options.document ?? document);
      syncPageMarginGuideOverlay(shell, page, options, options.document ?? document);
      shell.dataset["pageNumber"] = String(page.number);
    }
    if (pages.length > prevShells.length) {
      const doc = options.document ?? document;
      for (let i = prevShells.length;i < pages.length; i++) {
        const page = pages[i];
        const pageEl = doc.createElement("div");
        pageEl.className = options.pageClassName ?? PAGE_CLASS_NAMES.page;
        pageEl.dataset["pageNumber"] = String(page.number);
        pageEl.dataset["pageIndex"] = String(i);
        applyPageStyles(pageEl, page.size.w, page.size.h, options);
        syncPageBorderOverlay(pageEl, page, options, doc);
        syncPageMarginGuideOverlay(pageEl, page, options, doc);
        container.append(pageEl);
        prevShells.push({
          element: pageEl,
          fingerprint: null,
          renderFingerprint: null
        });
        prevDataMap.set(pageEl, { page, index: i, rendered: false });
        observers?.populate.observe(pageEl);
        observers?.retain.observe(pageEl);
      }
    }
    if (pages.length < prevShells.length) {
      for (let i = prevShells.length - 1;i >= pages.length; i--) {
        const shell = prevShells[i].element;
        observers?.populate.unobserve(shell);
        observers?.retain.unobserve(shell);
        prevState.retainedShells.delete(shell);
        prevDataMap.delete(shell);
        removeRenderedPage(shell);
      }
      prevShells.length = pages.length;
    }
    for (let i = 0;i < prevShells.length; i++) {
      const data = prevDataMap.get(prevShells[i].element);
      if (data) {
        data.index = i;
      }
    }
    prevState.totalPages = totalPages;
    prevState.fieldContextHash = currentFieldContextHash;
    prevState.currentOptions = options;
    emitPainterPainted(container);
    return;
  }
  const prevObservers = pc.__pageObservers;
  if (prevObservers) {
    prevObservers.detachJumpListener?.();
    prevObservers.populate.disconnect();
    prevObservers.retain.disconnect();
    delete pc.__pageObservers;
  }
  const pageShellClass = options.pageClassName ?? PAGE_CLASS_NAMES.page;
  const isPageShell = (el) => el.className.split(/\s+/u).includes(pageShellClass);
  const existingChildren = Array.from(container.children);
  const overlayBefore = existingChildren.find((el) => !isPageShell(el)) ?? null;
  for (const el of existingChildren) {
    if (isPageShell(el)) {
      removeRenderedPage(el);
    }
  }
  delete pc.__pageRenderState;
  applyContainerStyles(container, pageGap);
  const pageShells = [];
  for (let i = 0;i < pages.length; i++) {
    const page = pages[i];
    let pageEl;
    if (!useVirtualization) {
      const { context, pageOptions } = buildPageRenderArgs(page, totalPages, options);
      pageEl = renderPage(page, context, pageOptions);
    } else {
      const doc = options.document ?? document;
      pageEl = doc.createElement("div");
      pageEl.className = options.pageClassName ?? PAGE_CLASS_NAMES.page;
      pageEl.dataset["pageNumber"] = String(page.number);
      pageEl.dataset["pageIndex"] = String(i);
      applyPageStyles(pageEl, page.size.w, page.size.h, options);
      syncPageBorderOverlay(pageEl, page, options, doc);
      syncPageMarginGuideOverlay(pageEl, page, options, doc);
    }
    container.insertBefore(pageEl, overlayBefore);
    pageShells.push(pageEl);
  }
  if (!useVirtualization) {
    emitPainterPainted(container);
    return;
  }
  const pageDataMap = new Map;
  for (let i = 0;i < pages.length; i++) {
    pageDataMap.set(pageShells[i], {
      page: pages[i],
      index: i,
      rendered: false
    });
  }
  const observerRoot = getEditorScrollRoot(container);
  const populate = new IntersectionObserver((entries) => {
    const renderState = pc.__pageRenderState;
    if (!renderState) {
      return;
    }
    for (const entry of entries) {
      if (!(entry.target instanceof HTMLElement) || !entry.isIntersecting) {
        continue;
      }
      const data = renderState.pageDataMap.get(entry.target);
      if (data) {
        populatePageRange(renderState, data.index);
      }
    }
  }, {
    root: observerRoot,
    rootMargin: `${VIRTUALIZATION_ROOT_MARGIN_PX}px 0px ${VIRTUALIZATION_ROOT_MARGIN_PX}px 0px`
  });
  const retain = new IntersectionObserver((entries) => {
    const renderState = pc.__pageRenderState;
    if (!renderState) {
      return;
    }
    for (const entry of entries) {
      if (!(entry.target instanceof HTMLElement)) {
        continue;
      }
      if (entry.isIntersecting) {
        renderState.retainedShells.add(entry.target);
      } else {
        renderState.retainedShells.delete(entry.target);
      }
    }
    sweepUnretainedPages(container, renderState);
  }, {
    root: observerRoot,
    rootMargin: `${VIRTUALIZATION_RETAIN_MARGIN_PERCENT}% 0px ${VIRTUALIZATION_RETAIN_MARGIN_PERCENT}% 0px`
  });
  for (const shell of pageShells) {
    populate.observe(shell);
    retain.observe(shell);
  }
  pc.__pageObservers = {
    populate,
    retain,
    detachJumpListener: watchPageJumps(pc, observerRoot)
  };
  pc.__pageRenderState = {
    retainedShells: new Set,
    pageStates: pageShells.map((el) => ({
      element: el,
      fingerprint: null,
      renderFingerprint: null
    })),
    totalPages,
    optionsHash: currentOptionsHash,
    fieldContextHash: currentFieldContextHash,
    pageDataMap,
    currentOptions: options
  };
  const initialRenderCount = Math.min(pages.length, INITIAL_EAGER_RENDER_PAGES);
  for (let i = 0;i < initialRenderCount; i++) {
    populatePageShell(pageShells[i], pageDataMap, totalPages, options);
  }
  emitPainterPainted(container);
}
var PAINTER_PAINTED_EVENT = "painter:painted";
function emitPainterPainted(container) {
  const pageCount = container.querySelectorAll(`.${PAGE_CLASS_NAMES.page}`).length;
  const event = new CustomEvent(PAINTER_PAINTED_EVENT, {
    detail: { container, pageCount },
    bubbles: true,
    cancelable: false
  });
  container.dispatchEvent(event);
}
function populatePageShell(shell, pageDataMap, totalPages, options) {
  const data = pageDataMap.get(shell);
  if (!data || data.rendered) {
    return;
  }
  const { context, pageOptions } = buildPageRenderArgs(data.page, totalPages, options);
  const fullPageEl = renderPage(data.page, context, pageOptions);
  for (const stale of Array.from(shell.querySelectorAll(":scope > .layout-page-border"))) {
    releaseDisplayPageResources(stale);
    stale.remove();
  }
  while (fullPageEl.firstChild) {
    shell.append(fullPageEl.firstChild);
  }
  data.rendered = true;
  syncPageShellFingerprints(shell, data, options);
  const container = shell.parentElement;
  if (container instanceof HTMLElement) {
    emitPainterPainted(container);
  }
}
function watchPageJumps(container, root) {
  if (!root) {
    return;
  }
  let previousTop = 0;
  const onScroll = () => {
    if (!root.contains(container)) {
      root.removeEventListener("scroll", onScroll);
      return;
    }
    const top = root.scrollTop;
    const distance = Math.abs(top - previousTop);
    previousTop = top;
    const state = container.__pageRenderState;
    if (distance < VIRTUALIZATION_ROOT_MARGIN_PX || !state) {
      return;
    }
    const bounds = root.getBoundingClientRect();
    const center = (bounds.top + bounds.bottom) / 2;
    let low = 0;
    let high = state.pageStates.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const shell = state.pageStates[middle].element;
      if (shell.getBoundingClientRect().bottom < center) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    if (low < state.pageStates.length) {
      populatePageRange(state, low);
    }
  };
  root.addEventListener("scroll", onScroll, { passive: true });
  return () => root.removeEventListener("scroll", onScroll);
}
function populatePageRange(state, index) {
  const first = Math.max(0, index - VIRTUALIZATION_BUFFER);
  const last = Math.min(state.pageStates.length - 1, index + VIRTUALIZATION_BUFFER);
  for (let i = first;i <= last; i++) {
    populatePageShell(state.pageStates[i].element, state.pageDataMap, state.totalPages, state.currentOptions);
  }
}
function sweepUnretainedPages(container, state) {
  const retainedIndices = [];
  for (const shell of state.retainedShells) {
    const data = state.pageDataMap.get(shell);
    if (data) {
      retainedIndices.push(data.index);
    }
  }
  if (retainedIndices.length === 0) {
    return;
  }
  let depopulated = false;
  for (const [el, data] of state.pageDataMap) {
    if (!data.rendered) {
      continue;
    }
    const keepRendered = retainedIndices.some((retainedIndex) => Math.abs(data.index - retainedIndex) <= VIRTUALIZATION_BUFFER + 1);
    if (!keepRendered) {
      depopulatePageShell(el, state.pageDataMap);
      depopulated = true;
    }
  }
  if (depopulated) {
    emitPainterPainted(container);
  }
}
function renderPagesAround(container, shell) {
  const state = container.__pageRenderState;
  const data = state?.pageDataMap.get(shell);
  if (!state || !data) {
    return;
  }
  populatePageRange(state, data.index);
}
function renderAllPagesNow(container) {
  const pc = container;
  const state = pc.__pageRenderState;
  if (!state) {
    return 0;
  }
  const { pageStates, totalPages, currentOptions, pageDataMap } = state;
  let populated = 0;
  for (const { element } of pageStates) {
    const data = pageDataMap.get(element);
    if (!data || data.rendered) {
      continue;
    }
    populatePageShell(element, pageDataMap, totalPages, currentOptions);
    populated++;
  }
  return populated;
}
function clearRenderedPage(shell) {
  releaseDisplayPageResources(shell);
  shell.innerHTML = "";
}
function removeRenderedPage(element) {
  releaseDisplayPageResources(element);
  element.remove();
}
function replaceRenderedPageElement(oldElement, newElement) {
  releaseDisplayPageResources(oldElement);
  oldElement.replaceWith(newElement);
}
function repopulatePageContent(shell, pageDataMap, totalPages, options) {
  const data = pageDataMap.get(shell);
  if (!data) {
    return;
  }
  const { context, pageOptions } = buildPageRenderArgs(data.page, totalPages, options);
  const fullPageEl = renderPage(data.page, context, pageOptions);
  const newContentEl = fullPageEl.querySelector(`.${PAGE_CLASS_NAMES.content}`);
  const oldContentEl = shell.querySelector(`.${PAGE_CLASS_NAMES.content}`);
  const newFontStyle = fullPageEl.querySelector(":scope > style");
  const oldFontStyle = shell.querySelector(":scope > style");
  if (newContentEl && oldContentEl) {
    if (newFontStyle && oldFontStyle) {
      replaceRenderedPageElement(oldFontStyle, newFontStyle);
    } else if (newFontStyle) {
      shell.prepend(newFontStyle);
    } else if (oldFontStyle) {
      removeRenderedPage(oldFontStyle);
    }
    if (!reconcileRenderedContent(oldContentEl, newContentEl))
      replaceRenderedPageElement(oldContentEl, newContentEl);
    syncPageWatermarkOverlay(shell, data.page, pageOptions, options.document ?? document);
    releaseDisplayPageResources(fullPageEl);
    return;
  }
  releaseDisplayPageResources(fullPageEl);
  clearRenderedPage(shell);
  data.rendered = false;
  populatePageShell(shell, pageDataMap, totalPages, options);
}
function syncRenderedPmPositionData(shell, oldPage, newPage) {
  const delta = getUniformPagePositionDelta(oldPage, newPage);
  if (delta === null) {
    return false;
  }
  if (delta === 0) {
    return true;
  }
  shiftPaintedPositions(shell, delta);
  return true;
}
function getUniformPagePositionDelta(oldPage, newPage) {
  if (oldPage.fragments.length !== newPage.fragments.length) {
    return null;
  }
  let delta = null;
  for (let i = 0;i < oldPage.fragments.length; i++) {
    const oldFragment = oldPage.fragments[i];
    const newFragment = newPage.fragments[i];
    if (!oldFragment || !newFragment) {
      return null;
    }
    if (oldFragment.kind !== newFragment.kind || oldFragment.blockId !== newFragment.blockId) {
      return null;
    }
    const startDelta = readPositionDelta(oldFragment.pmStart, newFragment.pmStart);
    if (startDelta !== null) {
      if (delta !== null && delta !== startDelta) {
        return null;
      }
      delta = startDelta;
    }
    const endDelta = readPositionDelta(oldFragment.pmEnd, newFragment.pmEnd);
    if (endDelta !== null) {
      if (delta !== null && delta !== endDelta) {
        return null;
      }
      delta = endDelta;
    }
  }
  return delta;
}
function readPositionDelta(previous, next) {
  if (previous === undefined && next === undefined) {
    return null;
  }
  if (previous === undefined || next === undefined) {
    return null;
  }
  return next - previous;
}
function syncPageShellFingerprints(shell, data, options) {
  const container = shell.parentElement;
  const pageState = container?.__pageRenderState?.pageStates[data.index];
  if (!pageState || pageState.element !== shell) {
    return;
  }
  const pageFootnotes = options.footnotesByPage?.get(data.page.number);
  pageState.fingerprint = computePageFingerprint(data.page, options.blockLookup, pageFootnotes);
  pageState.renderFingerprint = computePageRenderFingerprint(data.page, options.blockLookup, pageFootnotes);
}
function findPageShellForPmPos(container, pmPos) {
  const pc = container;
  const dataMap = pc.__pageRenderState?.pageDataMap;
  if (!dataMap || dataMap.size === 0) {
    return null;
  }
  let bestStartShell = null;
  let bestStart = Number.NEGATIVE_INFINITY;
  for (const [shell, entry] of dataMap) {
    let pageStart = Number.POSITIVE_INFINITY;
    let pageEnd = Number.NEGATIVE_INFINITY;
    for (const fragment of entry.page.fragments) {
      if (fragment.pmStart !== undefined && fragment.pmStart < pageStart) {
        pageStart = fragment.pmStart;
      }
      if (fragment.pmEnd !== undefined && fragment.pmEnd > pageEnd) {
        pageEnd = fragment.pmEnd;
      }
    }
    if (pageStart === Number.POSITIVE_INFINITY) {
      continue;
    }
    if (pageStart <= pmPos && pmPos < pageEnd) {
      return { element: shell, isExact: true };
    }
    if (pageStart <= pmPos && pageStart > bestStart) {
      bestStart = pageStart;
      bestStartShell = shell;
    }
  }
  return bestStartShell ? { element: bestStartShell, isExact: false } : null;
}
function depopulatePageShell(shell, pageDataMap) {
  const data = pageDataMap.get(shell);
  if (!data || !data.rendered) {
    return;
  }
  clearRenderedPage(shell);
  data.rendered = false;
  const container = shell.parentElement;
  const pageState = container?.__pageRenderState?.pageStates[data.index];
  if (pageState?.element === shell) {
    pageState.fingerprint = null;
    pageState.renderFingerprint = null;
  }
}
export {
  PAGE_CLASS_NAMES,
  PAINTER_PAINTED_EVENT,
  applySectionHeaderFooterOptions,
  calculateFootnoteAreaRenderHeight,
  computePageFingerprint,
  emuToPixels,
  findPageShellForPmPos,
  floatingTableReservesBand,
  footnoteAreaSeparatorWidthFraction,
  getDefaultPageFontFamily,
  isFloatingImageRun2 as isFloatingImageRun,
  renderAllPagesNow,
  renderFloatingImagesLayer,
  renderFootnoteArea,
  renderPage,
  renderPages,
  renderPagesAround,
  resolveAnchoredImagePosition,
  selectSectionHeaderFooterRIds
};
