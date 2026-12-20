// src/display-list/build/tablePrimitives.ts
import { panic } from "better-result";
import {
  TEXT_DIRECTION_FLOW_BY_TOKEN
} from "@stll/docx-core/model";
import {
  tableCellBorderBands,
  tableCellBorderDash,
  tableCellBorderHatch,
  tableCellEdgeStrokeWidth
} from "../../layout-engine/measure/tableBorderBands.js";
import {
  tableCellContentBox,
  tableCellTurnCentre
} from "../../layout-engine/measure/tableCellContentBox.js";
import {
  buildTableCellFloatingZones,
  getTableCellFloatingImages,
  tableCellFloatingTextBoxOrigin
} from "../../layout-engine/measure/tableCellFloating.js";
import {
  walkTableCellFlow
} from "../../layout-engine/measure/tableCellFlow.js";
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
} from "../../layout-engine/measure/tableCellGrid.js";
import { tableFragmentBottomBorders } from "../../layout-engine/measure/tableFragmentBorderGeometry.js";
import {
  nestedTableMeasure,
  NO_NESTED_OPENINGS,
  tableFragmentMeasure,
  tableFragmentRowClips,
  tablePlacedCellAbove
} from "../../layout-engine/measure/tableFragmentRows.js";
import { tableRowGapRects } from "../../layout-engine/measure/tableGapFill.js";
import {
  intersectBands,
  isOutsideBand,
  repeatedHeaderRowTops,
  tableHasFloatingCellContent,
  tableRowPaintBottom
} from "../../layout-engine/measure/tableVisibleBand.js";
import {
  isFloatingImageRun,
  isFloatingTextBoxBlock,
  resolveTableCellPadding
} from "../../layout-engine/types.js";
import {
  resolveAnchoredImagePosition
} from "../../layout-painter/anchoredImagePosition.js";
import { cellTextRotationDegrees } from "../../layout-painter/renderTable.js";
import { paintsCssBorder } from "../../utils/borderCss.js";
import { intersectHorizontalClipViewports } from "../../utils/paragraphInlineLayout.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { parseDisplayColor } from "./colors.js";
import { paintImage, paintImageFragment } from "./imagePrimitives.js";
import { paintParagraphFragment } from "./paragraphPrimitives.js";
import { primitivesBounds } from "./primitiveBounds.js";
import { blockRegion, createPageComposer } from "./regions.js";
import { resolveBorderStroke } from "./strokes.js";
import { unsupportedItem, unsupportedRunItem } from "./unsupported.js";
var hasVisibleBorder = (border) => border !== undefined && paintsCssBorder(border.style);
var CELL_TEXT_DIRECTION_MODE = {
  tb: "horizontal",
  tbV: "horizontal",
  lr: "rotated",
  rl: "rotated",
  rlV: "unsupported",
  lrV: "unsupported"
};
var cellTextDirectionMode = (direction) => direction === undefined ? "horizontal" : CELL_TEXT_DIRECTION_MODE[TEXT_DIRECTION_FLOW_BY_TOKEN[direction]];
var turnsInPrint = (blocks) => blocks.every((block) => {
  if (block.kind === "textBox") {
    return isFloatingTextBoxBlock(block);
  }
  return block.kind === "paragraph" && block.runs.every((run) => run.kind === "image" ? isFloatingImageRun(run) : run.kind === "text" && run.hyperlink === undefined && (run.commentIds?.length ?? 0) === 0);
});
var strokeFor = (border, context, label) => {
  if (!hasVisibleBorder(border) || !border) {
    return;
  }
  const { stroke, unresolvedColor } = resolveBorderStroke(border);
  if (unresolvedColor !== undefined) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
      pageIndex: context.pageIndex,
      detail: `${label} colour ${unresolvedColor}`
    });
  }
  return stroke;
};
function paintBorderEdge(primitives, {
  border,
  side,
  box,
  context,
  label = `table cell ${side} border`,
  centerSideOnGrid = false
}) {
  const width = tableCellEdgeStrokeWidth(border);
  if (width <= 0)
    return;
  const strokeBand = tableCellBorderBands(border);
  const hatch = tableCellBorderHatch(border);
  const bands = [];
  if (strokeBand) {
    for (const { offsetPx, widthPx, color } of strokeBand.bands) {
      bands.push({
        offsetPx,
        stroke: { color, pattern: "solid", thicknessPx: widthPx }
      });
    }
  } else {
    let stroke = strokeFor(border, context, label);
    if (!stroke)
      return;
    const dash = tableCellBorderDash(border);
    if (hatch) {
      stroke = {
        color: stroke.color,
        thicknessPx: hatch.widthPx,
        pattern: "solid"
      };
    } else if (dash) {
      stroke = {
        color: stroke.color,
        thicknessPx: dash.widthPx,
        pattern: "dashed",
        dashArrayPx: dash.dashArrayPx
      };
    }
    bands.push({ offsetPx: 0, stroke });
  }
  const across = side === "top" || side === "bottom";
  const x2 = box.xPx + box.widthPx;
  const y2 = box.yPx + box.heightPx;
  const start = across ? box.yPx : box.xPx;
  const end = across ? y2 : x2;
  const centerSimpleSideRule = centerSideOnGrid && !across && strokeBand === undefined && hatch === undefined;
  let origin;
  if (centerSimpleSideRule) {
    const gridEdge = side === "right" ? end : start;
    origin = gridEdge - width / 2;
  } else if (side === "bottom" || side === "right") {
    origin = end - width;
  } else {
    origin = start;
  }
  for (const { offsetPx, stroke } of bands) {
    const center = origin + offsetPx + stroke.thicknessPx / 2;
    primitives.push({
      kind: "line",
      x1Px: across ? box.xPx : center,
      y1Px: across ? center : box.yPx,
      x2Px: across ? x2 : center,
      y2Px: across ? center : y2,
      stroke,
      ...hatch === undefined ? {} : { hatch: hatch.hatch }
    });
  }
}
var CELL_OVERFLOW_EPSILON_PX = 0.5;
var paintFloatingLayer = (layer, composer) => {
  for (const paint of layer) {
    paint(composer);
  }
};
var bandFrom = (box, band) => ({
  top: box.yPx + band.top,
  bottom: box.yPx + band.bottom
});
var bandRect = (box, band) => ({
  xPx: box.xPx,
  yPx: band.top,
  widthPx: box.widthPx,
  heightPx: Math.max(0, band.bottom - band.top)
});
var paintCell = ({
  composer,
  floatingLayer,
  pageGeometry,
  cell,
  cellMeasure,
  nested,
  box,
  borderInsets,
  context,
  paintTextBox,
  visibleBand,
  contentBandPx: lineBandPx,
  sides,
  sideSegments,
  collapsedLeftInsetPx = 0,
  centerSideOnGrid = false
}) => {
  const primitives = [];
  if (cell.background) {
    const fill = parseDisplayColor(cell.background);
    if (fill) {
      primitives.push({
        kind: "rect",
        rect: {
          xPx: box.xPx,
          yPx: box.yPx,
          widthPx: box.widthPx,
          heightPx: box.heightPx
        },
        fill
      });
    } else {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `table cell background ${cell.background}`
      });
    }
  }
  const borders = cell.borders;
  const topBorder = effectiveCellTopBorder(cell);
  const bottomBorder = effectiveCellBottomBorder(cell);
  paintBorderEdge(primitives, {
    side: "top",
    border: sides.top ? topBorder : undefined,
    box,
    context
  });
  paintBorderEdge(primitives, {
    side: "bottom",
    border: sides.bottom ? bottomBorder : undefined,
    box,
    context
  });
  if (sideSegments && sideSegments.length > 0) {
    for (const segment of sideSegments) {
      const segBox = {
        xPx: box.xPx,
        yPx: box.yPx + segment.topOffset,
        widthPx: box.widthPx,
        heightPx: segment.height
      };
      paintBorderEdge(primitives, {
        side: "left",
        border: segment.drawLeft ? segment.left : undefined,
        box: segBox,
        context,
        centerSideOnGrid
      });
      paintBorderEdge(primitives, {
        side: "right",
        border: segment.right,
        box: segBox,
        context,
        centerSideOnGrid
      });
    }
  } else {
    paintBorderEdge(primitives, {
      side: "left",
      border: sides.left ? borders?.left : undefined,
      box,
      context,
      centerSideOnGrid
    });
    paintBorderEdge(primitives, {
      side: "right",
      border: borders?.right,
      box,
      context,
      centerSideOnGrid
    });
  }
  const edgeBands = getTableCellEdgeBands({
    cell,
    insets: borderInsets,
    drawLeft: sides.left,
    sideSegments
  });
  const padding = resolveTableCellPadding(cell);
  const directionMode = cellTextDirectionMode(cell.textDirection);
  const isRotated = directionMode === "rotated" && context.cellTextMode === "print" && turnsInPrint(cell.blocks);
  if (!isRotated && directionMode !== "horizontal") {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.verticalCellText,
      pageIndex: context.pageIndex,
      detail: `w:textDirection ${cell.textDirection} paints horizontally`
    });
  }
  const rotationDegrees = cellTextRotationDegrees(cell.textDirection);
  const contentWidthPx = isRotated ? Math.max(1, box.heightPx - padding.top - padding.bottom) : Math.max(0, cellMeasure.width - padding.left - padding.right);
  const wrap = isRotated ? { kind: "turned", width: contentWidthPx } : { kind: "measured", width: contentWidthPx };
  const turnCentre = tableCellTurnCentre({
    boxWidth: box.widthPx,
    boxHeight: box.heightPx,
    bands: edgeBands
  });
  const originXPx = box.xPx + turnCentre.x;
  const originYPx = box.yPx + turnCentre.y;
  const flowLeftPx = box.xPx + edgeBands.left + collapsedLeftInsetPx + padding.left;
  const contentXPx = isRotated ? originXPx - contentWidthPx / 2 : flowLeftPx;
  const contentBox = tableCellContentBox({
    cell,
    measuredHeight: cellMeasure.height,
    boxHeight: box.heightPx,
    insets: borderInsets
  });
  const flowTopPx = box.yPx + contentBox.contentTop;
  const resolvePageAnchored = pageGeometry === undefined ? undefined : (run, paragraphY) => {
    const position = resolveAnchoredImagePosition(run, flowTopPx - pageGeometry.marginTop + paragraphY, pageGeometry);
    return {
      x: pageGeometry.marginLeft + position.x - flowLeftPx,
      y: pageGeometry.marginTop + position.y - flowTopPx,
      side: position.side
    };
  };
  const floatingImages = getTableCellFloatingImages(cell, cellMeasure, contentWidthPx, resolvePageAnchored);
  const floatingZones = buildTableCellFloatingZones(floatingImages, contentWidthPx);
  const contentHeightPx = isRotated ? walkTableCellFlow({
    blocks: cell.blocks,
    measures: cellMeasure.blocks,
    gaps: cellMeasure.gaps,
    wrap,
    floatingZones
  }, () => {
    return;
  }) : cellMeasure.height;
  const contentYPx = isRotated ? originYPx - contentHeightPx / 2 : flowTopPx;
  const cellPictureViewport = isRotated ? { left: contentXPx, right: contentXPx + contentWidthPx } : intersectHorizontalClipViewports(context.inlinePictureViewport, {
    left: box.xPx,
    right: box.xPx + box.widthPx
  });
  composer.push(primitives);
  primitives.length = 0;
  const cellClipPx = bandFrom(box, contentBox.clip);
  const contentExtent = isRotated ? {
    left: originXPx - contentHeightPx / 2,
    right: originXPx + contentHeightPx / 2,
    top: originYPx - contentWidthPx / 2,
    bottom: originYPx + contentWidthPx / 2
  } : {
    left: box.xPx,
    right: box.xPx + box.widthPx,
    top: contentYPx,
    bottom: contentYPx + Math.max(0, cellMeasure.height - padding.top - padding.bottom)
  };
  const overflows = contentExtent.left < box.xPx - CELL_OVERFLOW_EPSILON_PX || contentExtent.right > box.xPx + box.widthPx + CELL_OVERFLOW_EPSILON_PX || contentExtent.top < cellClipPx.top - CELL_OVERFLOW_EPSILON_PX || contentExtent.bottom > cellClipPx.bottom + CELL_OVERFLOW_EPSILON_PX;
  let contentBandPx;
  if (lineBandPx) {
    contentBandPx = intersectBands(lineBandPx, cellClipPx);
  } else if (overflows) {
    contentBandPx = cellClipPx;
  }
  const contentLayer = [];
  const ownLayer = [];
  for (const image of floatingImages) {
    ownLayer.push((target) => {
      target.push(paintImage({
        source: image,
        rect: {
          xPx: flowLeftPx + image.x,
          yPx: flowTopPx + image.y,
          widthPx: image.width,
          heightPx: image.height
        },
        context,
        label: "table cell floating image",
        item: unsupportedRunItem(context, image.anchor.block, image.anchor.run)
      }));
    });
  }
  const contentComposer = createPageComposer();
  let contentVisibleBand = visibleBand ?? contentBandPx;
  if (contentVisibleBand && contentBandPx) {
    contentVisibleBand = intersectBands(contentVisibleBand, contentBandPx);
  }
  const horizontalBand = context.splitRowText === "visible" ? contentVisibleBand : visibleBand;
  paintCellBlocks({
    composer: contentComposer,
    floatingLayer: ownLayer,
    contentLayer,
    blocks: cell.blocks,
    measures: cellMeasure.blocks,
    xPx: contentXPx,
    yPx: contentYPx,
    floatOrigin: { xPx: flowLeftPx, yPx: flowTopPx },
    wrap,
    inlinePictureViewport: cellPictureViewport,
    context,
    paintTextBox,
    visibleBand: isRotated ? undefined : horizontalBand,
    gaps: cellMeasure.gaps,
    nested,
    floatingZones
  });
  const contentBounds = isRotated || contentBandPx ? undefined : primitivesBounds(contentComposer.primitives());
  if (contentBounds && (contentBounds.left < box.xPx - CELL_OVERFLOW_EPSILON_PX || contentBounds.right > box.xPx + box.widthPx + CELL_OVERFLOW_EPSILON_PX)) {
    contentBandPx = cellClipPx;
  }
  if (isRotated || contentBandPx) {
    const children = [...contentComposer.primitives()];
    const painted = isRotated && children.length ? [
      {
        kind: "rotateGroup",
        degrees: rotationDegrees,
        originXPx,
        originYPx,
        children,
        regions: [...contentComposer.regions()]
      }
    ] : children;
    if (contentBandPx) {
      composer.push([
        {
          kind: "clipGroup",
          rect: bandRect(box, contentBandPx),
          children: painted,
          regions: isRotated ? [] : [...contentComposer.regions()]
        }
      ]);
    } else {
      composer.push(painted);
    }
  } else {
    composer.adopt(contentComposer);
  }
  if (contentLayer.length > 0) {
    const nestedClip = contentBandPx ?? cellClipPx;
    floatingLayer.push((target) => {
      const clipped = createPageComposer();
      paintFloatingLayer(contentLayer, clipped);
      target.push([
        {
          kind: "clipGroup",
          rect: bandRect(box, nestedClip),
          children: [...clipped.primitives()],
          regions: [...clipped.regions()]
        }
      ]);
    });
  }
  floatingLayer.push(...ownLayer);
  const diagonals = [
    { border: borders?.topLeftToBottomRight, from: "topLeft" },
    { border: borders?.topRightToBottomLeft, from: "topRight" }
  ];
  for (const { border, from } of diagonals) {
    const stroke = strokeFor(border, context, "table cell diagonal border");
    if (!stroke) {
      continue;
    }
    primitives.push({
      kind: "line",
      x1Px: box.xPx,
      y1Px: from === "topLeft" ? box.yPx : box.yPx + box.heightPx,
      x2Px: box.xPx + box.widthPx,
      y2Px: from === "topLeft" ? box.yPx + box.heightPx : box.yPx,
      stroke
    });
  }
  composer.push(primitives);
};
var paintCellBlocks = ({
  composer,
  floatingLayer,
  contentLayer,
  blocks,
  measures,
  xPx,
  yPx,
  floatOrigin,
  wrap,
  inlinePictureViewport,
  context,
  paintTextBox,
  visibleBand,
  gaps,
  nested,
  floatingZones
}) => {
  const widthPx = wrap.width;
  walkTableCellFlow({ blocks, measures, gaps, wrap, floatingZones }, (step) => {
    if (step.kind === "missing") {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.missingBlock,
        pageIndex: context.pageIndex,
        detail: step.block === undefined ? `table cell content at index ${String(step.index)} has no block` : `table cell block ${String(step.block.id)} has no measure`,
        ...step.block === undefined ? {} : { item: unsupportedItem(context, step.block.id) }
      });
      return;
    }
    const { index, block, measure, placement, floatAnchorTop } = step;
    const nestedPlaced = block.kind === "table" && measure.kind === "table" ? nestedTableMeasure({
      block,
      measure,
      opening: nested.get(block.id)
    }) : undefined;
    if (nestedPlaced !== undefined && isOutsideBand(visibleBand, yPx + placement.top, yPx + placement.contentTop + nestedPlaced.totalHeight)) {
      return;
    }
    if (block.kind === "paragraph" && measure.kind === "paragraph") {
      const previous = blocks[index - 1];
      const next = blocks[index + 1];
      const fragment = {
        kind: "paragraph",
        blockId: block.id,
        x: xPx,
        y: yPx + placement.contentTop,
        width: widthPx,
        height: placement.contentHeight,
        fromLine: 0,
        toLine: measure.lines.length
      };
      composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.paragraph, context }), () => {
        paintParagraphFragment({
          composer,
          fragment,
          block,
          measure,
          context,
          inlinePictureViewport,
          ...context.splitRowText === "visible" && visibleBand ? { visibleBand } : {},
          ...previous?.kind === "paragraph" ? {
            prevParagraph: {
              block: previous,
              gapPx: placement.leadingSpacing
            }
          } : {},
          ...next?.kind === "paragraph" ? { nextParagraph: { block: next } } : {}
        });
      });
      return;
    }
    if (block.kind === "table" && nestedPlaced !== undefined) {
      const fragment = {
        blockId: block.id,
        x: xPx,
        y: yPx + placement.contentTop,
        width: nestedPlaced.totalWidth,
        height: nestedPlaced.totalHeight
      };
      composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.table, context }), () => {
        paintTableBlock({
          composer,
          block,
          measure: nestedPlaced,
          xPx: fragment.x,
          yPx: fragment.y,
          context: {
            ...context,
            inlinePictureViewport
          },
          paintTextBox,
          visibleBand,
          floatingLayer: contentLayer
        });
      });
      return;
    }
    if (block.kind === "image" && measure.kind === "image") {
      const fragment = {
        kind: "image",
        blockId: block.id,
        x: xPx,
        y: yPx + placement.contentTop,
        width: measure.width,
        height: measure.height
      };
      composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.image, context }), () => {
        composer.push(paintImageFragment(fragment, block, context));
      });
      return;
    }
    if (block.kind === "textBox" && measure.kind === "textBox") {
      const floating = isFloatingTextBoxBlock(block);
      const origin = floating ? tableCellFloatingTextBoxOrigin({
        block,
        anchorTop: floatAnchorTop,
        contentWidth: widthPx
      }) : { x: 0, y: placement.contentTop };
      const corner = floating ? floatOrigin : { xPx, yPx };
      const fragment = {
        kind: "textBox",
        blockId: block.id,
        x: corner.xPx + origin.x,
        y: corner.yPx + origin.y,
        width: measure.width,
        height: measure.height
      };
      const paint = (target) => {
        target.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.textBox, context }), () => {
          paintTextBox({
            composer: target,
            fragment,
            block,
            measure,
            context
          });
        });
      };
      if (floating) {
        floatingLayer.push(paint);
      } else {
        paint(composer);
      }
      return;
    }
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.fragmentKind,
      pageIndex: context.pageIndex,
      detail: `table cell content of kind ${block.kind} is not painted`,
      item: unsupportedItem(context, block.id)
    });
  });
};
var rowIsPainted = (row) => row !== undefined && row.hidden !== true;
var paintTableBody = ({
  composer,
  floatingLayer,
  pageGeometry,
  block,
  measure,
  xPx,
  yPx,
  rows,
  context,
  paintTextBox,
  visibleBand,
  rowClips
}) => {
  const grid = buildTableCellGrid(block.rows, measure.columnWidths.length);
  const placements = buildTableCellPlacements({
    grid,
    columnWidths: measure.columnWidths,
    bidi: block.bidi === true,
    cellSpacing: block.cellSpacing
  });
  const bordersSeparated = (block.cellSpacing ?? 0) > 0;
  const tableRowTops = [0];
  for (let rowIndex = 0;rowIndex < measure.rows.length; rowIndex += 1) {
    tableRowTops.push((tableRowTops.at(-1) ?? 0) + (measure.rows[rowIndex]?.height ?? 0));
  }
  const { fromRow, toRow, rowTops, lastRow } = (() => {
    switch (rows.kind) {
      case "repeatedHeader":
        return {
          fromRow: 0,
          toRow: rows.headerRowCount,
          rowTops: repeatedHeaderRowTops(tableRowTops, rows.headerRowCount),
          lastRow: rows.headerRowCount - 1
        };
      case "body":
        return {
          fromRow: rows.fromRow,
          toRow: rows.toRow,
          rowTops: tableRowTops,
          lastRow: measure.rows.length - 1
        };
      default:
        return panic("unhandled table rows");
    }
  })();
  const paintRow = (rowIndex, rowYPx) => {
    const row = block.rows[rowIndex];
    const rowMeasure = measure.rows[rowIndex];
    if (!rowIsPainted(row) || !rowMeasure) {
      return;
    }
    const rowTop = rowTops[rowIndex] ?? 0;
    if (isOutsideBand(visibleBand, rowYPx, rowYPx + tableRowPaintBottom(row, rowIndex, rowTops) - rowTop)) {
      return;
    }
    const paintedAbove = (column) => tablePlacedCellAbove({ measure, rowIndex, column });
    composer.region({
      kind: HIT_REGION_KINDS.tableRow,
      rect: {
        xPx,
        yPx: rowYPx,
        widthPx: measure.columnWidths.reduce((total, width) => total + width, 0),
        heightPx: rowMeasure.height
      },
      model: { rowIndex }
    }, () => {
      paintRowGaps(row, rowIndex, rowYPx);
      paintRowCells({ row, rowMeasure, rowIndex, rowYPx, paintedAbove });
    });
  };
  const paintRowGaps = (row, rowIndex, rowYPx) => {
    if (row.gapFill === undefined) {
      return;
    }
    const fill = parseDisplayColor(row.gapFill);
    if (!fill) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `table cell spacing fill ${row.gapFill}`
      });
      return;
    }
    const rects = tableRowGapRects({
      rowCount: block.rows.length,
      lastRow,
      rowIndex,
      rowTops,
      grid,
      placements,
      columnWidths: measure.columnWidths,
      cellSpacing: block.cellSpacing,
      bidi: block.bidi === true
    });
    composer.push(rects.map((rect) => ({
      kind: "rect",
      rect: {
        xPx: xPx + rect.x,
        yPx: rowYPx + rect.y,
        widthPx: rect.width,
        heightPx: rect.height
      },
      fill
    })));
  };
  const paintRowCells = ({
    row,
    rowMeasure,
    rowIndex,
    rowYPx,
    paintedAbove
  }) => {
    const cellBands = rowIndex >= fromRow ? rowClips?.[rowIndex - fromRow]?.cells : undefined;
    for (let cellIndex = 0;cellIndex < row.cells.length; cellIndex += 1) {
      const cell = row.cells[cellIndex];
      const cellMeasure = rowMeasure.cells[cellIndex];
      if (!cell || !cellMeasure) {
        continue;
      }
      const cellBand = cellBands?.[cellIndex];
      const placement = placements.get(cell);
      if (!placement) {
        continue;
      }
      const placedCell = {
        measure,
        rowIndex,
        column: placement.sourceColumn
      };
      const rowSpan = tableCellShownRowSpan({ cell, rowIndex, lastRow });
      const spanEnd = Math.min(rowTops.length - 1, rowIndex + rowSpan);
      const slotHeightPx = spanEnd > rowIndex ? rowTops[spanEnd] - rowTops[rowIndex] : rowMeasure.height;
      const spacing = getTableCellSpacingInsetsY(block.cellSpacing, rowIndex, rowSpan, block.rows.length);
      const heightPx = Math.max(0, slotHeightPx - spacing.top - spacing.bottom);
      const atLogicalStart = placement.sourceColumn === 0;
      const atLogicalEnd = placement.sourceColumn + placement.columnSpan >= measure.columnWidths.length;
      const isFirstColumn = block.bidi === true ? atLogicalEnd : atLogicalStart;
      const leftNeighborColumn = block.bidi === true ? placement.sourceColumn + placement.columnSpan : placement.sourceColumn - 1;
      const leftCell = getSourceCellAt(grid, rowIndex, leftNeighborColumn);
      const box = {
        xPx: xPx + placement.left,
        yPx: rowYPx + spacing.top,
        widthPx: placement.width,
        heightPx
      };
      const sideSegments = rowSpan > 1 && cell.rowBorders !== undefined ? buildTableCellSideSegments({
        cell,
        rowIndex,
        rowSpan,
        rowTops,
        spacingTop: spacing.top,
        boxHeight: heightPx,
        grid,
        leftNeighborColumn,
        isFirstColumn,
        bordersSeparated
      }) : undefined;
      const drawLeft = bordersSeparated || isFirstColumn || !hasVisibleBorder(effectiveCellSideBorderAt(grid, leftCell, "right", rowIndex));
      const firstSegment = sideSegments?.[0];
      const collapsedLeftInsetPx = collapsedInteriorLeftBorderInset({
        bordersSeparated,
        isFirstColumn,
        drawLeft: firstSegment ? firstSegment.drawLeft : drawLeft,
        bidi: block.bidi === true,
        ownLeftBorder: firstSegment ? firstSegment.left : effectiveCellSideBorderAt(grid, cell, "left", rowIndex)
      });
      const centerSideOnGrid = block.sideBorderAlignment === "gridCenter" && !bordersSeparated;
      composer.region({
        kind: HIT_REGION_KINDS.tableCell,
        rect: box,
        model: { rowIndex, columnIndex: placement.sourceColumn }
      }, () => {
        paintCell({
          composer,
          floatingLayer,
          pageGeometry,
          cell,
          cellMeasure,
          nested: measure.opening?.nested ?? NO_NESTED_OPENINGS,
          box,
          borderInsets: getTableCellBorderInsets({
            grid,
            cell,
            rowAbove: tablePlacedCellAbove(placedCell),
            bordersSeparated
          }),
          context,
          paintTextBox,
          visibleBand,
          ...cellBand ? {
            contentBandPx: {
              top: rowYPx + cellBand.top,
              bottom: rowYPx + cellBand.bottom
            }
          } : {},
          ...sideSegments && sideSegments.length > 0 ? { sideSegments } : {},
          collapsedLeftInsetPx,
          centerSideOnGrid,
          sides: {
            top: tableCellPaintsTopEdge({
              bordersSeparated,
              ...tableCellNeighbourAbove(grid, paintedAbove(placement.sourceColumn), placement.sourceColumn)
            }),
            bottom: !tableCellSpansShownRowAfter(grid, cell, lastRow),
            left: drawLeft,
            right: true
          }
        });
      });
    }
  };
  let cursorYPx = yPx;
  for (let rowIndex = fromRow;rowIndex < toRow; rowIndex += 1) {
    const rowMeasure = measure.rows[rowIndex];
    if (!rowMeasure) {
      continue;
    }
    paintRow(rowIndex, cursorYPx);
    cursorYPx += rowMeasure.height;
  }
};
var paintFragmentBottomBorders = ({
  composer,
  fragment,
  block,
  measure,
  context
}) => {
  if (fragment.continuesOnNext !== true || fragment.bottomClip === undefined)
    return;
  const primitives = [];
  for (const { left, width, border } of tableFragmentBottomBorders({
    fragment,
    block,
    measure
  })) {
    paintBorderEdge(primitives, {
      border,
      side: "bottom",
      label: "table fragment bottom border",
      box: {
        xPx: fragment.x + left,
        yPx: fragment.y,
        widthPx: width,
        heightPx: fragment.height
      },
      context
    });
  }
  composer.push(primitives);
};
var paintTableBlock = ({
  composer,
  floatingLayer,
  block,
  measure,
  xPx,
  yPx,
  context,
  paintTextBox,
  visibleBand
}) => {
  const layer = floatingLayer ?? [];
  paintTableBody({
    composer,
    floatingLayer: layer,
    pageGeometry: undefined,
    block,
    measure,
    xPx,
    yPx,
    rows: { kind: "body", fromRow: 0, toRow: block.rows.length },
    context,
    paintTextBox,
    visibleBand
  });
  if (floatingLayer === undefined) {
    paintFloatingLayer(layer, composer);
  }
};
var paintTableFragment = ({
  composer,
  pageGeometry,
  fragment,
  block,
  measure: tableMeasure,
  context,
  paintTextBox
}) => {
  const measure = tableFragmentMeasure({
    fragment,
    block,
    measure: tableMeasure
  });
  const headerRowCount = fragment.continuesFromPrev === true ? fragment.headerRowCount ?? 0 : 0;
  let headerHeightPx = 0;
  for (let rowIndex = 0;rowIndex < headerRowCount; rowIndex += 1) {
    headerHeightPx += measure.rows[rowIndex]?.height ?? 0;
  }
  const paintHeaders = (into, floatingLayer) => {
    if (headerRowCount === 0) {
      return;
    }
    paintTableBody({
      composer: into,
      floatingLayer,
      pageGeometry,
      block,
      measure,
      xPx: fragment.x,
      yPx: fragment.y,
      rows: { kind: "repeatedHeader", headerRowCount },
      context,
      paintTextBox,
      visibleBand: undefined
    });
  };
  const topClipPx = fragment.topClip ?? 0;
  const paintBody = ({
    into,
    floatingLayer,
    visibleBand
  }) => {
    paintTableBody({
      composer: into,
      floatingLayer,
      pageGeometry,
      block,
      measure,
      xPx: fragment.x,
      yPx: fragment.y + headerHeightPx - topClipPx,
      rows: {
        kind: "body",
        fromRow: fragment.fromRow,
        toRow: fragment.toRow
      },
      context,
      paintTextBox,
      visibleBand,
      rowClips: tableFragmentRowClips(fragment, measure)
    });
  };
  if (fragment.topClip === undefined && fragment.bottomClip === undefined) {
    const floatingLayer = [];
    paintHeaders(composer, floatingLayer);
    paintBody({ into: composer, floatingLayer });
    paintFloatingLayer(floatingLayer, composer);
    return;
  }
  const headerLayer = [];
  paintHeaders(composer, headerLayer);
  const clip = {
    xPx: fragment.x,
    yPx: fragment.y + headerHeightPx,
    widthPx: fragment.width,
    heightPx: Math.max(0, fragment.height - headerHeightPx)
  };
  const clipped = createPageComposer();
  const bodyLayer = [];
  paintBody({
    into: clipped,
    floatingLayer: bodyLayer,
    visibleBand: tableHasFloatingCellContent(block) ? undefined : { top: clip.yPx, bottom: clip.yPx + clip.heightPx }
  });
  paintFloatingLayer(bodyLayer, clipped);
  composer.push([
    {
      kind: "clipGroup",
      rect: clip,
      children: [...clipped.primitives()],
      regions: [...clipped.regions()]
    }
  ]);
  paintFloatingLayer(headerLayer, composer);
  paintFragmentBottomBorders({ composer, fragment, block, measure, context });
};
export {
  paintTableBlock,
  paintTableFragment
};
