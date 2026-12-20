// src/layout-engine/sectionVerticalAlignment.ts
import { maxOf } from "../utils/extremes.js";
var isFlowFragment = (fragment) => {
  switch (fragment.kind) {
    case "paragraph":
      return true;
    case "table":
      return !fragment.isFloating;
    case "image":
      return !fragment.isAnchored;
    case "textBox":
      return !fragment.isPositioned;
    default:
      return false;
  }
};
var alignedOffset = (alignment, availableHeight) => {
  switch (alignment) {
    case "center":
      return availableHeight / 2;
    case "bottom":
      return availableHeight;
    case "top":
    case "both":
      return 0;
    default:
      return 0;
  }
};
var alignPage = (page, alignment) => {
  if (alignment !== "center" && alignment !== "bottom") {
    return page;
  }
  const flow = page.fragments.filter(isFlowFragment);
  if (flow.length === 0) {
    return page;
  }
  const contentBottom = page.size.h - page.margins.bottom - (page.footnoteReservedHeight ?? 0);
  const occupiedBottom = maxOf(flow.map((fragment) => fragment.y + fragment.height));
  const offset = alignedOffset(alignment, Math.max(0, contentBottom - occupiedBottom));
  if (offset === 0) {
    return page;
  }
  const flowSet = new Set(flow);
  return {
    ...page,
    fragments: page.fragments.map((fragment) => flowSet.has(fragment) ? { ...fragment, y: fragment.y + offset } : fragment)
  };
};
var applySectionVerticalAlignment = (layout, alignments) => {
  if (alignments === undefined) {
    return layout;
  }
  let changed = false;
  const pages = layout.pages.map((page) => {
    const aligned = alignPage(page, alignments[page.sectionIndex ?? 0]);
    changed ||= aligned !== page;
    return aligned;
  });
  return changed ? { ...layout, pages } : layout;
};
export {
  applySectionVerticalAlignment
};
