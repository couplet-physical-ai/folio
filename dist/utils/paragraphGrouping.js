// src/utils/paragraphGrouping.ts
import { resolvePhysicalParagraphInlineLayout } from "./paragraphInlineLayout.js";
import { pixelsToTwips } from "./units.js";
var toWholeTwips = (px) => Math.round(pixelsToTwips(px));
var resolveParagraphBoxEdges = (block) => {
  const { indentLeft, indentRight } = resolvePhysicalParagraphInlineLayout(block);
  const hanging = Math.max(0, block.attrs?.indent?.hanging ?? 0);
  const mirrorsHorizontalSides = block.attrs?.bidi === true;
  return {
    leftPx: indentLeft - (mirrorsHorizontalSides ? 0 : hanging),
    rightPx: indentRight - (mirrorsHorizontalSides ? hanging : 0)
  };
};
var paragraphBoxEdgesMatch = (a, b) => {
  const aEdges = resolveParagraphBoxEdges(a);
  const bEdges = resolveParagraphBoxEdges(b);
  return toWholeTwips(aEdges.leftPx) === toWholeTwips(bEdges.leftPx) && toWholeTwips(aEdges.rightPx) === toWholeTwips(bEdges.rightPx);
};
var bordersEqual = (a, b) => {
  if (!a && !b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.style === b.style && a.width === b.width && a.color === b.color && (a.space ?? 0) === (b.space ?? 0);
};
var bordersFormGroup = (a, b) => Boolean(a) && Boolean(b) && bordersEqual(a?.top, b?.top) && bordersEqual(a?.bottom, b?.bottom) && bordersEqual(a?.left, b?.left) && bordersEqual(a?.right, b?.right) && bordersEqual(a?.between, b?.between);
var paragraphsFormBorderGroup = (a, b) => {
  if (!a || !b || b.attrs?.pageBreakBefore) {
    return false;
  }
  return bordersFormGroup(a.attrs?.borders, b.attrs?.borders) && paragraphBoxEdgesMatch(a, b);
};
function borderExtent(border) {
  return (border?.space ?? 0) + (border?.width ?? 0);
}
var NO_EDGES = { top: 0, bottom: 0, group: undefined };
function paragraphBorderAdvances(blocks, index) {
  const block = blocks[index];
  if (block?.kind !== "paragraph" || !block.attrs?.borders)
    return NO_EDGES;
  const { top, bottom } = block.attrs.borders;
  const prev = blocks[index - 1];
  const next = blocks[index + 1];
  const joinsPrev = prev?.kind === "paragraph" && paragraphsFormBorderGroup(prev, block);
  const joinsNext = next?.kind === "paragraph" && paragraphsFormBorderGroup(block, next);
  let group;
  if (joinsPrev)
    group = joinsNext ? "interior" : "last";
  else if (joinsNext)
    group = "first";
  return {
    top: joinsPrev ? 0 : borderExtent(top),
    bottom: joinsNext ? 0 : borderExtent(bottom),
    group
  };
}
function lineBorderAdvance(borders, index, count) {
  return (index === 0 ? borders.top : 0) + (index === count - 1 ? borders.bottom : 0);
}
function fragmentBorderEdges(fragment, borders) {
  const hideTop = fragment.continuesFromPrev || fragment.borderGroup === "interior" || fragment.borderGroup === "last";
  const hideBottom = fragment.continuesOnNext || fragment.borderGroup === "interior" || fragment.borderGroup === "first";
  if (!hideTop && !hideBottom)
    return borders;
  const edges = { ...borders };
  if (hideTop)
    delete edges.top;
  if (hideBottom)
    delete edges.bottom;
  if (fragment.continuesFromPrev)
    delete edges.between;
  return edges;
}
var normalizeShadingKey = (shading) => {
  if (!shading) {
    return;
  }
  const trimmed = shading.trim().toLowerCase();
  return trimmed.length > 0 ? trimmed : undefined;
};
var paragraphsShareShadingGroup = (a, b) => {
  if (!a || !b) {
    return false;
  }
  const aShading = normalizeShadingKey(a.attrs?.shading);
  const bShading = normalizeShadingKey(b.attrs?.shading);
  return aShading !== undefined && aShading === bShading;
};
var resolveBetweenBorderTopOffsetPx = ({
  between,
  gapPx,
  prevSpaceAfterPx
}) => {
  const spacePx = Math.max(0, between.space ?? 0);
  const widthPx = Math.max(0, between.width ?? 0);
  if (gapPx === undefined) {
    return -spacePx - widthPx;
  }
  const effectiveGapPx = Math.max(0, gapPx);
  const effectivePrevAfterPx = Math.min(effectiveGapPx, Math.max(0, prevSpaceAfterPx ?? 0));
  const rawOffsetPx = -effectiveGapPx + effectivePrevAfterPx + spacePx;
  return Math.min(rawOffsetPx, -widthPx);
};
var resolveParagraphBorderVerticalOffsets = ({
  block,
  borders,
  groupedWithPrev,
  groupedWithNext,
  prevParagraph,
  nextParagraph
}) => {
  let topOffsetPx;
  if (groupedWithPrev) {
    topOffsetPx = borders.between ? resolveBetweenBorderTopOffsetPx({
      between: borders.between,
      ...prevParagraph?.gapPx !== undefined ? { gapPx: prevParagraph.gapPx } : {},
      ...prevParagraph?.block.attrs?.spacing?.after !== undefined ? { prevSpaceAfterPx: prevParagraph.block.attrs.spacing.after } : {}
    }) : 0;
  } else {
    topOffsetPx = -borderExtent(borders.top);
  }
  let bottomExtendPx;
  if (groupedWithNext) {
    if (nextParagraph?.gapPx !== undefined) {
      if (borders.between) {
        const nextBetweenTopOffsetPx = resolveBetweenBorderTopOffsetPx({
          between: borders.between,
          gapPx: nextParagraph.gapPx,
          ...block.attrs?.spacing?.after !== undefined ? { prevSpaceAfterPx: block.attrs.spacing.after } : {}
        });
        bottomExtendPx = Math.max(0, nextParagraph.gapPx + nextBetweenTopOffsetPx);
      } else {
        bottomExtendPx = Math.max(0, nextParagraph.gapPx);
      }
    } else {
      bottomExtendPx = 0;
    }
  } else {
    bottomExtendPx = borderExtent(borders.bottom);
  }
  return { topOffsetPx, bottomExtendPx };
};
var resolveParagraphShadingGapTopPx = ({
  block,
  prevParagraph
}) => {
  if (prevParagraph === undefined || prevParagraph.gapPx === undefined || prevParagraph.gapPx <= 0) {
    return 0;
  }
  if (!paragraphsShareShadingGroup(prevParagraph.block, block)) {
    return 0;
  }
  return prevParagraph.gapPx;
};
var adjacentParagraphNeighbor = (current, neighborFragment, neighborBlock, side) => {
  if (neighborFragment?.kind !== "paragraph" || neighborBlock?.kind !== "paragraph") {
    return;
  }
  if (Math.abs(current.x - neighborFragment.x) > 1) {
    return;
  }
  const gapPx = side === "prev" ? current.y - (neighborFragment.y + neighborFragment.height) : neighborFragment.y - (current.y + current.height);
  if (gapPx < -0.5) {
    return;
  }
  return {
    block: neighborBlock,
    gapPx: Math.max(0, gapPx)
  };
};
export {
  adjacentParagraphNeighbor,
  bordersEqual,
  bordersFormGroup,
  fragmentBorderEdges,
  lineBorderAdvance,
  paragraphBorderAdvances,
  paragraphBoxEdgesMatch,
  paragraphsFormBorderGroup,
  paragraphsShareShadingGroup,
  resolveBetweenBorderTopOffsetPx,
  resolveParagraphBorderVerticalOffsets,
  resolveParagraphBoxEdges,
  resolveParagraphShadingGapTopPx
};
