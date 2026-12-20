// src/layout-painter/renderTable.ts
import { panic } from "better-result";
import {
  TEXT_DIRECTION_FLOW_BY_TOKEN
} from "@stll/docx-core/model";
import { CSS_BORDER_STROKE_PATTERNS } from "../display-list/build/strokes.js";
import { STROKE_DASH_FACTORS } from "../display-list/primitives.js";
import {
  tableCellBorderBands,
  tableCellBorderDash,
  tableCellBorderHatch,
  tableCellEdgeStrokeWidth
} from "../layout-engine/measure/tableBorderBands.js";
import {
  tableCellContentBox,
  tableCellTurnCentre
} from "../layout-engine/measure/tableCellContentBox.js";
import {
  buildTableCellFloatingZones,
  getTableCellContentWidth,
  getTableCellFloatingImages,
  tableCellFloatingTextBoxOrigin
} from "../layout-engine/measure/tableCellFloating.js";
import {
  walkTableCellFlow
} from "../layout-engine/measure/tableCellFlow.js";
import {
  buildTableCellGrid,
  buildTableCellPlacements,
  buildTableCellSideSegments,
  collapsedInteriorLeftBorderInset,
  effectiveCellBottomBorder,
  effectiveCellSideBorderAt,
  effectiveCellTopBorder,
  getSourceCellAt,
  getTableCellBorderInsets,
  getTableCellEdgeBands,
  getTableCellSpacingInsetsY,
  tableCellNeighbourAbove,
  tableCellPaintsTopEdge,
  tableCellShownRowSpan,
  tableCellSpansShownRowAfter
} from "../layout-engine/measure/tableCellGrid.js";
import { tableFragmentBottomBorders } from "../layout-engine/measure/tableFragmentBorderGeometry.js";
import {
  nestedTableMeasure,
  NO_NESTED_OPENINGS,
  tableFragmentMeasure,
  tableFragmentRowClips,
  tablePlacedCellAbove
} from "../layout-engine/measure/tableFragmentRows.js";
import { tableRowGapRects } from "../layout-engine/measure/tableGapFill.js";
import {
  resolveTableInlineOffset,
  resolveTableInlinePlacement
} from "../layout-engine/measure/tableInlinePlacement.js";
import { tableCellKeepsNoWrap } from "../layout-engine/measure/tableNoWrapWidths.js";
import {
  bandFromOrigin,
  intersectBands,
  isOutsideBand,
  repeatedHeaderRowTops,
  tableHasFloatingCellContent,
  tableRowPaintBottom
} from "../layout-engine/measure/tableVisibleBand.js";
import {
  isFloatingTextBoxBlock,
  resolveTableCellPadding
} from "../layout-engine/types.js";
import { LAYOUT_IMAGE_CLASSES } from "../render-dom/imageClassNames.js";
import { paintedStrokeWidth, paintsCssBorder } from "../utils/borderCss.js";
import { diagonalHatchGradient } from "../utils/diagonalHatch.js";
import {
  writePaintedRange,
  writePaintedTableStart
} from "../utils/paintedPositions.js";
import { repeatingStrokeGradient } from "../utils/repeatingStrokeGradient.js";
import { applySanitizedImageSrc } from "../utils/sanitizeImageSrc.js";
import {
  resolveAnchoredImagePosition
} from "./anchoredImagePosition.js";
import { borderStrokeToCss, resolveCssBorderStroke } from "./borderStroke.js";
import {
  getAutomaticTextColorForBackground,
  setAuthoredBackgroundColor,
  setAuthoredTextColor
} from "./documentColors.js";
import { paintedImageSource } from "./previewSvg.js";
import {
  applyImageVisualAttrs,
  hasImageCrop,
  hasImageVisualAttrs
} from "./renderImage.js";
import { renderParagraphFragment } from "./renderParagraph.js";
import { renderTextBoxFragment } from "./renderTextBox.js";
import { ownedRowBottomBorderOffsets } from "./tableRowPaintGeometry.js";
var TABLE_CLASS_NAMES = {
  table: "layout-table",
  row: "layout-table-row",
  cell: "layout-table-cell",
  cellContent: "layout-table-cell-content",
  resizeHandle: "layout-table-resize-handle",
  rowResizeHandle: "layout-table-row-resize-handle",
  tableEdgeHandleBottom: "layout-table-edge-handle-bottom",
  tableEdgeHandleRight: "layout-table-edge-handle-right"
};
var CELL_DIAGONAL_BORDER_CLASS = "layout-table-cell-diagonal-border";
var CELL_BOTTOM_BORDER_CLASS = "layout-table-cell-bottom-border";
var CELL_SIDE_BORDER_SEGMENT_CLASS = "layout-table-cell-side-border-segment";
var CELL_CENTERED_SIDE_RULE_CLASS = "layout-table-cell-centered-side-rule";
var TABLE_GAP_CLASS = "layout-table-gap";
var isSimpleSideRule = (border) => hasVisibleBorder(border) && tableCellBorderBands(border) === undefined && tableCellBorderHatch(border) === undefined;
var CELL_TEXT_ROTATION_DEGREES = {
  tb: 0,
  tbV: 0,
  rl: 90,
  rlV: 90,
  lrV: 90,
  lr: -90
};
var cellTextRotationDegrees = (direction) => direction === undefined ? 0 : CELL_TEXT_ROTATION_DEGREES[TEXT_DIRECTION_FLOW_BY_TOKEN[direction]];
var insetLengthCss = ({ percent, px }) => {
  if (percent === 0) {
    return `${px}px`;
  }
  return `calc(${percent}% ${px < 0 ? "-" : "+"} ${Math.abs(px)}px)`;
};
var cellContentClipPath = ({
  placement,
  band,
  cellWidth
}) => {
  let insets;
  switch (placement.rotation) {
    case 0: {
      const { left, top } = placement;
      insets = [
        { percent: 0, px: band.top - top },
        { percent: 100, px: left - cellWidth },
        { percent: 100, px: top - band.bottom },
        { percent: 0, px: -left }
      ];
      break;
    }
    case 90: {
      const { centerX, centerY } = placement;
      insets = [
        { percent: 50, px: centerX - cellWidth },
        { percent: 50, px: centerY - band.bottom },
        { percent: 50, px: -centerX },
        { percent: 50, px: band.top - centerY }
      ];
      break;
    }
    case -90: {
      const { centerX, centerY } = placement;
      insets = [
        { percent: 50, px: -centerX },
        { percent: 50, px: band.top - centerY },
        { percent: 50, px: centerX - cellWidth },
        { percent: 50, px: centerY - band.bottom }
      ];
      break;
    }
    default:
      return panic("unhandled cell content placement");
  }
  return `inset(${insets.map(insetLengthCss).join(" ")})`;
};
function renderCellContent({
  cell,
  cellMeasure,
  nested,
  context,
  doc,
  contentWidthOverride,
  pageContentPosition,
  visibleBand
}) {
  const contentEl = doc.createElement("div");
  contentEl.className = TABLE_CLASS_NAMES.cellContent;
  contentEl.style.position = "relative";
  const contentWidth = contentWidthOverride ?? getTableCellContentWidth(cell, cellMeasure);
  const cellPadding = resolveTableCellPadding(cell);
  contentEl.style.width = `${contentWidth}px`;
  const cellFloatingImages = getTableCellFloatingImages(cell, cellMeasure, contentWidth, pageContentPosition ? (run, paragraphY) => {
    const position = resolveAnchoredImagePosition(run, pageContentPosition.y + paragraphY, pageContentPosition.geometry);
    return {
      x: position.x - pageContentPosition.x,
      y: position.y - pageContentPosition.y,
      side: position.side
    };
  } : undefined);
  const floatingZones = buildTableCellFloatingZones(cellFloatingImages, contentWidth);
  const floatingLayers = [];
  if (cellFloatingImages.length > 0) {
    const floatingLayer = doc.createElement("div");
    floatingLayer.className = "layout-cell-floating-images-layer";
    floatingLayer.style.position = "absolute";
    floatingLayer.style.top = "0";
    floatingLayer.style.left = "0";
    floatingLayer.style.width = "100%";
    floatingLayer.style.height = "100%";
    floatingLayer.style.pointerEvents = "none";
    floatingLayer.style.zIndex = "10";
    floatingLayer.style.overflow = "visible";
    for (const img of cellFloatingImages) {
      const imgContainer = doc.createElement("div");
      imgContainer.className = LAYOUT_IMAGE_CLASSES.cellFloatingImage;
      imgContainer.style.position = "absolute";
      imgContainer.style.left = `${img.x}px`;
      imgContainer.style.top = `${img.y}px`;
      imgContainer.style.pointerEvents = "auto";
      writePaintedRange(imgContainer, img.pmStart, img.pmEnd);
      const imgEl = doc.createElement("img");
      applySanitizedImageSrc(imgEl, paintedImageSource(img));
      imgEl.style.width = `${img.width}px`;
      imgEl.style.height = `${img.height}px`;
      imgEl.style.display = "block";
      imgEl.style.maxWidth = "none";
      imgEl.style.maxHeight = "none";
      if (img.alt) {
        imgEl.alt = img.alt;
      }
      if (img.transform) {
        imgEl.style.transform = img.transform;
      }
      if (hasImageVisualAttrs(img)) {
        if (hasImageCrop(img)) {
          imgContainer.style.width = `${img.width}px`;
          imgContainer.style.height = `${img.height}px`;
          imgContainer.style.overflow = "hidden";
        }
        applyImageVisualAttrs(imgEl, img);
      }
      imgContainer.append(imgEl);
      floatingLayer.append(imgContainer);
    }
    floatingLayers.push(floatingLayer);
  }
  let floatingTextBoxesLayer;
  const wrap = contentWidthOverride === undefined ? { kind: "measured", width: contentWidth } : { kind: "turned", width: contentWidth };
  const flowHeight = walkTableCellFlow({
    blocks: cell.blocks,
    measures: cellMeasure.blocks,
    gaps: cellMeasure.gaps,
    wrap,
    floatingZones
  }, (step) => {
    if (step.kind === "missing") {
      return;
    }
    const { index: i, block, measure, placement, floatAnchorTop } = step;
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const paragraphBlock = block;
      const paragraphMeasure = measure;
      const syntheticFragment = {
        kind: "paragraph",
        blockId: paragraphBlock.id,
        x: 0,
        y: 0,
        width: contentWidth,
        height: placement.contentHeight,
        fromLine: 0,
        toLine: paragraphMeasure.lines.length,
        ...paragraphBlock.pmStart !== undefined ? { pmStart: paragraphBlock.pmStart } : {},
        ...paragraphBlock.pmEnd !== undefined ? { pmEnd: paragraphBlock.pmEnd } : {}
      };
      const previousBlock = cell.blocks[i - 1];
      const nextBlock = cell.blocks[i + 1];
      const prevParagraph = previousBlock?.kind === "paragraph" ? { block: previousBlock, gapPx: placement.leadingSpacing } : undefined;
      const nextParagraph = nextBlock?.kind === "paragraph" ? { block: nextBlock } : undefined;
      const inlinePictureSizing = cell.textDirection === "btLr" ? "textColumnFit" : "authoredExtent";
      const cellContext = {
        ...context,
        insideTableCell: true,
        inlinePictureOriginX: 0,
        inlinePictureViewport: cell.textDirection === "btLr" ? { left: 0, right: contentWidth } : {
          left: -cellPadding.left,
          right: contentWidth + cellPadding.right
        },
        inlinePictureSizing
      };
      const fragEl = renderParagraphFragment(syntheticFragment, paragraphBlock, paragraphMeasure, cellContext, {
        document: doc,
        leadingSpacingIncludedInFragment: true,
        ...prevParagraph !== undefined ? { prevParagraph } : {},
        ...nextParagraph !== undefined ? { nextParagraph } : {}
      });
      fragEl.style.position = "relative";
      fragEl.style.boxSizing = "border-box";
      fragEl.style.height = `${placement.leadingSpacing + placement.contentHeight}px`;
      if (placement.leadingSpacing > 0) {
        fragEl.style.paddingTop = `${placement.leadingSpacing}px`;
      }
      contentEl.append(fragEl);
    } else if (block.kind === "table" && measure.kind === "table") {
      const placedTable = nestedTableMeasure({
        block,
        measure,
        opening: nested.get(block.id)
      });
      if (isOutsideBand(visibleBand, placement.top, placement.contentTop + placedTable.totalHeight)) {
        const unbuilt = doc.createElement("div");
        unbuilt.style.height = `${placement.leadingSpacing + placement.contentHeight}px`;
        contentEl.append(unbuilt);
        return;
      }
      const nestedTableEl = renderNestedTable(block, placedTable, context, doc, contentWidth, visibleBand && bandFromOrigin(visibleBand, placement.contentTop));
      nestedTableEl.style.position = "relative";
      nestedTableEl.style.height = `${placement.contentHeight}px`;
      if (placedTable.totalHeight > placement.contentHeight) {
        nestedTableEl.style.zIndex = "1";
      }
      if (placement.leadingSpacing > 0) {
        const spacer = doc.createElement("div");
        spacer.style.height = `${placement.leadingSpacing}px`;
        contentEl.append(spacer);
      }
      contentEl.append(nestedTableEl);
    } else if (block.kind === "textBox" && measure.kind === "textBox") {
      const textBoxBlock = block;
      const textBoxMeasure = measure;
      const syntheticFragment = {
        kind: "textBox",
        blockId: textBoxBlock.id,
        x: 0,
        y: 0,
        width: textBoxMeasure.width,
        height: textBoxMeasure.height,
        ...textBoxBlock.pmStart !== undefined ? { pmStart: textBoxBlock.pmStart } : {},
        ...textBoxBlock.pmEnd !== undefined ? { pmEnd: textBoxBlock.pmEnd } : {}
      };
      const textBoxEl = renderTextBoxFragment(syntheticFragment, textBoxBlock, textBoxMeasure, { ...context, insideTableCell: true }, { document: doc, renderTable: renderNestedTable });
      if (isFloatingTextBoxBlock(textBoxBlock)) {
        floatingTextBoxesLayer ??= createCellFloatingTextBoxesLayer(doc);
        const origin = tableCellFloatingTextBoxOrigin({
          block: textBoxBlock,
          anchorTop: floatAnchorTop,
          contentWidth
        });
        textBoxEl.style.left = `${origin.x}px`;
        textBoxEl.style.top = `${origin.y}px`;
        textBoxEl.style.pointerEvents = "auto";
        floatingTextBoxesLayer.append(textBoxEl);
        return;
      }
      if (placement.leadingSpacing > 0) {
        const spacer = doc.createElement("div");
        spacer.style.height = `${placement.leadingSpacing}px`;
        contentEl.append(spacer);
      }
      textBoxEl.style.position = "relative";
      textBoxEl.style.left = "0";
      textBoxEl.style.top = "0";
      contentEl.append(textBoxEl);
    }
  });
  contentEl.style.height = `${flowHeight}px`;
  if (floatingTextBoxesLayer) {
    floatingLayers.push(floatingTextBoxesLayer);
  }
  return {
    content: contentEl,
    floatingLayers
  };
}
function createCellFloatingTextBoxesLayer(doc) {
  const layer = doc.createElement("div");
  layer.className = "layout-cell-floating-text-boxes-layer";
  layer.style.position = "absolute";
  layer.style.inset = "0";
  layer.style.pointerEvents = "none";
  layer.style.zIndex = "10";
  layer.style.overflow = "visible";
  return layer;
}
function renderNestedTable(block, measure, context, doc, frameWidth = context.contentWidth ?? measure.totalWidth, visibleBand) {
  const tableEl = doc.createElement("div");
  tableEl.className = `${TABLE_CLASS_NAMES.table} layout-nested-table`;
  tableEl.style.position = "relative";
  tableEl.style.width = `${measure.totalWidth}px`;
  tableEl.style.display = "block";
  const placement = resolveTableInlinePlacement(block);
  const tableInlineOffset = resolveTableInlineOffset({
    table: block,
    frameWidth,
    tableWidth: measure.totalWidth
  });
  if (placement.alignment === "center") {
    tableEl.style.marginLeft = "auto";
    tableEl.style.marginRight = "auto";
  } else if (placement.alignment === "right") {
    tableEl.style.marginLeft = "auto";
    tableEl.style.marginRight = `${placement.offset}px`;
  } else {
    tableEl.style.marginLeft = `${placement.offset}px`;
  }
  tableEl.dataset["blockId"] = String(block.id);
  writePaintedRange(tableEl, block.pmStart, block.pmEnd);
  const rowYPositions = [];
  let yPos = 0;
  for (const i_item of measure.rows) {
    rowYPositions.push(yPos);
    yPos += i_item.height;
  }
  rowYPositions.push(yPos);
  const keepCellUnwrapped = (cell) => tableCellKeepsNoWrap(block, cell);
  const cellGrid = buildTableCellGrid(block.rows, measure.columnWidths.length);
  const cellPlacements = buildTableCellPlacements({
    grid: cellGrid,
    columnWidths: measure.columnWidths,
    bidi: block.bidi === true,
    cellSpacing: block.cellSpacing
  });
  let y = 0;
  for (let rowIndex = 0;rowIndex < block.rows.length; rowIndex++) {
    const row = block.rows[rowIndex];
    const rowMeasure = measure.rows[rowIndex];
    if (!row || !rowMeasure) {
      continue;
    }
    if (row.hidden || isOutsideBand(visibleBand, y, tableRowPaintBottom(row, rowIndex, rowYPositions))) {
      y += rowMeasure.height;
      continue;
    }
    const rowEl = renderTableRow({
      row,
      rowMeasure,
      rowIndex,
      y,
      columnWidths: measure.columnWidths,
      totalRows: block.rows.length,
      context,
      doc,
      rowYPositions,
      placed: measure,
      lastRow: block.rows.length - 1,
      paintedAbove: (column) => tablePlacedCellAbove({ measure, rowIndex, column }),
      bidi: block.bidi === true,
      keepCellUnwrapped,
      cellGrid,
      cellPlacements,
      cellSpacing: block.cellSpacing,
      ...visibleBand ? { visibleBand: bandFromOrigin(visibleBand, y) } : {},
      inlineOffset: resolveTableInlineOffset({
        table: block,
        rowJustification: row.justification,
        frameWidth,
        tableWidth: measure.totalWidth
      }) - tableInlineOffset
    });
    tableEl.append(rowEl);
    y += rowMeasure.height;
  }
  tableEl.style.height = `${y}px`;
  return tableEl;
}
var BORDER_BOX_SIDES = {
  top: { border: "borderTop", padding: "paddingTop" },
  right: { border: "borderRight", padding: "paddingRight" },
  bottom: { border: "borderBottom", padding: "paddingBottom" },
  left: { border: "borderLeft", padding: "paddingLeft" }
};
var prependBackgroundLayer = (existing, layer) => existing ? `${layer}, ${existing}` : layer;
function subPixelEdgeGradient({
  border,
  horizontal,
  widthPx
}) {
  const color = border.color ?? "#000000";
  const pattern = border.style === undefined ? "solid" : CSS_BORDER_STROKE_PATTERNS[border.style];
  switch (pattern) {
    case "dashed":
    case "dotted": {
      const { dash, gap } = STROKE_DASH_FACTORS[pattern];
      return repeatingStrokeGradient({
        color,
        direction: horizontal ? "to right" : "to bottom",
        dashArrayPx: [widthPx * dash, widthPx * gap]
      });
    }
    case "solid":
    case "double":
    case "none":
      return `linear-gradient(${color}, ${color})`;
    default:
      return panic(`unknown table border pattern ${String(pattern)}`);
  }
}
function authoredEdgeGradient({
  border,
  horizontal,
  widthPx
}) {
  const hatch = tableCellBorderHatch(border);
  if (hatch) {
    return diagonalHatchGradient(border.color ?? "#000000", hatch.hatch);
  }
  const dash = tableCellBorderDash(border);
  if (dash) {
    return repeatingStrokeGradient({
      color: border.color ?? "#000000",
      direction: horizontal ? "to right" : "to bottom",
      dashArrayPx: dash.dashArrayPx
    });
  }
  const strokeBand = tableCellBorderBands(border);
  if (!strokeBand) {
    return widthPx === resolveCssBorderStroke(border).width ? undefined : subPixelEdgeGradient({ border, horizontal, widthPx });
  }
  const stops = [];
  let endPx = 0;
  for (const { color, offsetPx, widthPx: bandPx } of strokeBand.bands) {
    if (offsetPx > endPx)
      stops.push(`transparent ${endPx}px ${offsetPx}px`);
    endPx = offsetPx + bandPx;
    stops.push(`rgb(${color.r}, ${color.g}, ${color.b}) ${offsetPx}px ${endPx}px`);
  }
  return `linear-gradient(to ${horizontal ? "bottom" : "right"}, ${stops.join(", ")})`;
}
var TABLE_DEVICE_PIXEL_PROPERTY = "--folio-device-px";
var tableDevicePixelStyle = (zoom, devicePixelRatio) => {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const units = Number.isFinite(zoom) && zoom > 0 ? Math.max(1, Math.ceil(1 / zoom - 1e-9)) : 1;
  return { [TABLE_DEVICE_PIXEL_PROPERTY]: `${units / ratio}px` };
};
function screenBandWidth(el, widthPx) {
  const ratio = el.ownerDocument?.defaultView?.devicePixelRatio;
  if (ratio === undefined || ratio <= 0)
    return `${widthPx}px`;
  return `max(${widthPx}px, var(${TABLE_DEVICE_PIXEL_PROPERTY}, ${1 / ratio}px))`;
}
function applyBorder(el, { side, border, paddingPx = 0 }) {
  const props = BORDER_BOX_SIDES[side];
  if (!border || !paintsCssBorder(border.style)) {
    el.style[props.border] = "none";
    return 0;
  }
  const horizontal = side === "top" || side === "bottom";
  const widthPx = tableCellEdgeStrokeWidth(border);
  const gradient = authoredEdgeGradient({ border, horizontal, widthPx });
  if (gradient === undefined) {
    el.style[props.border] = borderStrokeToCss(border);
    return widthPx;
  }
  el.style[props.border] = "none";
  el.style[props.padding] = `${paddingPx + widthPx}px`;
  el.style.backgroundOrigin = "border-box";
  el.style.backgroundClip = "border-box";
  el.style.backgroundRepeat = "no-repeat";
  el.style.backgroundImage = prependBackgroundLayer(el.style.backgroundImage, gradient);
  el.style.backgroundPosition = prependBackgroundLayer(el.style.backgroundPosition, side);
  const band = screenBandWidth(el, widthPx);
  el.style.backgroundSize = prependBackgroundLayer(el.style.backgroundSize, horizontal ? `100% ${band}` : `${band} 100%`);
  return 0;
}
function renderCellDiagonalBorder({
  border,
  direction,
  cellWidth,
  cellHeight,
  doc
}) {
  if (!hasVisibleBorder(border)) {
    return null;
  }
  const line = doc.createElement("div");
  const strokeWidth = paintedStrokeWidth(border?.width);
  const color = border?.color ?? "#000000";
  const length = Math.hypot(cellWidth, cellHeight);
  const angle = Math.atan2(cellHeight, cellWidth);
  line.className = CELL_DIAGONAL_BORDER_CLASS;
  line.dataset["direction"] = direction;
  line.style.position = "absolute";
  line.style.left = "0";
  line.style.top = direction === "top-left-to-bottom-right" ? `${-strokeWidth / 2}px` : `${cellHeight - strokeWidth / 2}px`;
  line.style.width = `${length}px`;
  line.style.height = `${strokeWidth}px`;
  line.style.transformOrigin = "0 50%";
  line.style.transform = `rotate(${direction === "top-left-to-bottom-right" ? angle : -angle}rad)`;
  line.style.pointerEvents = "none";
  line.style.zIndex = "1";
  switch (border?.style) {
    case "dashed":
      line.style.backgroundImage = `repeating-linear-gradient(to right, ${color} 0, ${color} ${strokeWidth * 3}px, transparent ${strokeWidth * 3}px, transparent ${strokeWidth * 5}px)`;
      break;
    case "dotted":
      line.style.backgroundImage = `radial-gradient(circle at ${strokeWidth / 2}px 50%, ${color} ${strokeWidth / 2}px, transparent ${strokeWidth / 2}px)`;
      line.style.backgroundSize = `${strokeWidth * 2}px ${strokeWidth}px`;
      break;
    case "double":
      line.style.backgroundImage = `linear-gradient(to bottom, ${color} 0, ${color} 33%, transparent 33%, transparent 67%, ${color} 67%, ${color} 100%)`;
      break;
    default:
      line.style.backgroundColor = color;
      break;
  }
  return line;
}
function renderTableCell({
  cell,
  cellMeasure,
  nested,
  x,
  y = 0,
  width,
  rowHeight,
  borderInsets,
  edgeBands,
  borderFlags,
  sideSegments,
  collapsedLeftInsetPx = 0,
  keepUnwrapped,
  context,
  doc,
  contentClip,
  visibleBand,
  pageContentPosition
}) {
  const cellEl = doc.createElement("div");
  cellEl.className = TABLE_CLASS_NAMES.cell;
  cellEl.style.position = "absolute";
  cellEl.style.left = `${x}px`;
  cellEl.style.top = `${y}px`;
  cellEl.style.width = `${width}px`;
  cellEl.style.height = `${rowHeight}px`;
  cellEl.style.boxSizing = "border-box";
  const {
    top: padTop,
    right: padRight,
    bottom: padBottom,
    left: padLeft
  } = resolveTableCellPadding(cell);
  const effectivePadLeft = padLeft + collapsedLeftInsetPx;
  cellEl.style.padding = `${padTop}px ${padRight}px ${padBottom}px ${effectivePadLeft}px`;
  const topBorder = effectiveCellTopBorder(cell);
  const bottomBorder = effectiveCellBottomBorder(cell);
  const paintSideSegments = sideSegments !== undefined && sideSegments.length > 0;
  let topCssBorderPx = 0;
  let leftCssBorderPx = 0;
  if (cell.borders || cell.rowBorders) {
    if (borderFlags.drawTop) {
      topCssBorderPx = applyBorder(cellEl, {
        side: "top",
        border: topBorder,
        paddingPx: padTop
      });
    }
    if (borderFlags.drawBottom) {
      applyBorder(cellEl, {
        side: "bottom",
        border: bottomBorder,
        paddingPx: padBottom
      });
    }
    if (!paintSideSegments) {
      if (borderFlags.drawLeft) {
        leftCssBorderPx = applyBorder(cellEl, {
          side: "left",
          border: cell.borders?.left,
          paddingPx: effectivePadLeft
        });
      }
      if (borderFlags.drawRight !== false) {
        applyBorder(cellEl, {
          side: "right",
          border: cell.borders?.right,
          paddingPx: padRight
        });
      }
    }
  }
  if (cell.background) {
    setAuthoredBackgroundColor(cellEl.style, cell.background);
    const automaticTextColor = getAutomaticTextColorForBackground(cell.background);
    if (automaticTextColor) {
      setAuthoredTextColor(cellEl.style, automaticTextColor);
    }
  }
  if (keepUnwrapped) {
    cellEl.style.whiteSpace = "nowrap";
  }
  const cellTextRotation = cellTextRotationDegrees(cell.textDirection);
  const contentWidthOverride = cellTextRotation === 0 ? undefined : Math.max(1, rowHeight - padTop - padBottom);
  const contentBox = tableCellContentBox({
    cell,
    measuredHeight: cellMeasure.height,
    boxHeight: rowHeight,
    insets: borderInsets
  });
  const contentOrigin = {
    x: edgeBands.left + effectivePadLeft,
    y: contentBox.contentTop
  };
  const contentLeftInPaddingBox = contentOrigin.x - leftCssBorderPx;
  const contentTopInPaddingBox = contentOrigin.y - topCssBorderPx;
  const turnCenter = tableCellTurnCentre({
    boxWidth: width,
    boxHeight: rowHeight,
    bands: edgeBands
  });
  const contentBand = visibleBand && cellTextRotation === 0 ? bandFromOrigin(visibleBand, contentBox.contentTop) : undefined;
  const renderedContent = renderCellContent({
    cell,
    cellMeasure,
    nested,
    context,
    doc,
    ...contentBand ? { visibleBand: contentBand } : {},
    ...contentWidthOverride !== undefined ? { contentWidthOverride } : {},
    ...pageContentPosition ? {
      pageContentPosition: {
        geometry: pageContentPosition.geometry,
        x: pageContentPosition.x + contentOrigin.x,
        y: pageContentPosition.y + contentOrigin.y
      }
    } : {}
  });
  renderedContent.content.style.position = "absolute";
  if (cellTextRotation === 0) {
    renderedContent.content.style.left = `${contentLeftInPaddingBox}px`;
    renderedContent.content.style.top = `${contentTopInPaddingBox}px`;
  } else {
    renderedContent.content.style.left = `${turnCenter.x - leftCssBorderPx}px`;
    renderedContent.content.style.top = `${turnCenter.y - topCssBorderPx}px`;
    renderedContent.content.style.transform = `translate(-50%, -50%) rotate(${cellTextRotation}deg)`;
  }
  renderedContent.content.style.clipPath = cellContentClipPath({
    placement: cellTextRotation === 0 ? {
      rotation: cellTextRotation,
      left: contentOrigin.x,
      top: contentOrigin.y
    } : {
      rotation: cellTextRotation,
      centerX: turnCenter.x,
      centerY: turnCenter.y
    },
    band: contentClip ? intersectBands(contentBox.clip, contentClip) : contentBox.clip,
    cellWidth: width
  });
  cellEl.append(renderedContent.content);
  if (paintSideSegments) {
    for (const segment of sideSegments) {
      const segEl = doc.createElement("div");
      segEl.className = CELL_SIDE_BORDER_SEGMENT_CLASS;
      segEl.dataset["memberRowIndex"] = String(segment.rowIndex);
      segEl.style.position = "absolute";
      segEl.style.left = "0";
      segEl.style.top = `${segment.topOffset}px`;
      segEl.style.width = `${width}px`;
      segEl.style.height = `${segment.height}px`;
      segEl.style.boxSizing = "border-box";
      segEl.style.pointerEvents = "none";
      segEl.style.zIndex = "1";
      if (segment.drawLeft) {
        applyBorder(segEl, { side: "left", border: segment.left });
      }
      applyBorder(segEl, { side: "right", border: segment.right });
      cellEl.append(segEl);
    }
  }
  const topLeftToBottomRight = renderCellDiagonalBorder({
    border: cell.borders?.topLeftToBottomRight,
    direction: "top-left-to-bottom-right",
    cellWidth: width,
    cellHeight: rowHeight,
    doc
  });
  if (topLeftToBottomRight) {
    cellEl.append(topLeftToBottomRight);
  }
  const topRightToBottomLeft = renderCellDiagonalBorder({
    border: cell.borders?.topRightToBottomLeft,
    direction: "top-right-to-bottom-left",
    cellWidth: width,
    cellHeight: rowHeight,
    doc
  });
  if (topRightToBottomLeft) {
    cellEl.append(topRightToBottomLeft);
  }
  for (const floatingLayer of renderedContent.floatingLayers) {
    floatingLayer.style.left = `${contentLeftInPaddingBox}px`;
    floatingLayer.style.top = `${contentTopInPaddingBox}px`;
    cellEl.append(floatingLayer);
  }
  if (cell.blocks.length > 0) {
    const firstBlock = cell.blocks.at(0);
    const lastBlock = cell.blocks.at(-1);
    const pmStart = firstBlock !== undefined && "pmStart" in firstBlock ? firstBlock.pmStart : undefined;
    writePaintedRange(cellEl, pmStart, lastBlock && "pmEnd" in lastBlock ? lastBlock.pmEnd : undefined);
  }
  return cellEl;
}
var hasVisibleBorder = (border) => border !== undefined && paintsCssBorder(border.style);
var isMinimumHeightRow = (row) => row?.height !== undefined && row.heightRule !== "exact";
var rowHasVerticalMerge = (row) => row?.cells.some((cell) => (cell.rowSpan ?? 1) > 1) === true;
var continuationRowBottomBorderOffsets = (fragment, block, measure, cellGrid) => {
  const rowHeights = measure.rows.slice(fragment.fromRow, fragment.toRow).map(({ height }) => height);
  const fragmentHasVerticalMerge = block.rows.slice(fragment.fromRow, fragment.toRow).some((row, fragmentRowIndex) => rowHasVerticalMerge(row) || (cellGrid.occupiedColumnsByRow.get(fragment.fromRow + fragmentRowIndex)?.size ?? 0) > 0);
  if (fragment.continuesFromPrev !== true || fragment.headerRowCount || fragment.topClip !== undefined || fragment.bottomClip !== undefined || fragmentHasVerticalMerge) {
    return rowHeights.map(() => 0);
  }
  const snapAfterRow = rowHeights.slice(0, -1).map((_, fragmentRowIndex) => {
    const rowIndex = fragment.fromRow + fragmentRowIndex;
    const row = block.rows[rowIndex];
    const nextRow = block.rows[rowIndex + 1];
    return isMinimumHeightRow(row) && isMinimumHeightRow(nextRow) && !rowHasVerticalMerge(row) && !rowHasVerticalMerge(nextRow) && row?.cells.some((cell) => hasVisibleBorder(cell.borders?.bottom)) === true;
  });
  if (!snapAfterRow.some(Boolean)) {
    return rowHeights.map(() => 0);
  }
  return ownedRowBottomBorderOffsets({
    origin: fragment.y,
    rowHeights,
    snapAfterRow
  });
};
function renderTableRow({
  row,
  rowMeasure,
  rowIndex,
  y,
  columnWidths,
  totalRows,
  context,
  doc,
  rowYPositions,
  placed,
  lastRow,
  paintedAbove,
  bidi = false,
  centerSideOnGrid = false,
  keepCellUnwrapped,
  cellGrid,
  cellPlacements,
  cellSpacing,
  contentClip,
  cellBands,
  visibleBand,
  pageContentPosition,
  inlineOffset = 0,
  bottomBorderOffset = 0
}) {
  const bordersSeparated = (cellSpacing ?? 0) > 0;
  const rowWidth = columnWidths.reduce((sum, width) => sum + width, 0);
  const rowEl = doc.createElement("div");
  rowEl.className = TABLE_CLASS_NAMES.row;
  rowEl.style.position = "absolute";
  rowEl.style.left = `${inlineOffset}px`;
  rowEl.style.top = `${y}px`;
  rowEl.style.width = "100%";
  rowEl.style.height = `${rowMeasure.height}px`;
  rowEl.dataset["rowIndex"] = String(rowIndex);
  if (row.gapFill !== undefined && rowYPositions) {
    for (const rect of tableRowGapRects({
      rowCount: totalRows,
      lastRow,
      rowIndex,
      rowTops: rowYPositions,
      grid: cellGrid,
      placements: cellPlacements,
      columnWidths,
      cellSpacing,
      bidi
    })) {
      const gapEl = doc.createElement("div");
      gapEl.className = TABLE_GAP_CLASS;
      gapEl.style.position = "absolute";
      gapEl.style.left = `${rect.x}px`;
      gapEl.style.top = `${rect.y}px`;
      gapEl.style.width = `${rect.width}px`;
      gapEl.style.height = `${rect.height}px`;
      setAuthoredBackgroundColor(gapEl.style, row.gapFill);
      gapEl.style.pointerEvents = "none";
      rowEl.append(gapEl);
    }
  }
  for (let cellIndex = 0;cellIndex < row.cells.length; cellIndex++) {
    const cell = row.cells[cellIndex];
    const cellMeasure = rowMeasure.cells[cellIndex];
    if (!cell || !cellMeasure) {
      continue;
    }
    const placement = cellPlacements.get(cell);
    if (!placement) {
      continue;
    }
    const {
      sourceColumn: columnIndex,
      columnSpan: colSpan,
      left: cellLeft,
      width
    } = placement;
    const rowSpan = tableCellShownRowSpan({ cell, rowIndex, lastRow });
    let cellHeight = rowMeasure.height;
    if (rowSpan > 1 && rowYPositions) {
      cellHeight = 0;
      for (let r = rowIndex;r < rowIndex + rowSpan && r < rowYPositions.length - 1; r++) {
        cellHeight += (rowYPositions[r + 1] ?? 0) - (rowYPositions[r] ?? 0);
      }
      if (cellHeight === 0) {
        cellHeight = rowMeasure.height * rowSpan;
      }
    }
    const isLastRow = rowIndex + rowSpan >= totalRows;
    const atLogicalStart = columnIndex === 0;
    const atLogicalEnd = columnIndex + colSpan >= columnWidths.length;
    const isFirstCol = bidi ? atLogicalEnd : atLogicalStart;
    const isLastCol = bidi ? atLogicalStart : atLogicalEnd;
    const leftNeighborColumn = bidi ? columnIndex + colSpan : columnIndex - 1;
    const leftCell = getSourceCellAt(cellGrid, rowIndex, leftNeighborColumn);
    const drawTop = tableCellPaintsTopEdge({
      bordersSeparated,
      ...tableCellNeighbourAbove(cellGrid, paintedAbove(columnIndex), columnIndex)
    });
    const drawLeft = bordersSeparated || isFirstCol || !hasVisibleBorder(effectiveCellSideBorderAt(cellGrid, leftCell, "right", rowIndex));
    const spacing = getTableCellSpacingInsetsY(cellSpacing, rowIndex, rowSpan, totalRows);
    const boxHeight = Math.max(0, cellHeight - spacing.top - spacing.bottom);
    const cellClip = cellBands?.[cellIndex] ?? contentClip;
    const boxClip = cellClip ? {
      top: cellClip.top - spacing.top,
      bottom: cellClip.bottom - spacing.top
    } : undefined;
    const sideSegments = rowSpan > 1 && rowYPositions && cell.rowBorders !== undefined ? buildTableCellSideSegments({
      cell,
      rowIndex,
      rowSpan,
      rowTops: rowYPositions,
      spacingTop: spacing.top,
      boxHeight,
      grid: cellGrid,
      leftNeighborColumn,
      isFirstColumn: isFirstCol,
      bordersSeparated
    }) : undefined;
    const firstSegment = sideSegments?.[0];
    const collapsedLeftInsetPx = collapsedInteriorLeftBorderInset({
      bordersSeparated,
      isFirstColumn: isFirstCol,
      drawLeft: firstSegment ? firstSegment.drawLeft : drawLeft,
      bidi,
      ownLeftBorder: firstSegment ? firstSegment.left : effectiveCellSideBorderAt(cellGrid, cell, "left", rowIndex)
    });
    const centerSimpleLeft = centerSideOnGrid && !bordersSeparated && !sideSegments && drawLeft && isSimpleSideRule(cell.borders?.left);
    const centerSimpleRight = centerSideOnGrid && !bordersSeparated && !sideSegments && isSimpleSideRule(cell.borders?.right);
    const effectiveBottom = effectiveCellBottomBorder(cell);
    const paintBottomBorderSeparately = bottomBorderOffset > 0 && hasVisibleBorder(effectiveBottom);
    const placedCell = { measure: placed, rowIndex, column: columnIndex };
    const borderInsets = getTableCellBorderInsets({
      grid: cellGrid,
      cell,
      rowAbove: tablePlacedCellAbove(placedCell),
      bordersSeparated
    });
    const cellEl = renderTableCell({
      cell,
      cellMeasure,
      nested: placed.opening?.nested ?? NO_NESTED_OPENINGS,
      x: cellLeft,
      y: spacing.top,
      width,
      rowHeight: boxHeight,
      borderInsets,
      edgeBands: getTableCellEdgeBands({
        cell,
        insets: borderInsets,
        drawLeft,
        sideSegments
      }),
      borderFlags: {
        drawTop,
        drawBottom: !paintBottomBorderSeparately && !tableCellSpansShownRowAfter(cellGrid, cell, lastRow),
        isLastRow,
        drawLeft: drawLeft && !centerSimpleLeft,
        drawRight: !centerSimpleRight,
        isLastCol
      },
      ...sideSegments && sideSegments.length > 0 ? { sideSegments } : {},
      collapsedLeftInsetPx,
      keepUnwrapped: keepCellUnwrapped(cell),
      context,
      doc,
      ...boxClip ? { contentClip: boxClip } : {},
      ...visibleBand ? { visibleBand: bandFromOrigin(visibleBand, spacing.top) } : {},
      ...pageContentPosition ? {
        pageContentPosition: {
          geometry: pageContentPosition.geometry,
          x: pageContentPosition.x + inlineOffset + cellLeft,
          y: pageContentPosition.y + spacing.top
        }
      } : {}
    });
    cellEl.dataset["cellIndex"] = String(cellIndex);
    cellEl.dataset["columnIndex"] = String(columnIndex);
    if ((cell.rowSpan ?? 1) > 1) {
      cellEl.dataset["rowSpan"] = String(cell.rowSpan);
    }
    rowEl.append(cellEl);
    const appendCenteredSideRule = (side, border, edgeX) => {
      if (!border) {
        return;
      }
      const strokeWidth = tableCellEdgeStrokeWidth(border);
      if (strokeWidth <= 0) {
        return;
      }
      const ruleEl = doc.createElement("div");
      const shown = screenBandWidth(ruleEl, strokeWidth);
      ruleEl.className = CELL_CENTERED_SIDE_RULE_CLASS;
      ruleEl.dataset["side"] = side;
      ruleEl.style.position = "absolute";
      ruleEl.style.left = `clamp(0px, calc(${edgeX}px - ${shown} / 2), calc(${rowWidth}px - ${shown}))`;
      ruleEl.style.top = `${spacing.top}px`;
      ruleEl.style.width = shown;
      ruleEl.style.height = `${boxHeight}px`;
      ruleEl.style.boxSizing = "border-box";
      ruleEl.style.pointerEvents = "none";
      ruleEl.style.zIndex = "1";
      applyBorder(ruleEl, { side: "left", border });
      rowEl.append(ruleEl);
    };
    if (centerSimpleLeft) {
      appendCenteredSideRule("left", cell.borders?.left, cellLeft);
    }
    if (centerSimpleRight) {
      appendCenteredSideRule("right", cell.borders?.right, cellLeft + width);
    }
    if (paintBottomBorderSeparately) {
      const bottomBorderEl = doc.createElement("div");
      bottomBorderEl.className = CELL_BOTTOM_BORDER_CLASS;
      bottomBorderEl.style.position = "absolute";
      bottomBorderEl.style.left = `${cellLeft}px`;
      bottomBorderEl.style.top = `${spacing.top}px`;
      bottomBorderEl.style.width = `${width}px`;
      bottomBorderEl.style.height = `${boxHeight + bottomBorderOffset}px`;
      bottomBorderEl.style.boxSizing = "border-box";
      bottomBorderEl.style.pointerEvents = "none";
      bottomBorderEl.style.zIndex = "1";
      applyBorder(bottomBorderEl, {
        side: "bottom",
        border: effectiveBottom
      });
      rowEl.append(bottomBorderEl);
    }
  }
  return rowEl;
}
function clipWithoutScrolling(el) {
  el.style.overflow = "hidden";
  el.style.overflow = "clip";
}
function renderTableFragment(fragment, block, measure, context, options = {}) {
  const placed = tableFragmentMeasure({ fragment, block, measure });
  const doc = options.document ?? document;
  const tablePageContentPosition = options.pageGeometry ? {
    geometry: options.pageGeometry,
    x: fragment.x - options.pageGeometry.marginLeft,
    y: fragment.y - options.pageGeometry.marginTop
  } : undefined;
  const tableEl = doc.createElement("div");
  tableEl.className = TABLE_CLASS_NAMES.table;
  tableEl.style.position = "absolute";
  tableEl.style.width = `${fragment.width}px`;
  tableEl.style.height = `${fragment.height}px`;
  const hasFloatingCellContent = tableHasFloatingCellContent(block);
  if (hasFloatingCellContent) {
    tableEl.style.overflow = "visible";
  } else {
    clipWithoutScrolling(tableEl);
  }
  tableEl.dataset["blockId"] = String(fragment.blockId);
  tableEl.dataset["fromRow"] = String(fragment.fromRow);
  tableEl.dataset["toRow"] = String(fragment.toRow);
  writePaintedRange(tableEl, fragment.pmStart, fragment.pmEnd);
  const tableColumnsWidth = block.bidi ? placed.columnWidths.reduce((sum, columnWidth) => sum + columnWidth, 0) : 0;
  let handleX = 0;
  for (let col = 0;col < placed.columnWidths.length - 1; col++) {
    handleX += placed.columnWidths[col] ?? 0;
    const handleLeft = block.bidi ? tableColumnsWidth - handleX : handleX;
    const handle = doc.createElement("div");
    handle.className = TABLE_CLASS_NAMES.resizeHandle;
    handle.style.position = "absolute";
    handle.style.left = `${handleLeft - 3}px`;
    handle.style.top = "0";
    handle.style.width = "6px";
    handle.style.height = "100%";
    handle.style.cursor = "col-resize";
    handle.style.zIndex = "10";
    handle.dataset["columnIndex"] = String(col);
    handle.dataset["tableBlockId"] = String(fragment.blockId);
    if (block.bidi) {
      handle.dataset["bidi"] = "true";
    }
    if (fragment.pmStart !== undefined) {
      writePaintedTableStart(handle, fragment.pmStart);
    }
    tableEl.append(handle);
  }
  const cellGrid = buildTableCellGrid(block.rows, placed.columnWidths.length);
  const rowYPositions = [];
  let yPos = 0;
  for (let rowIdx = 0;rowIdx < placed.rows.length; rowIdx++) {
    rowYPositions.push(yPos);
    yPos += placed.rows[rowIdx]?.height ?? 0;
  }
  rowYPositions.push(yPos);
  const keepCellUnwrapped = (cell) => tableCellKeepsNoWrap(block, cell);
  const cellPlacements = buildTableCellPlacements({
    grid: cellGrid,
    columnWidths: placed.columnWidths,
    bidi: block.bidi === true,
    cellSpacing: block.cellSpacing
  });
  const contentRowBottomBorderOffsets = continuationRowBottomBorderOffsets(fragment, block, placed, cellGrid);
  const headerRowCount = fragment.headerRowCount ?? 0;
  let y = 0;
  if (headerRowCount > 0 && fragment.continuesFromPrev) {
    const headerRowYPositions = repeatedHeaderRowTops(rowYPositions, headerRowCount);
    for (let hdrIdx = 0;hdrIdx < headerRowCount; hdrIdx++) {
      const hdrRow = block.rows[hdrIdx];
      const hdrRowMeasure = placed.rows[hdrIdx];
      if (!hdrRow || !hdrRowMeasure) {
        continue;
      }
      if (hdrRow.hidden) {
        y += hdrRowMeasure.height;
        continue;
      }
      const rowEl = renderTableRow({
        row: hdrRow,
        rowMeasure: hdrRowMeasure,
        rowIndex: hdrIdx,
        y,
        columnWidths: placed.columnWidths,
        totalRows: block.rows.length,
        context,
        doc,
        rowYPositions: headerRowYPositions,
        lastRow: headerRowCount - 1,
        placed,
        paintedAbove: (column) => tablePlacedCellAbove({ measure: placed, rowIndex: hdrIdx, column }),
        bidi: block.bidi === true,
        centerSideOnGrid: block.sideBorderAlignment === "gridCenter",
        keepCellUnwrapped,
        cellGrid,
        cellPlacements,
        cellSpacing: block.cellSpacing,
        ...tablePageContentPosition ? {
          pageContentPosition: {
            ...tablePageContentPosition,
            y: tablePageContentPosition.y + y
          }
        } : {}
      });
      rowEl.dataset["repeatedHeader"] = "true";
      tableEl.append(rowEl);
      y += hdrRowMeasure.height;
    }
  }
  const topClip = fragment.topClip ?? 0;
  let contentParent = tableEl;
  if (headerRowCount > 0 && fragment.continuesFromPrev && topClip > 0) {
    const contentClipEl = doc.createElement("div");
    contentClipEl.style.position = "absolute";
    contentClipEl.style.left = "0";
    contentClipEl.style.top = `${y}px`;
    contentClipEl.style.width = "100%";
    contentClipEl.style.height = `${Math.max(0, fragment.height - y)}px`;
    clipWithoutScrolling(contentClipEl);
    tableEl.append(contentClipEl);
    contentParent = contentClipEl;
    y = -topClip;
  } else {
    y -= topClip;
  }
  const rowClips = tableFragmentRowClips(fragment, placed);
  for (let rowIndex = fragment.fromRow;rowIndex < fragment.toRow; rowIndex++) {
    const row = block.rows[rowIndex];
    const rowMeasure = placed.rows[rowIndex];
    if (!row || !rowMeasure) {
      continue;
    }
    if (row.hidden) {
      y += rowMeasure.height;
      continue;
    }
    const rowClip = rowClips?.[rowIndex - fragment.fromRow];
    const contentClip = rowClip ? { top: rowClip.top, bottom: rowClip.bottom } : undefined;
    const cellBands = rowClip?.cells;
    const rowEl = renderTableRow({
      ...cellBands ? { cellBands } : {},
      row,
      rowMeasure,
      rowIndex,
      y,
      columnWidths: placed.columnWidths,
      totalRows: block.rows.length,
      context,
      doc,
      rowYPositions,
      lastRow: block.rows.length - 1,
      placed,
      paintedAbove: (column) => tablePlacedCellAbove({ measure: placed, rowIndex, column }),
      bidi: block.bidi === true,
      centerSideOnGrid: block.sideBorderAlignment === "gridCenter",
      keepCellUnwrapped,
      cellGrid,
      cellPlacements,
      cellSpacing: block.cellSpacing,
      bottomBorderOffset: contentRowBottomBorderOffsets[rowIndex - fragment.fromRow] ?? 0,
      ...contentClip ? { contentClip } : {},
      ...contentClip && !hasFloatingCellContent ? { visibleBand: contentClip } : {},
      ...tablePageContentPosition ? {
        pageContentPosition: {
          ...tablePageContentPosition,
          y: tablePageContentPosition.y + y
        }
      } : {}
    });
    contentParent.append(rowEl);
    y += rowMeasure.height;
  }
  for (const { left, width, border } of tableFragmentBottomBorders({
    fragment,
    block,
    measure: placed,
    placements: cellPlacements
  })) {
    const borderEl = doc.createElement("div");
    borderEl.className = CELL_BOTTOM_BORDER_CLASS;
    borderEl.style.position = "absolute";
    borderEl.style.left = `${left}px`;
    borderEl.style.top = "0";
    borderEl.style.width = `${width}px`;
    borderEl.style.height = `${fragment.height}px`;
    borderEl.style.boxSizing = "border-box";
    borderEl.style.pointerEvents = "none";
    borderEl.style.zIndex = "1";
    applyBorder(borderEl, { side: "bottom", border });
    tableEl.append(borderEl);
  }
  let handleY = 0;
  for (let rowIdx = fragment.fromRow;rowIdx < fragment.toRow; rowIdx++) {
    if (block.rows[rowIdx]?.hidden) {
      continue;
    }
    handleY += placed.rows[rowIdx]?.height ?? 0;
    if (rowIdx < fragment.toRow - 1) {
      const rowHandle = doc.createElement("div");
      rowHandle.className = TABLE_CLASS_NAMES.rowResizeHandle;
      rowHandle.style.position = "absolute";
      rowHandle.style.left = "0";
      rowHandle.style.top = `${handleY - 3}px`;
      rowHandle.style.width = "100%";
      rowHandle.style.height = "6px";
      rowHandle.style.cursor = "row-resize";
      rowHandle.style.zIndex = "10";
      rowHandle.dataset["rowIndex"] = String(rowIdx);
      rowHandle.dataset["tableBlockId"] = String(fragment.blockId);
      if (fragment.pmStart !== undefined) {
        writePaintedTableStart(rowHandle, fragment.pmStart);
      }
      tableEl.append(rowHandle);
    }
  }
  if (fragment.toRow === block.rows.length) {
    const bottomHandle = doc.createElement("div");
    bottomHandle.className = TABLE_CLASS_NAMES.tableEdgeHandleBottom;
    bottomHandle.style.position = "absolute";
    bottomHandle.style.left = "0";
    bottomHandle.style.top = `${handleY - 3}px`;
    bottomHandle.style.width = "100%";
    bottomHandle.style.height = "6px";
    bottomHandle.style.cursor = "row-resize";
    bottomHandle.style.zIndex = "10";
    bottomHandle.dataset["rowIndex"] = String(block.rows.length - 1);
    bottomHandle.dataset["tableBlockId"] = String(fragment.blockId);
    bottomHandle.dataset["isEdge"] = "bottom";
    if (fragment.pmStart !== undefined) {
      writePaintedTableStart(bottomHandle, fragment.pmStart);
    }
    tableEl.append(bottomHandle);
  }
  if (fragment.toRow === block.rows.length) {
    const totalWidth = placed.columnWidths.reduce((w, cw) => w + cw, 0);
    const rightHandle = doc.createElement("div");
    rightHandle.className = TABLE_CLASS_NAMES.tableEdgeHandleRight;
    rightHandle.style.position = "absolute";
    rightHandle.style.left = `${totalWidth - 3}px`;
    rightHandle.style.top = "0";
    rightHandle.style.width = "6px";
    rightHandle.style.height = "100%";
    rightHandle.style.cursor = "col-resize";
    rightHandle.style.zIndex = "10";
    rightHandle.dataset["columnIndex"] = String(block.bidi ? 0 : placed.columnWidths.length - 1);
    rightHandle.dataset["tableBlockId"] = String(fragment.blockId);
    rightHandle.dataset["isEdge"] = "right";
    if (fragment.pmStart !== undefined) {
      writePaintedTableStart(rightHandle, fragment.pmStart);
    }
    tableEl.append(rightHandle);
  }
  return tableEl;
}
export {
  TABLE_CLASS_NAMES,
  TABLE_DEVICE_PIXEL_PROPERTY,
  cellTextRotationDegrees,
  renderNestedTable,
  renderTableFragment,
  tableDevicePixelStyle
};
