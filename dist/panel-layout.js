// src/panel-layout.ts
var PANEL_METRICS = {
  outlineColumnWidth: 256,
  outlineRailWidth: 32,
  controlMinimumSize: 32,
  commentsWidth: 280,
  commentsGap: 12,
  pageMargin: 20,
  drawerWidth: 304
};
var COMMENTS_TRACK_WIDTH = PANEL_METRICS.commentsWidth + 2 * PANEL_METRICS.commentsGap;
var pageTrackWidth = (pageWidth) => pageWidth + 2 * PANEL_METRICS.pageMargin;
var panelLayoutThresholds = ({
  pageWidth,
  outline,
  comments
}) => {
  const page = pageTrackWidth(pageWidth);
  const commentsTrack = comments === "open" ? COMMENTS_TRACK_WIDTH : 0;
  const hasOutline = outline !== "absent";
  return {
    wide: page + commentsTrack + (hasOutline ? PANEL_METRICS.outlineColumnWidth : 0),
    medium: page + commentsTrack + (hasOutline ? PANEL_METRICS.outlineRailWidth : 0)
  };
};
var OUTLINE_TRACK_WIDTH = {
  none: 0,
  column: PANEL_METRICS.outlineColumnWidth,
  rail: PANEL_METRICS.outlineRailWidth,
  drawer: 0
};
var tierFor = (outline, comments) => {
  if (outline === "drawer" || outline === "expanded" || comments === "drawer")
    return "narrow";
  if (outline === "rail")
    return "medium";
  return "wide";
};
var pageEndInContent = ({
  contentWidth,
  pageWidth,
  commentsGutter
}) => Math.max(0, (contentWidth - (pageWidth + commentsGutter)) / 2) + pageWidth;
var COMMENTS_COLUMN_INSET = 8;
var commentsColumnStart = (pageEnd, surfaceWidth) => Math.max(COMMENTS_COLUMN_INSET, Math.min(pageEnd + PANEL_METRICS.commentsGap, surfaceWidth - PANEL_METRICS.commentsWidth - COMMENTS_COLUMN_INSET));
var computePanelLayout = (input) => {
  const { availableWidth } = input;
  const thresholds = panelLayoutThresholds(input);
  const page = pageTrackWidth(input.pageWidth);
  const comments = (() => {
    if (input.comments === "closed")
      return "hidden";
    const requiredWidth = input.outline === "expanded" ? thresholds.wide : thresholds.medium;
    return availableWidth >= requiredWidth ? "column" : "drawer";
  })();
  const commentsGutter = comments === "column" ? COMMENTS_TRACK_WIDTH : 0;
  const outline = (() => {
    if (input.outline === "absent")
      return "none";
    if (input.outline === "expanded")
      return "expanded";
    const beside = page + commentsGutter;
    if (availableWidth >= thresholds.wide)
      return "column";
    if (availableWidth >= beside + PANEL_METRICS.outlineRailWidth)
      return "rail";
    return "drawer";
  })();
  const outlineTrackWidth = outline === "expanded" ? Math.min(PANEL_METRICS.outlineColumnWidth, Math.max(PANEL_METRICS.controlMinimumSize, (availableWidth - commentsGutter) / 2)) : OUTLINE_TRACK_WIDTH[outline];
  const contentWidth = Math.max(0, availableWidth - outlineTrackWidth);
  return {
    tier: tierFor(outline, comments),
    outline,
    comments,
    outlineTrackWidth,
    commentsGutter,
    contentWidth,
    commentsColumnStart: comments === "column" && Number.isFinite(contentWidth) ? commentsColumnStart(pageEndInContent({
      contentWidth,
      pageWidth: input.pageWidth,
      commentsGutter
    }), contentWidth) : null,
    thresholds
  };
};
var requestedOutline = (overlay, outline) => overlay === "outline" && outline !== "absent" ? "expanded" : outline;
var overlayAfterLayout = (overlay, layout) => {
  if (overlay === "outline" && (layout.outline === "none" || layout.outline === "column"))
    return "none";
  if (overlay === "comments" && layout.comments !== "drawer")
    return "none";
  return overlay;
};
export {
  COMMENTS_TRACK_WIDTH,
  PANEL_METRICS,
  commentsColumnStart,
  computePanelLayout,
  overlayAfterLayout,
  panelLayoutThresholds,
  requestedOutline
};
