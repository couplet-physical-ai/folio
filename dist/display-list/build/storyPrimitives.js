// src/display-list/build/storyPrimitives.ts
import {
  headerFooterSpaceBefore,
  isPositionedHeaderFooterTextBoxBlock,
  resolveHeaderFooterFloatingTablePosition,
  resolveHeaderFooterTextBoxPosition
} from "../../layout-engine/measure/headerFooterPlacement.js";
import { noteSpaceBefore } from "../../layout-engine/measure/storyParagraphSpacing.js";
import { resolveTableInlineOffset } from "../../layout-engine/measure/tableInlinePlacement.js";
import { resolveAnchoredImagePosition } from "../../layout-painter/anchoredImagePosition.js";
import { isFloatingImageRun } from "../../layout-painter/renderUtils.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { paintImage, paintImageFragment } from "./imagePrimitives.js";
import { paintParagraphFragment } from "./paragraphPrimitives.js";
import { blockRegion, storyBlockRegion } from "./regions.js";
import { paintTableFragment } from "./tablePrimitives.js";
import { paintTextBoxFragment } from "./textBoxPrimitives.js";
import { unsupportedItem, unsupportedRunItem } from "./unsupported.js";
var isAnchoredImage = (block) => block.anchor?.isAnchored === true;
var paintStoryBlock = ({
  composer,
  block,
  measure,
  xPx,
  yPx,
  spaceBeforePx = 0,
  widthPx,
  context,
  label,
  prevParagraph,
  nextParagraph
}) => {
  if (block.kind === "paragraph" && measure.kind === "paragraph") {
    const fragment = {
      kind: "paragraph",
      blockId: block.id,
      x: xPx,
      y: yPx + spaceBeforePx,
      width: widthPx,
      height: measure.totalHeight - spaceBeforePx,
      fromLine: 0,
      toLine: measure.lines.length
    };
    composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.paragraph, context }), () => {
      paintParagraphFragment({
        fragment,
        block,
        measure,
        context,
        composer,
        ...prevParagraph === undefined ? {} : { prevParagraph },
        ...nextParagraph === undefined ? {} : { nextParagraph }
      });
    });
    return;
  }
  if (block.kind === "table" && measure.kind === "table") {
    const fragment = {
      kind: "table",
      blockId: block.id,
      x: xPx,
      y: yPx,
      width: measure.totalWidth,
      height: measure.totalHeight,
      fromRow: 0,
      toRow: block.rows.length
    };
    composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.table, context }), () => {
      paintTableFragment({
        fragment,
        block,
        measure,
        context,
        composer,
        pageGeometry: undefined,
        paintTextBox: paintTextBoxFragment
      });
    });
    return;
  }
  if (block.kind === "image" && measure.kind === "image") {
    const fragment = {
      kind: "image",
      blockId: block.id,
      x: xPx,
      y: yPx,
      width: measure.width,
      height: measure.height
    };
    composer.region(blockRegion({ fragment, kind: HIT_REGION_KINDS.image, context }), () => {
      composer.push(paintImageFragment(fragment, block, context));
    });
    return;
  }
  if (block.kind === "textBox" && measure.kind === "textBox") {
    const fragment = {
      kind: "textBox",
      blockId: block.id,
      x: xPx,
      y: yPx,
      width: measure.width,
      height: measure.height
    };
    composer.region(storyBlockRegion({ fragment, kind: HIT_REGION_KINDS.textBox, context }), () => {
      paintTextBoxFragment({ composer, fragment, block, measure, context });
    });
    return;
  }
  context.unsupported.report({
    construct: UNSUPPORTED_CONSTRUCT.measureMismatch,
    pageIndex: context.pageIndex,
    detail: `${label}: block ${String(block.id)} is a ${block.kind} with a ${measure.kind} measure`,
    item: unsupportedItem(context, block.id)
  });
};
var measuredHeightPx = (measure) => {
  switch (measure.kind) {
    case "paragraph":
    case "table":
      return measure.totalHeight;
    case "image":
    case "textBox":
      return measure.height;
    case "sectionBreak":
    case "pageBreak":
    case "columnBreak":
      return 0;
    default:
      return 0;
  }
};
var paintHeaderFooterFloatingImage = ({
  composer,
  run,
  block,
  paragraphYPx,
  page,
  context,
  label
}) => {
  const contentWidth = page.size.w - page.margins.left - page.margins.right;
  const geometry = {
    pageWidth: page.size.w,
    pageHeight: page.size.h,
    marginLeft: page.margins.left,
    marginTop: page.margins.top,
    marginRight: page.margins.right,
    marginBottom: page.margins.bottom,
    ...page.authoredMargins === undefined ? {} : { authoredMargins: page.authoredMargins },
    contentWidth,
    contentHeight: page.size.h - page.margins.top - page.margins.bottom
  };
  const position = resolveAnchoredImagePosition(run, paragraphYPx - page.margins.top, geometry);
  const fragment = {
    blockId: block.id,
    x: page.margins.left + position.x,
    y: page.margins.top + position.y,
    width: run.width,
    height: run.height,
    ...run.pmStart === undefined ? {} : { pmStart: run.pmStart },
    ...run.pmEnd === undefined ? {} : { pmEnd: run.pmEnd }
  };
  composer.region(storyBlockRegion({ fragment, kind: HIT_REGION_KINDS.image, context }), () => {
    composer.push(paintImage({
      source: run,
      rect: {
        xPx: fragment.x,
        yPx: fragment.y,
        widthPx: fragment.width,
        heightPx: fragment.height
      },
      context,
      label: `${label} floating image`,
      item: unsupportedRunItem(context, block, run)
    }));
  });
};
var paintFootnoteBlocks = ({
  composer,
  blocks,
  measures,
  xPx,
  yPx,
  widthPx,
  context,
  label
}) => {
  let cursorYPx = yPx;
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (measure === undefined) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.missingBlock,
        pageIndex: context.pageIndex,
        detail: `${label}: block ${String(block.id)} has no measure`,
        item: unsupportedItem(context, block.id)
      });
      continue;
    }
    const prevBlock = blocks[index - 1];
    const nextBlock = blocks[index + 1];
    const nextMeasure = measures[index + 1];
    const spaceBeforePx = noteSpaceBefore(block, measure);
    paintStoryBlock({
      composer,
      block,
      measure,
      xPx,
      yPx: cursorYPx,
      spaceBeforePx,
      widthPx,
      context,
      label,
      ...prevBlock?.kind === "paragraph" ? { prevParagraph: { block: prevBlock, gapPx: spaceBeforePx } } : {},
      ...nextBlock?.kind === "paragraph" && nextMeasure !== undefined ? {
        nextParagraph: {
          block: nextBlock,
          gapPx: noteSpaceBefore(nextBlock, nextMeasure)
        }
      } : {}
    });
    cursorYPx += measuredHeightPx(measure);
  }
};
var headerFooterFlowHeightPx = (block, measure) => {
  if (block.kind === "paragraph" && measure.kind === "paragraph") {
    return measure.totalHeight;
  }
  if (block.kind === "table" && measure.kind === "table") {
    return block.floating ? 0 : measure.totalHeight;
  }
  if (block.kind === "image" && measure.kind === "image") {
    return isAnchoredImage(block) ? 0 : measure.height;
  }
  if (block.kind === "textBox" && measure.kind === "textBox") {
    return isPositionedHeaderFooterTextBoxBlock(block) ? 0 : measure.height;
  }
  return 0;
};
var isAnchoredPictureRun = (run) => run.kind === "image" && (isFloatingImageRun(run) || run.position !== undefined);
var storyLayoutInfo = ({
  page,
  xPx,
  yPx,
  widthPx
}) => ({
  flowLeft: xPx,
  flowTop: yPx,
  contentWidth: widthPx,
  pageWidth: page.size.w,
  pageHeight: page.size.h,
  margins: page.margins
});
var paintHeaderFooterTextBox = (story, { block, measure, flowY, paragraphTopById }) => {
  const { left, top } = resolveHeaderFooterTextBoxPosition({
    block,
    measure,
    flowY,
    paragraphTopById,
    layout: storyLayoutInfo(story)
  });
  paintStoryBlock({
    composer: story.composer,
    block,
    measure,
    xPx: story.xPx + left,
    yPx: story.yPx + top,
    widthPx: story.widthPx,
    context: story.context,
    label: story.label
  });
};
var paintHeaderFooterBehindContent = (story) => {
  const { composer, blocks, measures, yPx, page, context, label } = story;
  const paragraphTopById = new Map;
  let cursorYPx = yPx;
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (measure === undefined) {
      continue;
    }
    if (block.kind === "paragraph") {
      paragraphTopById.set(block.id, cursorYPx - yPx);
      for (const run of block.runs) {
        if (isAnchoredPictureRun(run) && run.wrapType === "behind") {
          paintHeaderFooterFloatingImage({
            composer,
            run,
            block,
            paragraphYPx: cursorYPx,
            page,
            context,
            label
          });
        }
      }
    }
    if (block.kind === "textBox" && measure.kind === "textBox" && block.wrapType === "behind") {
      paintHeaderFooterTextBox(story, {
        block,
        measure,
        flowY: cursorYPx - yPx,
        paragraphTopById
      });
    }
    cursorYPx += headerFooterFlowHeightPx(block, measure);
  }
};
var paintHeaderFooterBlocks = (story) => {
  const {
    composer,
    blocks,
    measures,
    xPx,
    yPx,
    widthPx,
    page,
    context,
    label
  } = story;
  const paragraphTopById = new Map;
  let cursorYPx = yPx;
  const reportOutOfFlow = (detail) => {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.headerFooterContent,
      pageIndex: context.pageIndex,
      detail: `${label}: ${detail}`
    });
  };
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (measure === undefined) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.missingBlock,
        pageIndex: context.pageIndex,
        detail: `${label}: block ${String(block.id)} has no measure`,
        item: unsupportedItem(context, block.id)
      });
      continue;
    }
    const blockYPx = cursorYPx;
    cursorYPx += headerFooterFlowHeightPx(block, measure);
    switch (block.kind) {
      case "paragraph": {
        if (measure.kind !== "paragraph") {
          break;
        }
        paragraphTopById.set(block.id, blockYPx - yPx);
        paintStoryBlock({
          composer,
          block,
          measure,
          xPx,
          yPx: blockYPx,
          spaceBeforePx: headerFooterSpaceBefore(block, measure),
          widthPx,
          context,
          label
        });
        for (const run of block.runs) {
          if (isAnchoredPictureRun(run) && run.wrapType !== "behind") {
            paintHeaderFooterFloatingImage({
              composer,
              run,
              block,
              paragraphYPx: blockYPx,
              page,
              context,
              label
            });
          }
        }
        continue;
      }
      case "table": {
        if (measure.kind !== "table") {
          break;
        }
        const { left, top } = block.floating ? resolveHeaderFooterFloatingTablePosition(block.floating, measure, storyLayoutInfo(story), blockYPx - yPx) : {
          left: resolveTableInlineOffset({
            table: block,
            frameWidth: widthPx,
            tableWidth: measure.totalWidth
          }),
          top: blockYPx - yPx
        };
        paintStoryBlock({
          composer,
          block,
          measure,
          xPx: xPx + left,
          yPx: yPx + top,
          widthPx,
          context,
          label
        });
        continue;
      }
      case "image": {
        if (measure.kind !== "image") {
          break;
        }
        if (isAnchoredImage(block)) {
          reportOutOfFlow(`image ${String(block.id)} is anchored and is not painted`);
          continue;
        }
        paintStoryBlock({
          composer,
          block,
          measure,
          xPx,
          yPx: blockYPx,
          widthPx,
          context,
          label
        });
        continue;
      }
      case "textBox": {
        if (measure.kind !== "textBox") {
          break;
        }
        if (block.wrapType !== "behind") {
          paintHeaderFooterTextBox(story, {
            block,
            measure,
            flowY: blockYPx - yPx,
            paragraphTopById
          });
        }
        continue;
      }
      case "pageBreak":
      case "columnBreak":
      case "sectionBreak":
        continue;
      default:
        continue;
    }
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.measureMismatch,
      pageIndex: context.pageIndex,
      detail: `${label}: block ${String(block.id)} is a ${block.kind} with a ${measure.kind} measure`,
      item: unsupportedItem(context, block.id)
    });
  }
};
export {
  paintFootnoteBlocks,
  paintHeaderFooterBehindContent,
  paintHeaderFooterBlocks
};
