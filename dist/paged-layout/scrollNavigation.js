// src/paged-layout/scrollNavigation.ts
var isValidPmScrollPosition = (pmPos) => Number.isInteger(pmPos) && pmPos >= 0;
var prefersReducedMotionBehavior = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "smooth";
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
};
var getPageScrollTarget = (layout, pageNumber) => {
  if (!layout || !Number.isInteger(pageNumber) || pageNumber < 1) {
    return null;
  }
  const pageIndex = pageNumber - 1;
  const page = layout.pages[pageIndex];
  if (!page) {
    return null;
  }
  const pmStart = page.fragments.at(0)?.pmStart;
  if (typeof pmStart === "number" && Number.isInteger(pmStart) && pmStart >= 0) {
    return { type: "position", pmPos: pmStart };
  }
  return { type: "pageShell", pageIndex };
};
export {
  getPageScrollTarget,
  isValidPmScrollPosition,
  prefersReducedMotionBehavior
};
