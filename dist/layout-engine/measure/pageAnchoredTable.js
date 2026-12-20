// src/layout-engine/measure/pageAnchoredTable.ts
var anchorPageYs = new WeakMap;
var assumedAnchorPageYs = new WeakMap;
var ANCHOR_TOLERANCE_PX = 0.5;
var isPageAnchoredTable = (block) => block.kind === "table" && block.floating !== undefined && block.floating.vertAnchor !== "text" && (block.floating.tblpY !== undefined || block.floating.tblpYSpec !== undefined);
var recordTableAnchorPageY = (fragment, pageY) => {
  anchorPageYs.set(fragment, pageY);
};
var recordAssumedTableAnchorPageY = (measure, pageY) => {
  assumedAnchorPageYs.set(measure, pageY);
};
var tableAnchorsAgree = ({
  blocks,
  measures,
  anchorPageYs: placed
}) => blocks.every((block, index) => {
  const pageY = placed.get(block.id);
  if (pageY === undefined)
    return true;
  const measure = measures[index];
  const assumed = measure === undefined ? undefined : assumedAnchorPageYs.get(measure);
  return assumed !== undefined && Math.abs(assumed - pageY) <= ANCHOR_TOLERANCE_PX;
});
var collectTableAnchorPageYs = (layout) => {
  const found = new Map;
  for (const page of layout.pages) {
    for (const fragment of page.fragments) {
      if (fragment.kind !== "table")
        continue;
      const pageY = anchorPageYs.get(fragment);
      if (pageY !== undefined)
        found.set(fragment.blockId, pageY);
    }
  }
  return found;
};
export {
  collectTableAnchorPageYs,
  isPageAnchoredTable,
  recordAssumedTableAnchorPageY,
  recordTableAnchorPageY,
  tableAnchorsAgree
};
