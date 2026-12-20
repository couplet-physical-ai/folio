// src/layout-bridge/convert/paragraphConversion.ts
import { panic } from "better-result";
import { statesNoBorder } from "@stll/docx-core/model";
import { getFontAlternate } from "../../fonts/fontAlternates.js";
import { setParagraphFrame } from "../../layout-engine/paragraphFrame.js";
import { isFloatingImageRun } from "../../layout-engine/types.js";
import {
  expectParagraphAttrs,
  expectRunPropertyChangeMarkAttrs
} from "../../prosemirror/attrs/index.js";
import { expectBookmarkBoundaryAttrs } from "../../prosemirror/bookmarkBoundaryAttrs.js";
import { advanceVisibleListMarker } from "../../prosemirror/listMarker.js";
import { paragraphHoldsOnlySectionMark } from "../../prosemirror/sectionCarrier.js";
import { expectTextBoxAnchorAttrs } from "../../prosemirror/textBoxAnchorAttrs.js";
import { nextBlockId, twipsToPixels } from "./flowConversionShared.js";
import {
  paragraphAttrsWithListMarker
} from "./paragraphAttrs.js";
import {
  resolveParagraphMarkFormatting,
  resolveParagraphMarkOwnFormatting
} from "./paragraphMarkFormatting.js";
import { paragraphToRuns } from "./paragraphRuns.js";
import {
  resolveEastAsiaThemeFont,
  resolveWesternThemeFont
} from "./textFormattingConversion.js";
var DETACHED_WATERMARK_HOST_ATTR = "_detachedWatermarkHost";
var expectDetachedWatermarkHostAttr = (attrs) => {
  const value = Reflect.get(attrs, DETACHED_WATERMARK_HOST_ATTR);
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value !== "boolean") {
    panic(`Invalid ProseMirror detached watermark host attrs:
paragraph.attrs._detachedWatermarkHost: Expected a boolean.`);
  }
  return value;
};
var isAnchoredImageRun = (run) => run.kind === "image" && (run.position !== undefined || isFloatingImageRun(run));
function hasOnlyHiddenTextRuns(runs) {
  return runs.length > 0 && runs.every((run) => run.kind === "text" && run.hidden === true);
}
function hasVisibleParagraphPayload(attrs) {
  return attrs.listMarker !== undefined && !attrs.listMarkerHidden || attrs.borders?.top !== undefined || attrs.borders?.bottom !== undefined || attrs.borders?.left !== undefined || attrs.borders?.right !== undefined || attrs.borders?.between !== undefined || attrs.borders?.bar !== undefined || attrs.shading !== undefined;
}
function drawsParagraphBorder(borders) {
  if (!borders) {
    return false;
  }
  return [
    borders.top,
    borders.bottom,
    borders.left,
    borders.right,
    borders.between,
    borders.bar
  ].some((border) => border?.style !== undefined && !statesNoBorder(border.style));
}
function convertParagraph(node, startPos, options, flowBreaks) {
  return convertParagraphWithListMarker(node, startPos, options, paragraphListMarker(node, options), flowBreaks);
}
var holdsFormattingRevision = (node, pmAttrs) => {
  if ((pmAttrs._propertyChanges?.length ?? 0) > 0)
    return true;
  const runPropertyChange = node.type.schema.marks["runPropertyChange"];
  if (runPropertyChange === undefined)
    return false;
  let found = false;
  node.descendants((child) => {
    if (found)
      return false;
    const mark = runPropertyChange.isInSet(child.marks);
    if (mark && expectRunPropertyChangeMarkAttrs(mark).changes.length > 0)
      found = true;
    return !found;
  });
  return found;
};
function paragraphListMarker(node, options) {
  if (expectParagraphAttrs(node)._instructionContinues)
    return null;
  if (paragraphHoldsOnlySectionMark(node))
    return null;
  return advanceVisibleListMarker(expectParagraphAttrs(node), options.listCounterStreams).marker;
}
function convertParagraphWithListMarker(node, startPos, options, listMarker, flowBreaks) {
  const pmAttrs = expectParagraphAttrs(node);
  const runs = paragraphToRuns(node, startPos, options, flowBreaks);
  const attrs = paragraphAttrsWithListMarker(pmAttrs, listMarker, {
    theme: options.theme,
    fontAlternates: options.fontAlternates,
    defaultTabStopTwips: options.defaultTabStopTwips,
    doNotUseHTMLParagraphAutoSpacing: options.doNotUseHTMLParagraphAutoSpacing === true,
    paragraphMarkFormatting: () => resolveParagraphMarkFormatting(pmAttrs, options.styleResolver)
  });
  if (paragraphHoldsOnlySectionMark(node))
    delete attrs.listMarker;
  if (options.numberingTabIgnoresIndent && attrs.listMarker !== undefined) {
    attrs.listNumberingTabIgnoresIndent = true;
  }
  if (holdsFormattingRevision(node, pmAttrs))
    attrs.formattingRevision = true;
  if (options.defaultFont !== undefined) {
    attrs.defaultFontFamily ??= options.defaultFont;
  }
  const defaultFonts = options.styles?.docDefaults?.rPr?.fontFamily;
  const defaultEastAsiaFont = defaultFonts ? resolveEastAsiaThemeFont(defaultFonts, options.theme) : undefined;
  if (defaultEastAsiaFont !== undefined) {
    attrs.defaultEastAsiaFontFamily = defaultEastAsiaFont;
  }
  if (options.defaultSize !== undefined) {
    attrs.defaultFontSize ??= options.defaultSize;
  }
  if (options.lineBreakRules) {
    attrs.lineBreakRules = options.lineBreakRules;
  }
  if (options.justificationCompatibility) {
    attrs.justificationCompatibility = options.justificationCompatibility;
  }
  if (options.automaticHyphenation) {
    attrs.automaticHyphenation = options.automaticHyphenation;
  }
  const defaultTextFormatting = pmAttrs.defaultTextFormatting;
  if (runs.every((run) => options.storyKind === "headerFooter" && isAnchoredImageRun(run) || run.kind === "text" && run.text.trim().length === 0)) {
    const hasDirectParagraphFormatting = pmAttrs._originalFormatting && Object.entries(pmAttrs._originalFormatting).some(([key, value]) => key !== "runProperties" && value !== undefined && value !== null);
    if (hasDirectParagraphFormatting) {
      attrs.hasDirectParagraphFormatting = true;
    }
    const directParagraphMarkFormatting = pmAttrs._originalFormatting?.runProperties;
    if (directParagraphMarkFormatting && Object.values(directParagraphMarkFormatting).some((value) => value !== undefined && value !== null)) {
      attrs.hasDirectParagraphMarkFormatting = true;
    }
    const paragraphMarkFormatting = resolveParagraphMarkOwnFormatting(directParagraphMarkFormatting, options.styleResolver);
    if (paragraphMarkFormatting?.fontSize !== undefined) {
      attrs.defaultFontSize = paragraphMarkFormatting.fontSize / 2;
    }
    const paragraphMarkFontFamily = paragraphMarkFormatting?.fontFamily ? resolveWesternThemeFont(paragraphMarkFormatting.fontFamily, options.theme) : undefined;
    if (paragraphMarkFontFamily) {
      attrs.defaultFontFamily = paragraphMarkFontFamily;
      const alternate = getFontAlternate(paragraphMarkFontFamily, options.fontAlternates);
      if (alternate) {
        attrs.defaultAlternateFontFamily = alternate;
      }
    }
  }
  const isFullyHiddenParagraph = defaultTextFormatting?.hidden === true && (runs.length === 0 || hasOnlyHiddenTextRuns(runs));
  if (isFullyHiddenParagraph && attrs.listMarker !== undefined) {
    attrs.listMarkerHidden = true;
  }
  if (isFullyHiddenParagraph) {
    attrs.suppressEmptyParagraphHeight = true;
  }
  if (runs.length === 0 && expectDetachedWatermarkHostAttr(node.attrs)) {
    attrs.suppressEmptyParagraphHeight = false;
  }
  if (runs.length === 0 && pmAttrs._pageBreakCarrier === true && !hasVisibleParagraphPayload(attrs)) {
    attrs.suppressEmptyParagraphHeight = true;
  }
  const bookmarkNames = pmAttrs.bookmarks?.map((b) => b.name) ?? [];
  node.descendants((child) => {
    if (child.type.name !== "bookmarkBoundary")
      return true;
    const marker = expectBookmarkBoundaryAttrs(child);
    if (marker.type === "start")
      bookmarkNames.push(marker.name);
    return false;
  });
  const block = {
    kind: "paragraph",
    id: nextBlockId(),
    runs,
    attrs,
    ...pmAttrs.paraId ? { paraId: pmAttrs.paraId } : {},
    ...bookmarkNames && bookmarkNames.length > 0 ? { bookmarks: bookmarkNames } : {},
    pmStart: startPos,
    pmEnd: startPos + node.nodeSize
  };
  const frame = pmAttrs._originalFormatting?.frame;
  if (frame !== undefined && frame.dropCap !== "drop" && frame.dropCap !== "margin") {
    setParagraphFrame(block, {
      ...frame.width !== undefined ? { width: twipsToPixels(frame.width) } : {},
      ...frame.height !== undefined ? { height: twipsToPixels(frame.height) } : {},
      ...frame.hSpace !== undefined ? { hSpace: twipsToPixels(frame.hSpace) } : {},
      ...frame.vSpace !== undefined ? { vSpace: twipsToPixels(frame.vSpace) } : {},
      ...frame.hAnchor !== undefined ? { hAnchor: frame.hAnchor } : {},
      ...frame.vAnchor !== undefined ? { vAnchor: frame.vAnchor } : {},
      ...frame.x !== undefined ? { x: twipsToPixels(frame.x) } : {},
      ...frame.y !== undefined ? { y: twipsToPixels(frame.y) } : {},
      ...frame.xAlign !== undefined ? { xAlign: frame.xAlign } : {},
      ...frame.yAlign !== undefined ? { yAlign: frame.yAlign } : {},
      ...frame.wrap !== undefined ? { wrap: frame.wrap } : {}
    });
  }
  node.descendants((child) => {
    if (child.type.name !== "textBoxAnchor") {
      return true;
    }
    options.textBoxAnchorBlockIds.set(expectTextBoxAnchorAttrs(child).anchorId, block.id);
    return false;
  });
  return block;
}
export {
  convertParagraph,
  convertParagraphWithListMarker,
  drawsParagraphBorder,
  hasVisibleParagraphPayload,
  isAnchoredImageRun,
  paragraphListMarker
};
