// src/layout-engine/measure/headerFooterPlacement.ts
import { emuToPixels } from "../../utils/units.js";
import { isFloatingTextBoxBlock } from "../types.js";
import { resolveFloatingTableX } from "./floatingTablePosition.js";
import { readTextBoxAnchorBlockId } from "./textBoxAnchor.js";
function isVisuallyEmptyParagraph(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  return block.runs.every((run) => run.kind === "text" && run.text.trim().length === 0);
}
function preservesInheritedSpacing(block) {
  if (!isVisuallyEmptyParagraph(block)) {
    return false;
  }
  return block.attrs?.styleId !== undefined || block.attrs?.hasDirectParagraphFormatting === true || block.attrs?.hasDirectParagraphMarkFormatting === true;
}
var headerFooterHoldsSpacing = (block, side) => block.attrs?.spacingExplicit?.[side] === true || preservesInheritedSpacing(block);
var headerFooterSpaceBefore = (block, measure) => measure.totalHeight > 0 && headerFooterHoldsSpacing(block, "before") ? block.attrs?.spacing?.before ?? 0 : 0;
function getPositionAlignment(position) {
  return position?.align ?? position?.alignment;
}
function resolveHeaderFooterHorizontalAnchorPoint(h, layout) {
  if (!h) {
    return { left: 0, alignment: "left" };
  }
  if (h.posOffset !== undefined) {
    const pageOffset = h.relativeTo === "page" ? -layout.flowLeft : 0;
    return { left: emuToPixels(h.posOffset) + pageOffset, alignment: "left" };
  }
  let align = getPositionAlignment(h);
  if (align === "inside") {
    align = "left";
  } else if (align === "outside") {
    align = "right";
  }
  const alignment = align === "center" || align === "right" ? align : "left";
  const frameWidth = h.relativeTo === "page" ? layout.pageWidth : layout.contentWidth;
  const frameLeft = h.relativeTo === "page" ? -layout.flowLeft : 0;
  if (alignment === "center") {
    return { left: frameLeft + frameWidth / 2, alignment };
  }
  if (alignment === "right") {
    return { left: frameLeft + frameWidth, alignment };
  }
  return { left: frameLeft, alignment };
}
function resolveHeaderFooterFloatTop(floatImg, layout) {
  const v = floatImg.position.vertical;
  if (!v) {
    return floatImg.paragraphY;
  }
  const align = getPositionAlignment(v);
  const offsetPx = v.posOffset !== undefined ? emuToPixels(v.posOffset) : undefined;
  if (v.relativeTo === "page") {
    if (offsetPx !== undefined) {
      return offsetPx - layout.flowTop;
    }
    if (align === "top") {
      return -layout.flowTop;
    }
    if (align === "bottom") {
      return layout.pageHeight - floatImg.height - layout.flowTop;
    }
    if (align === "center") {
      return (layout.pageHeight - floatImg.height) / 2 - layout.flowTop;
    }
  }
  if (v.relativeTo === "margin") {
    const marginTop = layout.margins.top;
    const marginHeight = layout.pageHeight - layout.margins.top - layout.margins.bottom;
    if (offsetPx !== undefined) {
      return marginTop + offsetPx - layout.flowTop;
    }
    if (align === "top") {
      return marginTop - layout.flowTop;
    }
    if (align === "bottom") {
      return marginTop + marginHeight - floatImg.height - layout.flowTop;
    }
    if (align === "center") {
      return marginTop + (marginHeight - floatImg.height) / 2 - layout.flowTop;
    }
  }
  if (offsetPx !== undefined) {
    return floatImg.paragraphY + offsetPx;
  }
  return floatImg.paragraphY;
}
function resolveHeaderFooterFloatingTablePosition(floating, measure, layout, sourceY) {
  const horzAnchor = floating.horzAnchor ?? "margin";
  const vertAnchor = floating.vertAnchor ?? "margin";
  const horzFrameWidth = horzAnchor === "page" ? layout.pageWidth : layout.contentWidth;
  const horzFrameOffset = horzAnchor === "page" ? -layout.flowLeft : 0;
  const vertFrameHeight = vertAnchor === "page" ? layout.pageHeight : layout.pageHeight - layout.margins.top - layout.margins.bottom;
  const vertFrameOffset = vertAnchor === "page" ? -layout.flowTop : layout.margins.top - layout.flowTop;
  const left = horzFrameOffset + resolveFloatingTableX(floating, undefined, measure.totalWidth, horzFrameWidth);
  if (vertAnchor === "text") {
    const offset = floating.tblpYSpec === undefined ? floating.tblpY : 0;
    return { left, top: sourceY + (offset ?? 0) };
  }
  let top = sourceY;
  if (floating.tblpYSpec === "top") {
    top = vertFrameOffset;
  } else if (floating.tblpYSpec === "bottom") {
    top = vertFrameOffset + vertFrameHeight - measure.totalHeight;
  } else if (floating.tblpYSpec === "center") {
    top = vertFrameOffset + (vertFrameHeight - measure.totalHeight) / 2;
  } else if (floating.tblpY !== undefined) {
    top = vertFrameOffset + floating.tblpY;
  }
  return { left, top };
}
function resolveHeaderFooterFloatLeftPx(width, h, layout) {
  const anchor = resolveHeaderFooterHorizontalAnchorPoint(h, layout);
  let widthFactor = 0;
  if (anchor.alignment === "right") {
    widthFactor = 1;
  } else if (anchor.alignment === "center") {
    widthFactor = 0.5;
  }
  return anchor.left - width * widthFactor;
}
function resolveHeaderFooterFloatLeft(width, h, layout) {
  const left = resolveHeaderFooterFloatLeftPx(width, h, layout);
  return left === 0 ? "0" : `${left}px`;
}
function resolveHeaderFooterIntrinsicFrameHorizontalPosition(h, layout) {
  const anchor = resolveHeaderFooterHorizontalAnchorPoint(h, layout);
  if (anchor.alignment === "center") {
    return { left: `${anchor.left}px`, transform: "translateX(-50%)" };
  }
  if (anchor.alignment === "right") {
    return { left: `${anchor.left}px`, transform: "translateX(-100%)" };
  }
  return { left: anchor.left === 0 ? "0" : `${anchor.left}px` };
}
function isPositionedHeaderFooterTextBoxBlock(block) {
  if (block.displayMode === "block" || block.displayMode === "inline") {
    return false;
  }
  return isFloatingTextBoxBlock(block);
}
function resolveHeaderFooterTextBoxPosition({
  block,
  measure,
  flowY,
  paragraphTopById,
  layout
}) {
  if (!block.position) {
    return { left: 0, top: flowY };
  }
  const anchorBlockId = readTextBoxAnchorBlockId(block);
  const paragraphY = block.position.vertical?.relativeTo === "paragraph" && anchorBlockId !== undefined ? paragraphTopById.get(anchorBlockId) ?? flowY : flowY;
  return {
    left: resolveHeaderFooterFloatLeftPx(measure.width, block.position.horizontal, layout),
    top: resolveHeaderFooterFloatTop({ height: measure.height, paragraphY, position: block.position }, layout)
  };
}
export {
  headerFooterHoldsSpacing,
  headerFooterSpaceBefore,
  isPositionedHeaderFooterTextBoxBlock,
  isVisuallyEmptyParagraph,
  preservesInheritedSpacing,
  resolveHeaderFooterFloatLeft,
  resolveHeaderFooterFloatLeftPx,
  resolveHeaderFooterFloatTop,
  resolveHeaderFooterFloatingTablePosition,
  resolveHeaderFooterIntrinsicFrameHorizontalPosition,
  resolveHeaderFooterTextBoxPosition
};
