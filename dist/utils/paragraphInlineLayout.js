// src/utils/paragraphInlineLayout.ts
import { panic } from "better-result";
import { measuredLineBaseline } from "../layout-engine/lineFlow.js";
import { getListMarkerInlineWidth } from "../layout-engine/measure/listMarkerWidth.js";
import { isFloatingImageRun } from "../layout-engine/types.js";
import { isRtlParagraph } from "./paragraphBaseDirection.js";
import { getParagraphFrame } from "./paragraphFrame.js";
import { inlineImageBoundingBox } from "./rotationBoundingBox.js";
var hangingPunctuationOverflow = (line, capacityPx) => Math.min(line.hangingPunctuationWidth ?? 0, Math.max(0, line.width - capacityPx));
var intersectHorizontalClipViewports = (first, second) => {
  if (first === undefined)
    return second;
  const left = Math.max(first.left, second.left);
  return { left, right: Math.max(left, Math.min(first.right, second.right)) };
};
var inlinePictureVisibleBounds = ({
  pictureLeft,
  pictureWidth,
  viewport
}) => {
  const left = Math.max(pictureLeft, viewport.left);
  return {
    left,
    right: Math.max(left, Math.min(pictureLeft + pictureWidth, viewport.right))
  };
};
var pageHorizontalColumns = ({
  layout,
  contentLeft,
  contentWidth
}) => {
  if (layout === undefined || layout.count < 2) {
    return [];
  }
  const equalWidth = (contentWidth - layout.gap * (layout.count - 1)) / layout.count;
  const columns = [];
  let left = contentLeft;
  for (let index = 0;index < layout.count; index += 1) {
    const width = layout.widths?.at(index) ?? equalWidth;
    columns.push({ left, width });
    left += width + (layout.gaps?.[index] ?? layout.gap);
  }
  return columns;
};
var columnPictureClipViewportForFragment = ({
  paper,
  columns,
  fragmentX,
  fragmentWidth,
  inlinePictureViewport
}) => {
  if (inlinePictureViewport !== undefined)
    return inlinePictureViewport;
  if (columns.length === 0) {
    return paper;
  }
  const columnIndex = columns.findIndex((column) => column.left === fragmentX && column.width === fragmentWidth);
  if (columnIndex === -1) {
    return panic("Paragraph fragment has no matching page column clip bounds");
  }
  return columnPictureClipViewportForColumn({ paper, columns, columnIndex });
};
var inlinePictureClipInsets = ({
  pictureLeft,
  pictureWidth,
  viewport
}) => ({
  left: Math.max(0, viewport.left - pictureLeft),
  right: Math.max(0, pictureLeft + pictureWidth - viewport.right)
});
var columnPictureClipViewportForColumn = ({
  paper,
  columns,
  columnIndex
}) => {
  const column = columns[columnIndex];
  if (column === undefined || columns.length < 2) {
    return paper;
  }
  const columnRight = column.left + column.width;
  let left = paper.left;
  let right = paper.right;
  for (const [index, other] of columns.entries()) {
    if (index === columnIndex) {
      continue;
    }
    const otherRight = other.left + other.width;
    if (otherRight <= column.left) {
      left = Math.max(left, (otherRight + column.left) / 2);
    }
    if (other.left >= columnRight) {
      right = Math.min(right, (columnRight + other.left) / 2);
    }
  }
  return { left, right };
};
var resolveImageLineAlign = (imageRun, paragraphAlignment) => {
  const horizontal = imageRun.position?.horizontal;
  if (!horizontal) {
    return paragraphAlignment;
  }
  switch (horizontal.align) {
    case "center":
      return "center";
    case "right":
    case "outside":
      return "right";
    default:
      return "left";
  }
};
var resolveInlineImageLineAlign = ({
  imageRun,
  paragraphAlignment,
  availableWidth
}) => {
  if (!imageRun.position?.horizontal && availableWidth !== undefined && inlineImageBoundingBox(imageRun).width > availableWidth) {
    return "left";
  }
  return resolveImageLineAlign(imageRun, paragraphAlignment);
};
var resolveParagraphLineAlignment = ({
  imageOnlyRun,
  paragraphAlignment,
  availableWidth
}) => imageOnlyRun === undefined ? paragraphAlignment : resolveInlineImageLineAlign({
  imageRun: imageOnlyRun,
  paragraphAlignment,
  availableWidth
}) ?? paragraphAlignment;
var paragraphImageOnlyRun = (block, line) => {
  if (line.fromRun !== line.toRun)
    return;
  const run = block.runs.at(line.fromRun);
  if (run?.kind !== "image" || !isInlinePictureRun(run))
    return;
  return run;
};
var paragraphHasInlinePicture = (block) => block.runs.some((run) => run.kind === "image" && isInlinePictureRun(run));
var paragraphInlinePictureViewport = ({
  block,
  fragment,
  paper,
  columns
}) => {
  if (!paragraphHasInlinePicture(block))
    return;
  if (getParagraphFrame(block) !== undefined) {
    return { left: fragment.x, right: fragment.x + fragment.width };
  }
  return columnPictureClipViewportForFragment({
    paper,
    columns,
    fragmentX: fragment.x,
    fragmentWidth: fragment.width,
    ...fragment.inlinePictureViewport === undefined ? {} : { inlinePictureViewport: fragment.inlinePictureViewport }
  });
};
var isInlinePictureRun = (run) => !isFloatingImageRun(run) && run.displayMode !== "block" && run.wrapType !== "topAndBottom";
var resolveParagraphLineGeometry = ({
  fragment,
  line,
  lineTopYPx,
  alignment,
  isRtl,
  indentLeft,
  indentRight,
  firstLineOffsetPx,
  markerInlineWidthPx,
  isFirstLine,
  imageOnlyRun
}) => {
  const leftOffset = line.leftOffset ?? 0;
  const rightOffset = line.rightOffset ?? 0;
  const firstLineExtra = isFirstLine ? firstLineOffsetPx + markerInlineWidthPx : 0;
  const layoutStartXPx = indentLeft + leftOffset + (isRtl ? 0 : firstLineExtra);
  const layoutRightEdgeXPx = fragment.width - indentRight - rightOffset;
  const leftEdge = fragment.x + layoutStartXPx;
  const rightEdge = fragment.x + layoutRightEdgeXPx - (isRtl ? firstLineExtra : 0);
  const resolvedAlignment = resolveParagraphLineAlignment({
    ...imageOnlyRun === undefined ? {} : { imageOnlyRun },
    paragraphAlignment: alignment,
    availableWidth: rightEdge - leftEdge
  });
  let paintStartXPx;
  switch (resolvedAlignment) {
    case "right":
      paintStartXPx = rightEdge - line.width;
      break;
    case "center":
      paintStartXPx = leftEdge + (rightEdge - leftEdge - line.width) / 2;
      break;
    case "left":
      paintStartXPx = leftEdge;
      break;
    case "justify":
      paintStartXPx = isRtl ? rightEdge - line.width : leftEdge;
      break;
  }
  const baselineYPx = measuredLineBaseline(line, lineTopYPx);
  return {
    alignment: resolvedAlignment,
    paintStartXPx,
    layoutStartXPx,
    layoutRightEdgeXPx,
    textWidthPx: rightEdge - leftEdge,
    baselineYPx,
    lineTopYPx
  };
};
var resolveParagraphLineGeometryForBlock = ({
  fragment,
  block,
  line,
  lineTopYPx,
  isFirstLine
}) => {
  const inlineLayout = resolvePhysicalParagraphInlineLayout(block);
  const indent = block.attrs?.indent;
  const firstLineOffsetPx = indent?.hanging !== undefined && indent.hanging > 0 ? -indent.hanging : indent?.firstLine ?? 0;
  const imageOnlyRun = paragraphImageOnlyRun(block, line);
  return resolveParagraphLineGeometry({
    fragment,
    line,
    lineTopYPx,
    alignment: inlineLayout.alignment,
    isRtl: inlineLayout.isRtl,
    indentLeft: inlineLayout.indentLeft,
    indentRight: inlineLayout.indentRight,
    firstLineOffsetPx,
    markerInlineWidthPx: getListMarkerInlineWidth(block),
    isFirstLine,
    ...imageOnlyRun === undefined ? {} : { imageOnlyRun }
  });
};
var mirrorHorizontalAlignment = (alignment) => {
  if (alignment === "left") {
    return "right";
  }
  if (alignment === "right") {
    return "left";
  }
  return alignment;
};
var justifiedFinalLineStretches = (block) => block.runs.at(-1)?.kind === "lineBreak" || block.attrs?.stretchesFinalLine === true;
var resolvePhysicalParagraphInlineLayout = (block) => {
  const attrs = block.attrs;
  const isRtl = isRtlParagraph(block);
  const mirrorsHorizontalSides = attrs?.bidi === true;
  const explicitAlignment = mirrorsHorizontalSides ? mirrorHorizontalAlignment(attrs?.alignment) : attrs?.alignment;
  const indentLeft = attrs?.indent?.left ?? 0;
  const indentRight = attrs?.indent?.right ?? 0;
  return {
    alignment: explicitAlignment ?? (isRtl ? "right" : "left"),
    ...explicitAlignment === undefined ? {} : { explicitAlignment },
    indentLeft: mirrorsHorizontalSides ? indentRight : indentLeft,
    indentRight: mirrorsHorizontalSides ? indentLeft : indentRight,
    isRtl
  };
};
export {
  columnPictureClipViewportForColumn,
  columnPictureClipViewportForFragment,
  hangingPunctuationOverflow,
  inlinePictureClipInsets,
  inlinePictureVisibleBounds,
  intersectHorizontalClipViewports,
  isInlinePictureRun,
  justifiedFinalLineStretches,
  pageHorizontalColumns,
  paragraphHasInlinePicture,
  paragraphImageOnlyRun,
  paragraphInlinePictureViewport,
  resolveImageLineAlign,
  resolveParagraphLineAlignment,
  resolveParagraphLineGeometry,
  resolveParagraphLineGeometryForBlock,
  resolvePhysicalParagraphInlineLayout
};
