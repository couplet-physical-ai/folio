// src/layout-bridge/convert/headerFooterStoryLimit.ts
import { measuredLineAdvance } from "../../layout-engine/lineFlow.js";
var LIMIT_TOLERANCE_PX = 0.01;
var headerFooterStoryLimit = (pageHeight) => pageHeight / 2;
function limitHeaderFooterStory({
  blocks,
  measuredBlocks,
  measures,
  flowHeightOf,
  pageHeight
}) {
  const limit = headerFooterStoryLimit(pageHeight) + LIMIT_TOLERANCE_PX;
  let total = 0;
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (measure !== undefined)
      total += flowHeightOf(block, measure);
  }
  if (total <= limit)
    return { blocks, measures };
  const keptBlocks = [];
  const keptMeasures = [];
  let top = 0;
  let cut = false;
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (measure === undefined)
      continue;
    const height = flowHeightOf(block, measure);
    if (height === 0 || !cut && top + height <= limit) {
      keptBlocks.push(block);
      keptMeasures.push(measure);
      top += height;
      continue;
    }
    if (measure.kind === "paragraph") {
      const measured = measuredBlocks[index];
      const before = cut || measured?.kind !== "paragraph" ? 0 : measured.attrs?.spacing?.before ?? 0;
      let bottom = top + before;
      let fits = 0;
      if (!cut) {
        for (const line of measure.lines) {
          const next = bottom + measuredLineAdvance(line);
          if (next > limit)
            break;
          bottom = next;
          fits += 1;
        }
      }
      keptBlocks.push(block);
      if (fits === measure.lines.length && fits > 0) {
        keptMeasures.push(measure);
        top += height;
        continue;
      }
      keptMeasures.push({
        kind: "paragraph",
        lines: measure.lines.slice(0, fits),
        totalHeight: fits === 0 ? 0 : bottom - top
      });
      top = fits === 0 ? top : bottom;
    }
    cut = true;
  }
  return { blocks: keptBlocks, measures: keptMeasures };
}
export {
  headerFooterStoryLimit,
  limitHeaderFooterStory
};
