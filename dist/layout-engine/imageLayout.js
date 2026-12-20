// src/layout-engine/imageLayout.ts
import { bandSkipSpaceBefore } from "./bandSkip.js";
function layoutImage(block, measure, paginator) {
  if (block.anchor?.isAnchored) {
    layoutAnchoredImage(block, measure, paginator);
    return;
  }
  const opening = paginator.getCurrentState();
  const openingPage = opening.page;
  const state = paginator.ensureFits(bandSkipSpaceBefore(measure, opening, openingPage) + measure.height);
  const bandSkip = bandSkipSpaceBefore(measure, state, openingPage);
  const fragment = {
    kind: "image",
    blockId: block.id,
    x: paginator.getColumnX(state.columnIndex),
    y: 0,
    width: measure.width,
    height: measure.height,
    ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
    ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {}
  };
  const result = paginator.addFragment(fragment, measure.height, bandSkip, 0);
  fragment.y = result.y;
}
function layoutAnchoredImage(block, measure, paginator) {
  const state = paginator.getCurrentState();
  const anchor = block.anchor;
  if (!anchor) {
    return;
  }
  const x = anchor.offsetH ?? paginator.getColumnX(state.columnIndex);
  const y = anchor.offsetV ?? state.cursorY;
  const fragment = {
    kind: "image",
    blockId: block.id,
    x,
    y,
    width: measure.width,
    height: measure.height,
    ...block.pmStart !== undefined ? { pmStart: block.pmStart } : {},
    ...block.pmEnd !== undefined ? { pmEnd: block.pmEnd } : {},
    isAnchored: true,
    zIndex: anchor.behindDoc ? -1 : 1
  };
  paginator.addUnflowedFragment(fragment);
}
export {
  layoutImage
};
