// src/display-list/build/textBoxPrimitives.ts
import { nestedTableMeasure } from "../../layout-engine/measure/tableFragmentRows.js";
import { layoutTextBoxContent } from "../../layout-engine/measure/textBoxParagraphLayout.js";
import { DEFAULT_TEXTBOX_MARGINS } from "../../layout-engine/types.js";
import { presetDashForOutlineAttr } from "../../types/documentEnumValues.js";
import {
  hasHorizontalFlip,
  hasVerticalFlip,
  parseRotationDegrees
} from "../../utils/rotationBoundingBox.js";
import { HIT_REGION_KINDS } from "../primitives.js";
import {
  UNSUPPORTED_CONSTRUCT,
  UNSUPPORTED_ITEM_PARTS
} from "../unsupportedConstructs.js";
import { parseDisplayColor } from "./colors.js";
import { paintParagraphFragment } from "./paragraphPrimitives.js";
import { blockRegion, createPageComposer } from "./regions.js";
import { resolveOutlineStroke } from "./strokes.js";
import { paintTableBlock } from "./tablePrimitives.js";
import { unsupportedItem } from "./unsupported.js";
var resolveTextBoxVerticalAlign = ({
  verticalAlign,
  innerHeightPx,
  contentHeightPx
}) => {
  const extraHeightPx = Math.max(0, innerHeightPx - contentHeightPx);
  switch (verticalAlign) {
    case undefined:
    case "top":
      return { kind: "aligned", offsetPx: 0 };
    case "middle":
      return { kind: "aligned", offsetPx: extraHeightPx / 2 };
    case "bottom":
      return { kind: "aligned", offsetPx: extraHeightPx };
    case "distributed":
    case "justified":
      return { kind: "unsupported", anchor: verticalAlign };
    default:
      return { kind: "aligned", offsetPx: 0 };
  }
};
var paintTextBoxFragment = ({
  composer,
  fragment,
  block,
  measure,
  context
}) => {
  const rotation = parseRotationDegrees(block.transform);
  const flipH = hasHorizontalFlip(block.transform);
  const flipV = hasVerticalFlip(block.transform);
  if (rotation === 0 && !flipH && !flipV) {
    paintUnrotatedTextBoxFragment({
      composer,
      fragment,
      block,
      measure,
      context
    });
    return;
  }
  const inner = createPageComposer();
  paintUnrotatedTextBoxFragment({
    composer: inner,
    fragment,
    block,
    measure,
    context: context.footnoteTextBand ? { ...context, footnoteTextBand: undefined } : context
  });
  composer.push([
    {
      kind: "rotateGroup",
      degrees: rotation,
      originXPx: fragment.x + fragment.width / 2,
      originYPx: fragment.y + fragment.height / 2,
      ...flipH ? { scaleX: -1 } : {},
      ...flipV ? { scaleY: -1 } : {},
      children: inner.primitives(),
      regions: inner.regions()
    }
  ]);
};
var paintUnrotatedTextBoxFragment = ({
  composer,
  fragment,
  block,
  measure,
  context
}) => {
  const primitives = [];
  const box = {
    xPx: fragment.x,
    yPx: fragment.y,
    widthPx: fragment.width,
    heightPx: fragment.height
  };
  if (block.fillColor) {
    const fill = parseDisplayColor(block.fillColor);
    if (fill) {
      primitives.push({ kind: "rect", rect: box, fill });
    } else {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `text box fill ${block.fillColor}`,
        item: unsupportedItem(context, block.id, UNSUPPORTED_ITEM_PARTS.textBoxFill)
      });
    }
  } else if (block.fillGradient) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.textBoxGradientFill,
      pageIndex: context.pageIndex,
      detail: "text box gradient fill",
      item: unsupportedItem(context, block.id, UNSUPPORTED_ITEM_PARTS.textBoxFill)
    });
  }
  let outlineWidthPx = 0;
  const outlineDash = presetDashForOutlineAttr(block.outlineStyle) ?? "solid";
  if (block.outlineWidth !== undefined && block.outlineWidth > 0 && outlineDash !== "none") {
    const { stroke, unresolvedColor } = resolveOutlineStroke({
      width: block.outlineWidth,
      dash: outlineDash,
      color: block.outlineColor ?? "#000000"
    });
    if (unresolvedColor !== undefined) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `text box outline ${unresolvedColor}`,
        item: unsupportedItem(context, block.id, UNSUPPORTED_ITEM_PARTS.textBoxOutline)
      });
    }
    if (stroke) {
      outlineWidthPx = stroke.thicknessPx;
      const inset = stroke.thicknessPx / 2;
      primitives.push({
        kind: "rect",
        rect: {
          xPx: box.xPx + inset,
          yPx: box.yPx + inset,
          widthPx: Math.max(0, box.widthPx - stroke.thicknessPx),
          heightPx: Math.max(0, box.heightPx - stroke.thicknessPx)
        },
        stroke
      });
    }
  }
  const margins = block.margins ?? DEFAULT_TEXTBOX_MARGINS;
  const innerWidthPx = fragment.width - margins.left - margins.right;
  const innerHeightPx = box.heightPx - outlineWidthPx * 2 - margins.top - margins.bottom;
  const layout = layoutTextBoxContent(block.content, measure.innerMeasures);
  const verticalAlignment = resolveTextBoxVerticalAlign({
    verticalAlign: block.verticalAlign,
    innerHeightPx,
    contentHeightPx: layout.totalHeight
  });
  if (verticalAlignment.kind === "unsupported") {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.textBoxVerticalAlign,
      pageIndex: context.pageIndex,
      detail: `text box anchor ${verticalAlignment.anchor} paints from the top`
    });
  }
  const verticalOffsetPx = verticalAlignment.kind === "aligned" ? verticalAlignment.offsetPx : 0;
  let cursorYPx = box.yPx + outlineWidthPx + margins.top + verticalOffsetPx;
  for (let index = 0;index < block.content.length; index += 1) {
    const contentBlock = block.content[index];
    const contentMeasure = measure.innerMeasures[index];
    const placement = layout.placements[index];
    if (!contentBlock || !contentMeasure || !placement) {
      continue;
    }
    cursorYPx += placement.leadingSpacing;
    if (contentBlock.kind === "paragraph" && contentMeasure.kind === "paragraph") {
      const previous = block.content[index - 1];
      const next = block.content[index + 1];
      const nextPlacement = layout.placements[index + 1];
      composer.push(primitives);
      primitives.length = 0;
      const contentFragment = {
        kind: "paragraph",
        blockId: contentBlock.id,
        x: box.xPx + outlineWidthPx + margins.left,
        y: cursorYPx,
        width: innerWidthPx,
        height: placement.contentHeight,
        fromLine: 0,
        toLine: contentMeasure.lines.length
      };
      composer.region(blockRegion({
        fragment: contentFragment,
        kind: HIT_REGION_KINDS.paragraph,
        context
      }), () => {
        paintParagraphFragment({
          composer,
          fragment: contentFragment,
          block: contentBlock,
          measure: contentMeasure,
          context,
          inlinePictureViewport: {
            left: contentFragment.x,
            right: contentFragment.x + contentFragment.width
          },
          ...previous?.kind === "paragraph" ? {
            prevParagraph: {
              block: previous,
              gapPx: placement.leadingSpacing
            }
          } : {},
          ...next?.kind === "paragraph" ? {
            nextParagraph: {
              block: next,
              ...nextPlacement !== undefined ? { gapPx: nextPlacement.leadingSpacing } : {}
            }
          } : {}
        });
      });
    } else if (contentBlock.kind === "table" && contentMeasure.kind === "table") {
      composer.push(primitives);
      primitives.length = 0;
      const contentFragment = {
        blockId: contentBlock.id,
        x: box.xPx + outlineWidthPx + margins.left,
        y: cursorYPx,
        width: contentMeasure.totalWidth,
        height: contentMeasure.totalHeight
      };
      composer.region(blockRegion({
        fragment: contentFragment,
        kind: HIT_REGION_KINDS.table,
        context
      }), () => {
        paintTableBlock({
          composer,
          block: contentBlock,
          measure: nestedTableMeasure({
            block: contentBlock,
            measure: contentMeasure,
            opening: undefined
          }),
          xPx: contentFragment.x,
          yPx: contentFragment.y,
          context,
          paintTextBox: paintTextBoxFragment
        });
      });
    } else {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.fragmentKind,
        pageIndex: context.pageIndex,
        detail: `text box content of kind ${contentBlock.kind} is not painted`,
        item: unsupportedItem(context, contentBlock.id)
      });
    }
    cursorYPx += placement.contentHeight;
  }
  composer.push(primitives);
};
export {
  paintTextBoxFragment
};
