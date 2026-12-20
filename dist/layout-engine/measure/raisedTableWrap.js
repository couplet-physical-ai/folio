// src/layout-engine/measure/raisedTableWrap.ts
import { measuredLineRangeHeight } from "../lineFlow.js";
import {
  hasRaisedTableWrap,
  isFacingTable,
  resolveFloatingTableWrapMargins
} from "./floatingTablePosition.js";
import {
  isUndecoratedParagraphMark
} from "./measureBlocks.js";
import { MIN_WRAP_SEGMENT_WIDTH } from "./measureParagraph.js";
import {
  collectTableAnchorPageYs,
  isPageAnchoredTable,
  tableAnchorsAgree
} from "./pageAnchoredTable.js";
import { settleTextBoxClearance } from "./textBoxClearancePages.js";
var MAX_PLACEMENT_PASSES = 4;
var MAX_PAGE_OVERLAP_COMPARISONS = 16384;
var settledParagraphs = new WeakSet;
var hasSettledRaisedTableWrap = (measure) => settledParagraphs.has(measure);
var collectInputs = (layout, entries) => {
  const inputs = new Map;
  for (const page of layout.pages) {
    const earlierParagraphs = [];
    let remainingComparisons = MAX_PAGE_OVERLAP_COMPARISONS;
    for (const fragment of page.fragments) {
      if (fragment.kind === "paragraph") {
        const entry = entries.get(fragment.blockId);
        if (fragment.height > 0 && entry?.measure.kind === "paragraph" && !isUndecoratedParagraphMark(entry.block)) {
          earlierParagraphs.push({
            paragraph: fragment,
            measure: entry.measure
          });
        }
        continue;
      }
      if (fragment.kind !== "table")
        continue;
      const source = entries.get(fragment.blockId)?.block;
      if (source?.kind !== "table" || !hasRaisedTableWrap(source))
        continue;
      const floating = source.floating;
      const left = fragment.x - (floating?.leftFromText ?? 12);
      const right = fragment.x + fragment.width + (floating?.rightFromText ?? 12);
      const top = fragment.y - (floating?.topFromText ?? 0);
      const bottom = fragment.y + fragment.height + (floating?.bottomFromText ?? 0);
      remainingComparisons -= earlierParagraphs.length;
      if (remainingComparisons < 0)
        return;
      for (const { paragraph, measure } of earlierParagraphs) {
        const paragraphBottom = paragraph.y + paragraph.height;
        const paragraphRight = paragraph.x + paragraph.width;
        if (paragraphBottom <= top || paragraph.y >= bottom || paragraphRight <= left || paragraph.x >= right) {
          continue;
        }
        const { leftMargin, rightMargin } = resolveFloatingTableWrapMargins({
          exclusionLeft: left - paragraph.x,
          exclusionRight: right - paragraph.x,
          frameWidth: paragraph.width
        });
        if (paragraph.width - leftMargin - rightMargin < MIN_WRAP_SEGMENT_WIDTH) {
          continue;
        }
        const paragraphStart = paragraph.y - measuredLineRangeHeight(measure.lines, 0, paragraph.fromLine);
        const zones = inputs.get(paragraph.blockId) ?? [];
        zones.push({
          source: "floatingTable",
          leftMargin,
          rightMargin,
          topY: Math.max(top, paragraph.y) - paragraphStart,
          bottomY: Math.min(bottom, paragraphBottom) - paragraphStart
        });
        inputs.set(paragraph.blockId, zones);
      }
    }
  }
  return inputs;
};
var sameInputs = (before, after) => before.size === after.size && [...before].every(([id, zones]) => {
  const next = after.get(id);
  return next !== undefined && zones.length === next.length && zones.every((zone, index) => {
    const candidate = next[index];
    return candidate !== undefined && zone.topY === candidate.topY && zone.bottomY === candidate.bottomY && zone.leftMargin === candidate.leftMargin && zone.rightMargin === candidate.rightMargin;
  });
});
var sameNumbers = (before, after) => before.size === after.size && [...before].every(([id, value]) => after.get(id) === value);
var collectFacingTableOffsets = (layout, facingTableIds) => {
  const offsets = new Map;
  for (const page of layout.pages) {
    for (const fragment of page.fragments) {
      if (fragment.kind === "table" && facingTableIds.has(fragment.blockId)) {
        offsets.set(fragment.blockId, fragment.x - page.margins.left);
      }
    }
  }
  return offsets;
};
function settleTableWrap({
  blocks,
  measures,
  layout,
  measure
}) {
  const original = { measures, layout: layout(measures) };
  const raised = blocks.some(hasRaisedTableWrap);
  const facingTableIds = new Set(blocks.filter(isFacingTable).map(({ id }) => id));
  const pageAnchored = blocks.some(isPageAnchoredTable);
  if (!raised && !pageAnchored && facingTableIds.size === 0)
    return original;
  const collect = (current) => {
    const facingTableOffsets = facingTableIds.size > 0 ? collectFacingTableOffsets(current.layout, facingTableIds) : new Map;
    const tableAnchorPageYs = pageAnchored ? collectTableAnchorPageYs(current.layout) : new Map;
    if (!raised) {
      return {
        facingTableOffsets,
        tableAnchorPageYs,
        raisedTableWrap: new Map
      };
    }
    const entries = new Map;
    blocks.forEach((block, index) => {
      const blockMeasure = current.measures[index];
      if (blockMeasure !== undefined) {
        entries.set(block.id, { block, measure: blockMeasure });
      }
    });
    const raisedTableWrap = collectInputs(current.layout, entries);
    return raisedTableWrap === undefined ? undefined : { raisedTableWrap, facingTableOffsets, tableAnchorPageYs };
  };
  const anchorsAgree = ({ measures: measured }, { tableAnchorPageYs }) => tableAnchorsAgree({
    blocks,
    measures: measured,
    anchorPageYs: tableAnchorPageYs
  });
  let inputs = collect(original);
  const onlyAnchors = !raised && facingTableIds.size === 0;
  if (onlyAnchors && inputs !== undefined && anchorsAgree(original, inputs)) {
    return original;
  }
  let latest = original;
  for (let pass = 0;pass < MAX_PLACEMENT_PASSES && inputs !== undefined && (inputs.raisedTableWrap.size > 0 || inputs.facingTableOffsets.size > 0 || inputs.tableAnchorPageYs.size > 0); pass += 1) {
    const measured = measure(inputs);
    const current = { measures: measured, layout: layout(measured) };
    const nextInputs = collect(current);
    if (nextInputs === undefined)
      return original;
    if (sameInputs(inputs.raisedTableWrap, nextInputs.raisedTableWrap) && sameNumbers(inputs.facingTableOffsets, nextInputs.facingTableOffsets) && anchorsAgree(current, nextInputs)) {
      for (const [index, block] of blocks.entries()) {
        const paragraph = measured[index];
        if (inputs.raisedTableWrap.has(block.id) && paragraph?.kind === "paragraph") {
          settledParagraphs.add(paragraph);
        }
      }
      return current;
    }
    inputs = nextInputs;
    latest = current;
  }
  if (onlyAnchors)
    return latest;
  return original;
}
function settleBodyFloatingWrap({
  blocks,
  measures,
  layout,
  measure
}) {
  return settleTextBoxClearance({
    blocks,
    settle: (pageStarts) => {
      const inputs = pageStarts === undefined ? {} : { textBoxClearancePageStarts: pageStarts };
      return settleTableWrap({
        blocks,
        measures: pageStarts === undefined ? measures : measure(inputs),
        layout,
        measure: (wrap) => measure({ ...inputs, ...wrap })
      });
    }
  });
}
export {
  hasSettledRaisedTableWrap,
  settleBodyFloatingWrap
};
