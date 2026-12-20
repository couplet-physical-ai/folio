// src/layout-engine/measure/textBoxParagraphLayout.ts
import { panic } from "better-result";
import { measuredLineRangeHeight } from "../lineFlow.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore
} from "../paragraphSpacing.js";
function layoutTextBoxContent(blocks, measures) {
  if (blocks.length !== measures.length) {
    panic("layoutTextBoxContent: block and measure counts must match");
  }
  const placements = [];
  let totalHeight = 0;
  let trailingSpacing = 0;
  for (let index = 0;index < blocks.length; index += 1) {
    const block = blocks[index];
    const measure = measures[index];
    if (block.kind === "table") {
      if (measure.kind !== "table") {
        panic("layoutTextBoxContent: block and measure kinds must match");
      }
      const leadingSpacing = trailingSpacing;
      const contentHeight = measure.totalHeight;
      placements.push({ leadingSpacing, contentHeight });
      totalHeight += leadingSpacing + contentHeight;
      trailingSpacing = 0;
      continue;
    }
    if (measure.kind !== "paragraph") {
      panic("layoutTextBoxContent: block and measure kinds must match");
    }
    const leadingSpacing = collapseParagraphSpacing({
      before: getParagraphSpacingBefore(block),
      after: trailingSpacing
    });
    const contentHeight = measuredLineRangeHeight(measure.lines, 0, measure.lines.length);
    placements.push({ leadingSpacing, contentHeight });
    totalHeight += leadingSpacing + contentHeight;
    trailingSpacing = getParagraphSpacingAfter(block);
  }
  return { placements, totalHeight: totalHeight + trailingSpacing };
}
export {
  layoutTextBoxContent
};
