// src/layout-engine/measure/storyParagraphSpacing.ts
import { measuredLineAdvance } from "../lineFlow.js";
import { collapseParagraphSpacing } from "../paragraphSpacing.js";
var noteSpaceBefore = (block, measure) => block?.kind === "paragraph" && measure.kind === "paragraph" && measure.totalHeight > 0 ? block.attrs?.spacing?.before ?? 0 : 0;
var spaceBelowLines = (measure, before) => measure.lines.reduce((space, line) => space - measuredLineAdvance(line), measure.totalHeight - before);
var collapseStoryParagraphSpacing = ({
  blocks,
  measures,
  flowHeightOf
}) => {
  const collapsed = measures.slice();
  let lead = null;
  for (const [index, measure] of measures.entries()) {
    const block = blocks[index];
    if (block === undefined || flowHeightOf(block, measure) === 0) {
      continue;
    }
    if (block.kind !== "paragraph") {
      lead = null;
      continue;
    }
    const before = block.attrs?.spacing?.before ?? 0;
    const previous = lead === null ? undefined : collapsed[lead.index];
    if (lead !== null && previous?.kind === "paragraph") {
      const shared = Math.min(lead.after + before - collapseParagraphSpacing({ before, after: lead.after }), spaceBelowLines(previous, lead.before));
      if (shared > 0) {
        collapsed[lead.index] = {
          ...previous,
          totalHeight: previous.totalHeight - shared
        };
      }
    }
    lead = { index, before, after: block.attrs?.spacing?.after ?? 0 };
  }
  return collapsed;
};
export {
  collapseStoryParagraphSpacing,
  noteSpaceBefore
};
