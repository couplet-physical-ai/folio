// src/paged-layout/scrollPageInfo.ts
var updateScrollPageTotal = (previous, totalPages) => ({
  ...previous,
  currentPage: Math.min(previous.currentPage, totalPages),
  totalPages
});
var computeScrollPageInfo = ({
  pageHeights,
  scrollTop,
  clientHeight,
  zoom,
  viewportPaddingTop,
  pageGap
}) => {
  const totalPages = pageHeights.length;
  if (totalPages === 0) {
    return null;
  }
  const scaledViewportCenter = scrollTop + clientHeight / 2;
  const viewportCenter = scaledViewportCenter / Math.max(zoom, Number.EPSILON);
  let accumulatedY = viewportPaddingTop;
  let currentPage = 1;
  for (let i = 0;i < totalPages; i++) {
    const page = pageHeights[i];
    const pageHeight = typeof page === "number" ? page : page.size.h;
    const pageEnd = accumulatedY + pageHeight;
    if (viewportCenter < pageEnd) {
      currentPage = i + 1;
      break;
    }
    accumulatedY = pageEnd + pageGap;
    currentPage = i + 2;
  }
  return { currentPage: Math.min(currentPage, totalPages), totalPages };
};
export {
  computeScrollPageInfo,
  updateScrollPageTotal
};
