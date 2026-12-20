// src/layout-engine/noteAreaFlow.ts
import { measuredLineRangeHeight } from "./lineFlow.js";
import { getParagraphSpacingAfter } from "./paragraphSpacing.js";
import {
  NOTE_SEPARATOR_RULE_THICKNESS,
  NOTE_SEPARATOR_WIDTH_FRACTION
} from "./types.js";
function createNoteAreaContinuation(noteAreas, paginator) {
  const continuation = noteAreas?.continuationSeparator;
  if (continuation === undefined) {
    return;
  }
  const { block, measure } = continuation;
  const height = measuredLineRangeHeight(measure.lines, 0, measure.lines.length);
  return (state, x, width) => {
    const fragment = {
      kind: "paragraph",
      blockId: block.id,
      x,
      y: state.cursorY,
      width,
      height,
      fromLine: 0,
      toLine: measure.lines.length
    };
    paginator.addUnflowedFragment(fragment);
    state.trailingSpacing = getParagraphSpacingAfter(block);
    return height;
  };
}
function continuesNoteArea(noteAreas, block) {
  return noteAreas?.noteStoryByBlockId.has(String(block.id)) === true;
}
function annotateNoteAreas(layout, blocks, measures, noteAreas) {
  if (noteAreas === undefined) {
    return layout;
  }
  const measureById = new Map;
  for (const [index, block] of blocks.entries()) {
    const measure = measures[index];
    if (noteAreas.separatorBlockIds.has(String(block.id)) && measure?.kind === "paragraph") {
      measureById.set(String(block.id), measure);
    }
  }
  const continuation = noteAreas.continuationSeparator;
  if (continuation !== undefined) {
    measureById.set(String(continuation.block.id), continuation.measure);
  }
  for (const page of layout.pages) {
    const endnoteIds = new Set;
    for (const fragment of page.fragments) {
      const story = noteAreas.noteStoryByBlockId.get(String(fragment.blockId));
      if (story?.kind === "endnote")
        endnoteIds.add(story.noteId);
    }
    if (endnoteIds.size > 0)
      page.endnoteIds = [...endnoteIds];
    const rules = [];
    for (const fragment of page.fragments) {
      if (fragment.kind !== "paragraph" || fragment.fromLine !== 0) {
        continue;
      }
      const kind = noteAreas.separatorBlockIds.get(String(fragment.blockId));
      const firstLine = measureById.get(String(fragment.blockId))?.lines.at(0);
      if (kind === undefined || firstLine === undefined) {
        continue;
      }
      rules.push({
        x: fragment.x,
        y: fragment.y + (firstLine.lineHeight - NOTE_SEPARATOR_RULE_THICKNESS) / 2,
        width: fragment.width * separatorWidthFraction(kind)
      });
    }
    if (rules.length > 0) {
      page.noteSeparators = rules;
    }
  }
  return layout;
}
function separatorWidthFraction(kind) {
  switch (kind) {
    case "separator":
      return NOTE_SEPARATOR_WIDTH_FRACTION;
    case "continuationSeparator":
      return 1;
    default: {
      const exhaustive = kind;
      return exhaustive;
    }
  }
}
export {
  annotateNoteAreas,
  continuesNoteArea,
  createNoteAreaContinuation
};
