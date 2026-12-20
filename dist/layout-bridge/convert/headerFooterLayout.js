// src/layout-bridge/convert/headerFooterLayout.ts
import { cloneParagraphWithPropertySource } from "../../docx/paragraphPropertySource.js";
import {
  headerFooterHoldsSpacing,
  isPositionedHeaderFooterTextBoxBlock,
  isVisuallyEmptyParagraph,
  preservesInheritedSpacing,
  resolveHeaderFooterFloatingTablePosition,
  resolveHeaderFooterFloatTop,
  resolveHeaderFooterTextBoxPosition
} from "../../layout-engine/measure/headerFooterPlacement.js";
import { NO_FIELD_VALUES } from "../../layout-engine/measure/measureParagraph.js";
import { measureSignature } from "../../layout-engine/measure/measureSignature.js";
import { collapseStoryParagraphSpacing } from "../../layout-engine/measure/storyParagraphSpacing.js";
import { resolveEffectiveParagraphSpacingTree } from "../../layout-engine/paragraphSpacing.js";
import { isTextWrappingFloatingImageRun } from "../../layout-engine/types.js";
import {
  headerFooterToProseDoc
} from "../../prosemirror/conversion/toProseDoc.js";
import { projectStoryMarkupView } from "../../prosemirror/markupViewProjection.js";
import { emuToPixels } from "../../utils/units.js";
import { ALT_CHUNK_CONTENT } from "./flowConversionShared.js";
import { limitHeaderFooterStory } from "./headerFooterStoryLimit.js";
import { remapMarkupViewBlocks } from "./markupViewFlow.js";
import { isAnchoredImageRun } from "./paragraphConversion.js";
import { toFlowBlocks } from "./toFlowBlocks.js";
var DETACHED_WATERMARK_HOST = Symbol.for("stll.detachedWatermarkHost");
var headerFooterToProseDocWithDetachedWatermarkHost = (headerFooter, options) => {
  const markedContent = headerFooter.content.map((block, blockIndex) => {
    if (blockIndex !== headerFooter.watermarkBlockIndex || block.type !== "paragraph") {
      return block;
    }
    const marked = cloneParagraphWithPropertySource(block, {});
    Reflect.set(marked, DETACHED_WATERMARK_HOST, true);
    return marked;
  });
  return headerFooterToProseDoc(markedContent, options);
};
function hasAuthoredVisualContent(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  const attrs = block.attrs;
  if (!attrs) {
    return false;
  }
  if (attrs.borders?.top || attrs.borders?.bottom) {
    return true;
  }
  if (attrs.spacingExplicit?.before || attrs.spacingExplicit?.after) {
    return true;
  }
  return false;
}
function normalizeHeaderFooterMeasureBlocks(blocks, section = "header") {
  return normalizeFlowBlockArray(blocks, {
    suppressTrailingEmptyAfterTable: section === "header"
  });
}
function normalizeFlowBlockArray(blocks, normalization) {
  return blocks.map((block, index) => {
    if (block.kind === "table") {
      return normalizeTableBlock(block);
    }
    if (block.kind !== "paragraph") {
      return block;
    }
    const isTrailingEmpty = normalization.suppressTrailingEmptyAfterTable && block.runs.length === 0 && isCanonicalTrailingEmptyParagraphAfterTable(blocks, index);
    const stripsBefore = block.attrs?.spacing?.before != null && !headerFooterHoldsSpacing(block, "before");
    const stripsAfter = block.attrs?.spacing?.after != null && !headerFooterHoldsSpacing(block, "after");
    const stripsSpacing = stripsBefore || stripsAfter;
    const stripsImages = block.runs.some(isAnchoredImageRun);
    if (!stripsSpacing && !stripsImages && !isTrailingEmpty) {
      return block;
    }
    let inlineRuns = block.runs;
    if (stripsImages) {
      inlineRuns = block.runs.filter((r) => !isAnchoredImageRun(r));
      if (inlineRuns.length === 0) {
        inlineRuns = [{ kind: "text", text: "" }];
      }
    }
    let attrs = block.attrs;
    if (stripsSpacing && attrs?.spacing) {
      const newSpacing = { ...attrs.spacing };
      if (stripsBefore) {
        delete newSpacing.before;
      }
      if (stripsAfter) {
        delete newSpacing.after;
      }
      attrs = { ...attrs, spacing: newSpacing };
    }
    if (isTrailingEmpty) {
      attrs = { ...attrs, suppressEmptyParagraphHeight: true };
    }
    return attrs ? { ...block, runs: inlineRuns, attrs } : { ...block, runs: inlineRuns };
  });
}
function isCanonicalTrailingEmptyParagraphAfterTable(blocks, index) {
  const cur = blocks[index];
  const prev = blocks[index - 1];
  return index === blocks.length - 1 && prev?.kind === "table" && cur?.kind === "paragraph" && cur.attrs?.suppressEmptyParagraphHeight !== false && !preservesInheritedSpacing(cur) && isVisuallyEmptyParagraph(cur) && !hasAuthoredVisualContent(cur);
}
function isPaintlessParagraph(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  return block.runs.every((run) => run.kind === "text" && run.text.trim().length === 0 || run.kind === "tab" || run.kind === "lineBreak");
}
function normalizeTableBlock(block) {
  const blockState = { changed: false };
  const rows = block.rows.map((row) => {
    const rowState = { changed: false };
    const cells = row.cells.map((cell) => {
      const normalizedBlocks = normalizeFlowBlockArray(cell.blocks, {
        suppressTrailingEmptyAfterTable: true
      });
      const cellChanged = normalizedBlocks.some((normalizedBlock, idx) => normalizedBlock !== cell.blocks[idx]);
      if (!cellChanged) {
        return cell;
      }
      rowState.changed = true;
      return { ...cell, blocks: normalizedBlocks };
    });
    if (!rowState.changed) {
      return row;
    }
    blockState.changed = true;
    return { ...row, cells };
  });
  return blockState.changed ? { ...block, rows } : block;
}
function getPositionAlignment(axis) {
  return axis?.align ?? axis?.alignment;
}
function headerFooterLayoutInfo({ section, pageSize, margins }, flowHeight) {
  return {
    flowLeft: margins.left,
    flowTop: section === "header" ? margins.header ?? 48 : pageSize.h - (margins.footer ?? 48) - flowHeight,
    contentWidth: pageSize.w - margins.left - margins.right,
    pageWidth: pageSize.w,
    pageHeight: pageSize.h,
    margins
  };
}
function floatIntersectsPageBand(blockTop, blockBottom, { flowTop, pageHeight }) {
  return blockBottom > -flowTop && blockTop < pageHeight - flowTop;
}
function isBehindDocImageBlock(block) {
  return block.kind === "image" && block.anchor?.behindDoc === true;
}
function calculateHeaderFooterVisualBounds(blocks, measures, flowHeight, metrics) {
  const layout = headerFooterLayoutInfo(metrics, flowHeight);
  const paragraphTopById = new Map;
  let visualTop = 0;
  let visualBottom = flowHeight;
  let cursorY = 0;
  for (let i = 0;i < blocks.length; i++) {
    const block = blocks[i];
    const measure = measures[i];
    if (!block || !measure) {
      continue;
    }
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const paragraphStartY = cursorY;
      paragraphTopById.set(block.id, paragraphStartY);
      const paragraphBottomY = paragraphStartY + measure.totalHeight;
      visualTop = Math.min(visualTop, paragraphStartY);
      visualBottom = Math.max(visualBottom, paragraphBottomY);
      for (const run of block.runs) {
        if (run.kind !== "image") {
          continue;
        }
        if (!isAnchoredImageRun(run)) {
          continue;
        }
        const runTop = resolveHeaderFooterFloatTop({
          height: run.height,
          paragraphY: paragraphStartY,
          position: run.position ?? {}
        }, layout);
        const runBottom = runTop + run.height;
        if (!floatIntersectsPageBand(runTop, runBottom, layout)) {
          continue;
        }
        visualTop = Math.min(visualTop, runTop);
        visualBottom = Math.max(visualBottom, runBottom);
      }
      cursorY = paragraphBottomY;
    } else {
      let blockHeight;
      let advancesCursor = true;
      if (block.kind === "table" && measure.kind === "table") {
        blockHeight = measure.totalHeight;
        if (block.floating) {
          advancesCursor = false;
        }
      } else if (block.kind === "image" && measure.kind === "image") {
        blockHeight = measure.height;
      } else if (block.kind === "textBox" && measure.kind === "textBox") {
        blockHeight = measure.height;
        if (isPositionedHeaderFooterTextBoxBlock(block)) {
          advancesCursor = false;
        }
      } else {
        continue;
      }
      if (advancesCursor) {
        const blockBottomY = cursorY + blockHeight;
        visualTop = Math.min(visualTop, cursorY);
        visualBottom = Math.max(visualBottom, blockBottomY);
        cursorY = blockBottomY;
      } else if (block.kind === "table" && block.floating && measure.kind === "table") {
        const { top: blockTop } = resolveHeaderFooterFloatingTablePosition(block.floating, measure, layout, cursorY);
        const blockBottom = blockTop + blockHeight;
        if (floatIntersectsPageBand(blockTop, blockBottom, layout)) {
          visualTop = Math.min(visualTop, blockTop);
          visualBottom = Math.max(visualBottom, blockBottom);
        }
      } else if (block.kind === "textBox" && isPositionedHeaderFooterTextBoxBlock(block) && measure.kind === "textBox") {
        const { top: blockTop } = resolveHeaderFooterTextBoxPosition({
          block,
          measure,
          flowY: cursorY,
          paragraphTopById,
          layout
        });
        const blockBottom = blockTop + measure.height;
        if (floatIntersectsPageBand(blockTop, blockBottom, layout)) {
          visualTop = Math.min(visualTop, blockTop);
          visualBottom = Math.max(visualBottom, blockBottom);
        }
      }
    }
  }
  return { visualTop, visualBottom };
}
function calculateHeaderFooterMarginPushBounds(blocks, measures, flowHeight, metrics) {
  const isPaintlessStory = blocks.length === 1 && blocks.every((block) => block.kind === "paragraph" && isPaintlessParagraph(block) && !hasAuthoredVisualContent(block) && block.attrs?.suppressEmptyParagraphHeight !== false && !preservesInheritedSpacing(block));
  if (isPaintlessStory) {
    return { top: 0, bottom: 0 };
  }
  const layout = headerFooterLayoutInfo(metrics, flowHeight);
  let top = 0;
  let bottom = 0;
  let cursorY = 0;
  for (let i = 0;i < blocks.length; i++) {
    const block = blocks[i];
    const measure = measures[i];
    if (!block || !measure) {
      continue;
    }
    if (isCanonicalTrailingEmptyParagraphAfterTable(blocks, i)) {
      continue;
    }
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const paragraphBottomY = cursorY + measure.totalHeight;
      top = Math.min(top, cursorY);
      bottom = Math.max(bottom, paragraphBottomY);
      cursorY = paragraphBottomY;
    } else if (isBehindDocImageBlock(block)) {
      continue;
    } else {
      let blockHeight;
      let advancesCursor = true;
      if (block.kind === "table" && measure.kind === "table") {
        blockHeight = measure.totalHeight;
        if (block.floating) {
          advancesCursor = false;
        }
      } else if (block.kind === "image" && measure.kind === "image") {
        if (block.anchor?.isAnchored) {
          continue;
        }
        blockHeight = measure.height;
      } else if (block.kind === "textBox" && measure.kind === "textBox") {
        if (isPositionedHeaderFooterTextBoxBlock(block)) {
          continue;
        }
        blockHeight = measure.height;
      } else {
        continue;
      }
      if (advancesCursor) {
        const blockBottomY = cursorY + blockHeight;
        top = Math.min(top, cursorY);
        bottom = Math.max(bottom, blockBottomY);
        cursorY = blockBottomY;
      } else if (block.kind === "table" && block.floating && measure.kind === "table" && metrics.section === "header") {
        const { top: blockTop } = resolveHeaderFooterFloatingTablePosition(block.floating, measure, layout, cursorY);
        top = Math.min(top, blockTop);
        bottom = Math.max(bottom, blockTop + blockHeight);
      }
    }
  }
  return { top, bottom };
}
function calculateHeaderFooterBodyTopClearance(blocks, flowHeight, metrics) {
  if (metrics.section !== "header") {
    return;
  }
  const layout = headerFooterLayoutInfo(metrics, flowHeight);
  let clearance = 0;
  for (const block of blocks) {
    if (block.kind !== "paragraph") {
      continue;
    }
    for (const run of block.runs) {
      if (run.kind !== "image" || run.wrapType !== "topAndBottom" || run.position?.vertical?.relativeTo !== "page" && run.position?.vertical?.relativeTo !== "margin") {
        continue;
      }
      const pageTop = layout.flowTop + resolveHeaderFooterFloatTop({ height: run.height, paragraphY: 0, position: run.position }, layout) - (run.distTop ?? 0);
      if (pageTop > metrics.margins.top) {
        continue;
      }
      const pageBottom = Math.min(metrics.pageSize.h, pageTop + (run.distTop ?? 0) + run.height + (run.distBottom ?? 0));
      clearance = Math.max(clearance, pageBottom);
    }
  }
  return clearance > 0 ? clearance : undefined;
}
function convertHeaderFooterToContent(headerFooter, contentWidth, metrics, options) {
  if (!headerFooter || headerFooter.content.length === 0) {
    return;
  }
  const proseDocOptions = {};
  if (options.styles) {
    proseDocOptions.styles = options.styles;
  }
  if (options.theme !== undefined) {
    proseDocOptions.theme = options.theme;
  }
  if (options.numbering !== undefined) {
    proseDocOptions.numbering = options.numbering;
  }
  const pmDoc = headerFooter.watermarkBlockIndex === undefined ? headerFooterToProseDoc(headerFooter.content, proseDocOptions) : headerFooterToProseDocWithDetachedWatermarkHost(headerFooter, proseDocOptions);
  return convertHeaderFooterPmDocToContent(pmDoc, contentWidth, metrics, options);
}
function convertHeaderFooterPmDocToContent(pmDoc, contentWidth, metrics, options) {
  if (!pmDoc || pmDoc.content.size === 0) {
    return;
  }
  const flowOptions = {
    storyKind: "headerFooter",
    altChunkContent: ALT_CHUNK_CONTENT.markerOnly,
    showCommentHighlights: options.showCommentHighlights !== false && options.markupView !== "no-markup" && options.markupView !== "original",
    ...options.altChunkMarkerText === undefined ? {} : { altChunkMarkerText: options.altChunkMarkerText }
  };
  if (options.mathPresentation !== undefined) {
    flowOptions.mathPresentation = options.mathPresentation;
  }
  if (options.defaultSize !== undefined) {
    flowOptions.defaultSize = options.defaultSize;
  }
  if (options.styles) {
    flowOptions.styles = options.styles;
  }
  if (options.theme !== undefined) {
    flowOptions.theme = options.theme;
  }
  if (options.embeddedFontFamilyMap !== undefined) {
    flowOptions.embeddedFontFamilyMap = options.embeddedFontFamilyMap;
  }
  if (options.documentFontFacts !== undefined) {
    flowOptions.documentFontFacts = options.documentFontFacts;
  }
  if (options.fontAlternates !== undefined) {
    flowOptions.fontAlternates = options.fontAlternates;
  }
  if (options.defaultTabStopTwips !== undefined) {
    flowOptions.defaultTabStopTwips = options.defaultTabStopTwips;
  }
  if (options.lineBreakRules) {
    flowOptions.lineBreakRules = options.lineBreakRules;
  }
  if (options.doNotUseHTMLParagraphAutoSpacing) {
    flowOptions.doNotUseHTMLParagraphAutoSpacing = true;
  }
  if (options.justificationCompatibility) {
    flowOptions.justificationCompatibility = options.justificationCompatibility;
  }
  if (options.tableIndentCompatibility) {
    flowOptions.tableIndentCompatibility = options.tableIndentCompatibility;
  }
  if (options.tableSideBorderAlignment) {
    flowOptions.tableSideBorderAlignment = options.tableSideBorderAlignment;
  }
  if (options.forceAnchorLayoutInCell !== undefined) {
    flowOptions.forceAnchorLayoutInCell = options.forceAnchorLayoutInCell;
  }
  if (options.automaticHyphenation) {
    flowOptions.automaticHyphenation = options.automaticHyphenation;
  }
  const markupView = options.markupView ?? "all-markup";
  const projection = projectStoryMarkupView({
    doc: pmDoc,
    markupView,
    styles: options.styles,
    numbering: options.numbering
  });
  const viewDoc = projection.type === "resolved" ? projection.doc : pmDoc;
  const flowBlocks = toFlowBlocks(viewDoc, flowOptions);
  const blocks = projection.type === "resolved" ? remapMarkupViewBlocks(flowBlocks, projection) : flowBlocks;
  return finalizeHeaderFooterContent(blocks, contentWidth, metrics, options);
}
function horizontalImageLeft({
  run,
  contentWidth,
  metrics
}) {
  const horizontal = run.position?.horizontal;
  if (horizontal?.posOffset !== undefined) {
    const frameLeft = horizontal.relativeTo === "page" ? -metrics.margins.left : 0;
    return frameLeft + emuToPixels(horizontal.posOffset);
  }
  const alignment = getPositionAlignment(horizontal);
  const frameWidth = horizontal?.relativeTo === "page" ? metrics.pageSize.w : contentWidth;
  const frameLeft = horizontal?.relativeTo === "page" ? -metrics.margins.left : 0;
  if (alignment === "center") {
    return frameLeft + (frameWidth - run.width) / 2;
  }
  if (alignment === "right" || alignment === "outside") {
    return frameLeft + frameWidth - run.width;
  }
  return frameLeft;
}
function reserveHeaderFooterFullWidthWrapBands({
  blocks,
  measures,
  contentWidth,
  metrics
}) {
  return measures.map((measure, index) => {
    const block = blocks[index];
    if (block?.kind !== "paragraph" || measure.kind !== "paragraph") {
      return measure;
    }
    let reservedHeight = 0;
    for (const run of block.runs) {
      if (run.kind !== "image" || !isTextWrappingFloatingImageRun(run)) {
        continue;
      }
      const relativeTo = run.position?.vertical?.relativeTo;
      if (relativeTo !== undefined && relativeTo !== "paragraph" && relativeTo !== "line") {
        continue;
      }
      const distLeft = run.distLeft ?? 0;
      const left = horizontalImageLeft({ run, contentWidth, metrics }) - distLeft;
      const right = left + run.width + distLeft + (run.distRight ?? 0);
      if (left > 0 || right < contentWidth) {
        continue;
      }
      const offset = emuToPixels(run.position?.vertical?.posOffset ?? 0);
      reservedHeight = Math.max(reservedHeight, Math.max(0, offset) + run.height + (run.distBottom ?? 0));
    }
    return reservedHeight > 0 ? { ...measure, totalHeight: measure.totalHeight + reservedHeight } : measure;
  });
}
function finalizeHeaderFooterContent(authoredBlocks, contentWidth, metrics, options) {
  if (authoredBlocks.length === 0) {
    return;
  }
  const blocks = resolveEffectiveParagraphSpacingTree(authoredBlocks);
  const blocksForMeasure = normalizeHeaderFooterMeasureBlocks(blocks, metrics.section);
  const fieldValues = options.resolveFields?.(blocksForMeasure) ?? NO_FIELD_VALUES;
  const measuredBlocks = collapseStoryParagraphSpacing({
    blocks: blocksForMeasure,
    measures: options.measureBlocks(blocksForMeasure, contentWidth, fieldValues),
    flowHeightOf: getHeaderFooterFlowMeasureHeight
  });
  const limited = limitHeaderFooterStory({
    blocks,
    measuredBlocks: blocksForMeasure,
    measures: reserveHeaderFooterFullWidthWrapBands({
      blocks,
      measures: measuredBlocks,
      contentWidth,
      metrics
    }),
    flowHeightOf: getHeaderFooterFlowMeasureHeight,
    pageHeight: metrics.pageSize.h
  });
  const storyBlocks = limited.blocks;
  const measures = limited.measures;
  let flowHeight = 0;
  for (let i = 0;i < measures.length; i++) {
    const m = measures[i];
    const b = storyBlocks[i];
    if (!m || !b) {
      continue;
    }
    flowHeight += getHeaderFooterFlowMeasureHeight(b, m);
  }
  const { visualTop, visualBottom } = calculateHeaderFooterVisualBounds(storyBlocks, measures, flowHeight, metrics);
  const { top: marginPushTop, bottom: marginPushBottom } = calculateHeaderFooterMarginPushBounds(storyBlocks, measures, flowHeight, metrics);
  const bodyTopClearance = calculateHeaderFooterBodyTopClearance(storyBlocks, flowHeight, metrics);
  return {
    blocks: storyBlocks,
    measures,
    height: flowHeight,
    visualTop,
    visualBottom,
    marginPushTop,
    marginPushBottom,
    ...bodyTopClearance !== undefined ? { bodyTopClearance } : {},
    textSig: computeHeaderFooterTextSig(storyBlocks, measures),
    ...options.rId ? { rId: options.rId } : {}
  };
}
function getHeaderFooterFlowMeasureHeight(block, measure) {
  if (block.kind === "paragraph" && measure.kind === "paragraph") {
    return measure.totalHeight;
  }
  if (block.kind === "table" && measure.kind === "table") {
    if (block.floating) {
      return 0;
    }
    return measure.totalHeight;
  }
  if (block.kind === "image" && measure.kind === "image") {
    if (block.anchor?.isAnchored) {
      return 0;
    }
    return measure.height;
  }
  if (block.kind === "textBox" && measure.kind === "textBox") {
    if (isPositionedHeaderFooterTextBoxBlock(block)) {
      return 0;
    }
    return measure.height;
  }
  return 0;
}
function computeHeaderFooterTextSig(blocks, measures) {
  return `${blocks.map(blockSig).join("|")}#${measures.map(measureSignature).join("|")}`;
}
function blockSig(b) {
  if (b.kind === "paragraph") {
    let text = `p:${serializeParagraphAttrs(b.attrs)}|`;
    for (const r of b.runs) {
      if (r.kind === "text") {
        text += `T:${r.text}|${serializeRunFmt(r)};`;
      } else if (r.kind === "tab") {
        text += `\\t|${serializeRunFmt(r)};`;
      } else if (r.kind === "lineBreak") {
        text += "\\n;";
      } else if (r.kind === "renderedPageBreak") {
        text += "R;";
      } else if (r.kind === "image") {
        text += `[i${r.width}x${r.height}|${r.src}|` + `${r.transform ?? ""}|${r.wrapType ?? ""}];`;
      } else if (r.kind === "math") {
        text += `M:${r.display}|${r.ommlXml};`;
      } else {
        text += `F:${r.fieldType}|${serializeRunFmt(r)};`;
      }
    }
    return text;
  }
  if (b.kind === "table") {
    const cellParts = [];
    for (const row of b.rows) {
      for (const cell of row.cells) {
        cellParts.push(cell.blocks.map(blockSig).join(","));
      }
    }
    return `t:${b.rows.length}:${cellParts.join("|")}`;
  }
  if (b.kind === "image") {
    return `i:${b.width}x${b.height}|${b.src}|` + `${b.transform ?? ""}|${b.anchor?.behindDoc ? "behind" : ""}`;
  }
  if (b.kind === "textBox") {
    const inner = b.blocks;
    if (Array.isArray(inner) && inner.length > 0) {
      return `tb:${inner.map(blockSig).join(",")}`;
    }
    return "tb";
  }
  return "";
}
function serializeParagraphAttrs(attrs) {
  if (!attrs) {
    return "";
  }
  const keys = [
    "alignment",
    "bidi",
    "suppressEmptyParagraphHeight",
    "indent",
    "spacing",
    "styleId",
    "borders",
    "shading",
    "contextualSpacing",
    "keepNext",
    "keepLines",
    "pageBreakBefore",
    "numPr",
    "listMarker",
    "listIsBullet",
    "listMarkerHidden",
    "listMarkerFormatting",
    "listMarkerAlignment",
    "listMarkerSuffix",
    "listLevelTabs",
    "tabs"
  ];
  const out = {};
  for (const k of keys) {
    const v = attrs[k];
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return JSON.stringify(out);
}
function serializeRunFmt(run) {
  const keys = [
    "bold",
    "italic",
    "underline",
    "strikethrough",
    "color",
    "highlightColor",
    "fontSize",
    "fontFamily",
    "alternateFontFamily",
    "hAnsiFontFamily",
    "hAnsiAlternateFontFamily",
    "eastAsiaFontFamily",
    "eastAsiaAlternateFontFamily",
    "eastAsiaHint",
    "complexScriptFontFamily",
    "complexScriptAlternateFontFamily",
    "complexScriptFontSize",
    "complexScriptBold",
    "complexScriptItalic",
    "forceComplexScript",
    "verticalAlign",
    "letterSpacing",
    "smallCaps",
    "allCaps"
  ];
  const out = {};
  for (const k of keys) {
    const v = run[k];
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return JSON.stringify(out);
}
export {
  calculateHeaderFooterBodyTopClearance,
  calculateHeaderFooterMarginPushBounds,
  calculateHeaderFooterVisualBounds,
  convertHeaderFooterPmDocToContent,
  convertHeaderFooterToContent,
  normalizeHeaderFooterMeasureBlocks,
  reserveHeaderFooterFullWidthWrapBands
};
