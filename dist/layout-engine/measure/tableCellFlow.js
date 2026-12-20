// src/layout-engine/measure/tableCellFlow.ts
import { measuredLineRangeHeight } from "../lineFlow.js";
import {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore,
  isEmptyParagraph
} from "../paragraphSpacing.js";
import { isFloatingTextBoxBlock } from "../types.js";
import {
  measuredFieldValues,
  measureGappedParagraph,
  NO_LINE_GAPS
} from "./measureParagraph.js";
var NO_TABLE_CELL_GAPS = {
  blocks: new Map,
  lines: new Map
};
var TABLE_CELL_FLOW_POSITION = {
  start: "start",
  interior: "interior"
};
var TABLE_CELL_TRAILING_SPACING_TYPE = {
  none: "none",
  retained: "retained",
  suppressedAtCellEnd: "suppressedAtCellEnd"
};
var NO_CELL_FLOW_GAPS = {
  blocks: undefined,
  gaps: NO_TABLE_CELL_GAPS
};
var createTableCellFlowState = ({
  blocks,
  gaps
}) => ({
  height: 0,
  floatAnchorTop: 0,
  position: TABLE_CELL_FLOW_POSITION.start,
  previousParagraphWasEmpty: false,
  trailingSpacing: { type: TABLE_CELL_TRAILING_SPACING_TYPE.none },
  blockGaps: byBlock(blocks, gaps.blocks),
  lineGaps: byBlock(blocks, gaps.lines),
  pendingGap: 0
});
var byBlock = (blocks, values) => new Map([...values].flatMap(([index, value]) => {
  const block = blocks?.[index];
  return block === undefined ? [] : [[block, value]];
}));
var trailingSpacingValue = (spacing) => {
  switch (spacing.type) {
    case TABLE_CELL_TRAILING_SPACING_TYPE.none:
      return 0;
    case TABLE_CELL_TRAILING_SPACING_TYPE.retained:
    case TABLE_CELL_TRAILING_SPACING_TYPE.suppressedAtCellEnd:
      return spacing.value;
    default: {
      const unhandled = spacing;
      return unhandled;
    }
  }
};
var finishTableCellFlow = (state) => {
  if (state.trailingSpacing.type === TABLE_CELL_TRAILING_SPACING_TYPE.suppressedAtCellEnd) {
    return state.height;
  }
  return state.height + trailingSpacingValue(state.trailingSpacing);
};
var isSuppressedParagraphMeasure = (measure) => measure.totalHeight === 0 && measure.lines.every(({ lineHeight }) => lineHeight === 0);
var paragraphSpacing = (block, measure) => {
  if (isSuppressedParagraphMeasure(measure)) {
    return { before: 0, after: 0 };
  }
  return {
    before: getParagraphSpacingBefore(block),
    after: getParagraphSpacingAfter(block)
  };
};
var getTableCellBlockContentHeight = (block, measure) => {
  if (block.kind === "textBox" && isFloatingTextBoxBlock(block)) {
    return 0;
  }
  if (block.kind === "paragraph" && measure.kind === "paragraph") {
    return measuredLineRangeHeight(measure.lines, 0, measure.lines.length);
  }
  if ("totalHeight" in measure) {
    return measure.totalHeight;
  }
  if ("height" in measure) {
    return measure.height;
  }
  return 0;
};
var placeTableCellBlock = (state, block, measure) => {
  const top = state.height;
  const contentHeight = getTableCellBlockContentHeight(block, measure);
  const gap = state.pendingGap + (state.blockGaps.get(block) ?? 0);
  state.pendingGap = 0;
  if (block.kind === "paragraph" && measure.kind === "paragraph" && isSuppressedParagraphMeasure(measure)) {
    state.floatAnchorTop = top;
    state.pendingGap = gap;
    return { top, contentTop: top, contentHeight: 0, leadingSpacing: 0 };
  }
  if (block.kind === "textBox" && isFloatingTextBoxBlock(block)) {
    state.pendingGap = gap;
    return { top, contentTop: top, contentHeight: 0, leadingSpacing: 0 };
  }
  if (block.kind !== "paragraph" || measure.kind !== "paragraph") {
    const leadingSpacing = trailingSpacingValue(state.trailingSpacing) + gap;
    const contentTop = top + leadingSpacing;
    state.height = contentTop + contentHeight;
    state.floatAnchorTop = state.height;
    state.position = TABLE_CELL_FLOW_POSITION.interior;
    state.previousParagraphWasEmpty = false;
    state.trailingSpacing = { type: TABLE_CELL_TRAILING_SPACING_TYPE.none };
    return { top: top + gap, contentTop, contentHeight, leadingSpacing };
  }
  const spacing = paragraphSpacing(block, measure);
  const empty = isEmptyParagraph(block);
  const before = state.position === TABLE_CELL_FLOW_POSITION.start && block.attrs?.automaticSpacing?.before === true ? 0 : spacing.before;
  const trailingSpacing = trailingSpacingValue(state.trailingSpacing);
  const leadingSpacing = (empty && state.previousParagraphWasEmpty ? before + trailingSpacing : collapseParagraphSpacing({ before, after: trailingSpacing })) + gap;
  const contentTop = top + leadingSpacing;
  state.height = contentTop + contentHeight;
  state.floatAnchorTop = contentTop;
  state.position = TABLE_CELL_FLOW_POSITION.interior;
  state.previousParagraphWasEmpty = empty;
  const suppressAfterAtCellEnd = block.attrs?.automaticSpacing?.after === true && block.attrs.listNumbering === undefined;
  state.trailingSpacing = {
    type: suppressAfterAtCellEnd ? TABLE_CELL_TRAILING_SPACING_TYPE.suppressedAtCellEnd : TABLE_CELL_TRAILING_SPACING_TYPE.retained,
    value: spacing.after
  };
  return { top: top + gap, contentTop, contentHeight, leadingSpacing };
};
var reflowTableCellParagraph = (state, { block, measure, width, floatingZones }) => {
  const preview = placeTableCellBlock({ ...state }, block, measure);
  return measureGappedParagraph(block, width, {
    fieldValues: measuredFieldValues(block, measure),
    floatingZones,
    paragraphYOffset: preview.contentTop,
    lineGaps: state.lineGaps.get(block) ?? NO_LINE_GAPS
  });
};
var walkTableCellFlow = ({ blocks, measures, gaps, wrap, floatingZones }, visit) => {
  const state = createTableCellFlowState({ blocks, gaps });
  const count = Math.max(blocks.length, measures.length);
  for (let index = 0;index < count; index += 1) {
    const block = blocks[index];
    const measured = measures[index];
    if (block === undefined || measured === undefined) {
      visit({ kind: "missing", index, block });
      continue;
    }
    const measure = block.kind === "paragraph" && measured.kind === "paragraph" && (wrap.kind === "turned" || floatingZones.length > 0) ? reflowTableCellParagraph(state, {
      block,
      measure: measured,
      width: wrap.width,
      floatingZones
    }) : measured;
    const floatAnchorTop = state.floatAnchorTop;
    const placement = placeTableCellBlock(state, block, measure);
    visit({
      kind: "placed",
      index,
      block,
      measure,
      placement,
      floatAnchorTop,
      flowBottom: state.height
    });
  }
  return finishTableCellFlow(state);
};
export {
  NO_CELL_FLOW_GAPS,
  NO_TABLE_CELL_GAPS,
  createTableCellFlowState,
  finishTableCellFlow,
  getTableCellBlockContentHeight,
  placeTableCellBlock,
  walkTableCellFlow
};
