// src/paged-layout/editorScrollRoot.ts
import { prefersReducedMotionBehavior } from "./scrollNavigation.js";
var EDITOR_SCROLL_ROOT_SELECTOR = "[data-folio-scroll]";
var getEditorScrollRoot = (element) => element?.closest(EDITOR_SCROLL_ROOT_SELECTOR) ?? null;
var scrollEditorTo = (element, options) => {
  getEditorScrollRoot(element)?.scrollTo(options);
};
var scrollClipBoxToOrigin = (box) => {
  if (box.scrollLeft !== 0)
    box.scrollLeft = 0;
  if (box.scrollTop !== 0)
    box.scrollTop = 0;
};
var scrollEditorBy = (element, delta) => {
  const root = getEditorScrollRoot(element);
  if (root) {
    scrollEditorTo(root, { top: root.scrollTop + delta, behavior: "instant" });
  }
};
var nearestScrollOffset = ({
  targetStart,
  targetEnd,
  viewportStart,
  viewportEnd
}) => {
  const above = targetStart < viewportStart;
  const below = targetEnd > viewportEnd;
  if (above && below)
    return 0;
  const targetSize = targetEnd - targetStart;
  const viewportSize = viewportEnd - viewportStart;
  if (above && targetSize <= viewportSize || below && targetSize > viewportSize) {
    return targetStart - viewportStart;
  }
  if (below && targetSize <= viewportSize || above && targetSize > viewportSize) {
    return targetEnd - viewportEnd;
  }
  return 0;
};
var SMOOTH_SCROLL_MAX_VIEWPORTS = 2;
var navigationScrollBehavior = (distance, viewportHeight) => Math.abs(distance) > viewportHeight * SMOOTH_SCROLL_MAX_VIEWPORTS ? "instant" : prefersReducedMotionBehavior();
var scrollEditorElementIntoView = (element, {
  block = "center",
  behavior,
  margin = 0,
  rect
} = {}) => {
  const root = getEditorScrollRoot(element);
  if (!root || !element) {
    return;
  }
  const targetRect = rect ?? element.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const visibleTop = rootRect.top + root.clientTop;
  const targetTop = targetRect.top - visibleTop + root.scrollTop;
  const targetBottom = targetRect.bottom - visibleTop + root.scrollTop;
  let top;
  switch (block) {
    case "start":
      top = targetTop - margin;
      break;
    case "center":
      top = targetTop - (root.clientHeight - targetRect.height) / 2;
      break;
    case "end":
      top = targetBottom - root.clientHeight + margin;
      break;
    case "nearest":
      top = root.scrollTop + nearestScrollOffset({
        targetStart: targetTop,
        targetEnd: targetBottom,
        viewportStart: root.scrollTop + margin,
        viewportEnd: root.scrollTop + root.clientHeight - margin
      });
      break;
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
  const visibleLeft = rootRect.left + root.clientLeft;
  const left = root.scrollLeft + nearestScrollOffset({
    targetStart: targetRect.left,
    targetEnd: targetRect.right,
    viewportStart: visibleLeft,
    viewportEnd: visibleLeft + root.clientWidth
  });
  if (top === root.scrollTop && left === root.scrollLeft)
    return;
  const clampedTop = Math.max(0, top);
  scrollEditorTo(root, {
    top: clampedTop,
    left: Math.max(0, left),
    behavior: behavior ?? navigationScrollBehavior(clampedTop - root.scrollTop, root.clientHeight)
  });
};
export {
  getEditorScrollRoot,
  scrollClipBoxToOrigin,
  scrollEditorBy,
  scrollEditorElementIntoView,
  scrollEditorTo
};
