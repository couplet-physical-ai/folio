// src/layout-engine/measure/tableCellFloating.ts
import { emuToPixels } from "../../utils/units.js";
import {
  isFloatingImageRun,
  resolveTableCellPadding
} from "../types.js";
import { clampFloatingWrapMargins } from "./clampFloatingWrapMargins.js";
import {
  createTableCellFlowState,
  placeTableCellBlock
} from "./tableCellFlow.js";
var tableCellFloatingTextBoxOrigin = ({
  block,
  anchorTop,
  contentWidth
}) => {
  const horizontal = block.position?.horizontal;
  const vertical = block.position?.vertical;
  let x = 0;
  if (horizontal?.posOffset !== undefined) {
    x = emuToPixels(horizontal.posOffset);
  } else if (horizontal?.align === "center") {
    x = (contentWidth - block.width) / 2;
  } else if (horizontal?.align === "right" || horizontal?.align === "outside") {
    x = contentWidth - block.width;
  }
  return {
    x,
    y: anchorTop + (vertical?.posOffset === undefined ? 0 : emuToPixels(vertical.posOffset))
  };
};
var resolveCellScopedPosition = ({
  run,
  paragraphY,
  contentWidth
}) => {
  const position = run.position;
  let side = "left";
  let x = 0;
  if (position?.horizontal) {
    const horizontal = position.horizontal;
    if (horizontal.align === "right") {
      side = "right";
      x = contentWidth - run.width;
    } else if (horizontal.align === "center") {
      x = (contentWidth - run.width) / 2;
    } else if (horizontal.posOffset !== undefined) {
      x = emuToPixels(horizontal.posOffset);
      side = x > contentWidth / 2 ? "right" : "left";
    }
  } else if (run.cssFloat === "right") {
    side = "right";
    x = contentWidth - run.width;
  }
  let y = paragraphY;
  if (position?.vertical) {
    const vertical = position.vertical;
    if (vertical.posOffset !== undefined) {
      const originY = vertical.relativeTo === "margin" || vertical.relativeTo === "page" ? 0 : paragraphY;
      y = originY + emuToPixels(vertical.posOffset);
    } else if (vertical.align === "top") {
      y = 0;
    }
  }
  return {
    side,
    x,
    y
  };
};
function getTableCellContentWidth(cell, cellMeasure) {
  const { left: padLeft, right: padRight } = resolveTableCellPadding(cell);
  return Math.max(0, cellMeasure.width - padLeft - padRight);
}
function getTableCellFloatingImages(cell, cellMeasure, contentWidth, resolvePosition) {
  const result = [];
  const flowState = createTableCellFlowState({
    blocks: cell.blocks,
    gaps: cellMeasure.gaps
  });
  for (let blockIndex = 0;blockIndex < cell.blocks.length; blockIndex++) {
    const block = cell.blocks[blockIndex];
    const blockMeasure = cellMeasure.blocks[blockIndex];
    if (!block || !blockMeasure) {
      continue;
    }
    const placement = placeTableCellBlock(flowState, block, blockMeasure);
    if (block.kind !== "paragraph") {
      continue;
    }
    for (const run of block.runs) {
      if (run.kind !== "image" || !isFloatingImageRun(run)) {
        continue;
      }
      const distTop = run.distTop ?? 0;
      const distBottom = run.distBottom ?? 0;
      const distLeft = run.distLeft ?? 12;
      const distRight = run.distRight ?? 12;
      const verticalOriginY = run.position?.vertical?.relativeTo === "paragraph" ? placement.top : placement.contentTop;
      if (run.layoutInCell === false && !resolvePosition) {
        continue;
      }
      const resolved = run.layoutInCell === false && resolvePosition ? resolvePosition(run, verticalOriginY) : resolveCellScopedPosition({
        run,
        paragraphY: verticalOriginY,
        contentWidth
      });
      let wrapText = "bothSides";
      if (run.cssFloat === "left") {
        wrapText = "right";
      } else if (run.cssFloat === "right") {
        wrapText = "left";
      }
      result.push({
        src: run.src,
        ...run.preview ? { preview: run.preview } : {},
        width: run.width,
        height: run.height,
        ...run.alt !== undefined ? { alt: run.alt } : {},
        ...run.transform !== undefined ? { transform: run.transform } : {},
        ...run.opacity != null ? { opacity: run.opacity } : {},
        ...run.brightness != null ? { brightness: run.brightness } : {},
        ...run.contrast != null ? { contrast: run.contrast } : {},
        ...run.cropTop != null ? { cropTop: run.cropTop } : {},
        ...run.cropRight != null ? { cropRight: run.cropRight } : {},
        ...run.cropBottom != null ? { cropBottom: run.cropBottom } : {},
        ...run.cropLeft != null ? { cropLeft: run.cropLeft } : {},
        x: resolved.x,
        y: resolved.y,
        side: resolved.side,
        distTop,
        distBottom,
        distLeft,
        distRight,
        wrapText,
        ...run.wrapType !== undefined ? { wrapType: run.wrapType } : {},
        ...run.pmStart !== undefined ? { pmStart: run.pmStart } : {},
        ...run.pmEnd !== undefined ? { pmEnd: run.pmEnd } : {},
        anchor: { block, run }
      });
    }
  }
  return result;
}
function tableCellFloatingZone(img, contentWidth) {
  if (img.wrapType === "behind" || img.wrapType === "inFront") {
    return;
  }
  const rectLeft = img.x - img.distLeft;
  const rectRight = img.x + img.width + img.distRight;
  const topY = img.y - img.distTop;
  const bottomY = img.y + img.height + img.distBottom;
  const belowPicture = {
    leftMargin: 0,
    rightMargin: 0,
    topY,
    bottomY,
    fullWidthBlock: true
  };
  if (img.wrapType === "topAndBottom") {
    return belowPicture;
  }
  let leftMargin = 0;
  let rightMargin = 0;
  const wrapText = img.wrapText ?? "bothSides";
  if (wrapText === "right") {
    leftMargin = rectRight;
  } else if (wrapText === "left") {
    rightMargin = contentWidth - rectLeft;
  } else if (img.side === "left") {
    leftMargin = rectRight;
  } else {
    rightMargin = contentWidth - rectLeft;
  }
  const overlapsContent = rectRight > 0 && rectLeft < contentWidth;
  if (overlapsContent && Math.max(leftMargin, rightMargin) >= contentWidth) {
    return belowPicture;
  }
  const clamped = clampFloatingWrapMargins(leftMargin, rightMargin, contentWidth);
  return {
    leftMargin: clamped.leftMargin,
    rightMargin: clamped.rightMargin,
    topY,
    bottomY
  };
}
function buildTableCellFloatingZones(floatingImages, contentWidth) {
  const zones = [];
  for (const img of floatingImages) {
    const zone = tableCellFloatingZone(img, contentWidth);
    if (zone !== undefined) {
      zones.push(zone);
    }
  }
  return zones;
}
export {
  buildTableCellFloatingZones,
  getTableCellContentWidth,
  getTableCellFloatingImages,
  tableCellFloatingTextBoxOrigin
};
