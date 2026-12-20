// src/paged-layout/sectionGeometry.ts
var DEFAULT_PAGE_WIDTH_PX = 816;
var DEFAULT_PAGE_HEIGHT_PX = 1056;
var DEFAULT_BODY_MARGIN_PX = 96;
var DEFAULT_HEADER_FOOTER_DISTANCE_PX = 48;
var DEFAULT_MARGINS = {
  top: DEFAULT_BODY_MARGIN_PX,
  right: DEFAULT_BODY_MARGIN_PX,
  bottom: DEFAULT_BODY_MARGIN_PX,
  left: DEFAULT_BODY_MARGIN_PX
};
var twipsToPixels = (twips) => twips / 1440 * 96;
var twipsToPxOr = (twips, fallbackPx) => twips !== null && twips !== undefined ? twipsToPixels(twips) : fallbackPx;
var pageDimToPx = (twips, fallbackPx) => twips !== null && twips !== undefined && twips > 0 ? twipsToPixels(twips) : fallbackPx;
var getPageSize = (sectionProps) => ({
  w: pageDimToPx(sectionProps?.pageWidth, DEFAULT_PAGE_WIDTH_PX),
  h: pageDimToPx(sectionProps?.pageHeight, DEFAULT_PAGE_HEIGHT_PX)
});
var withGutter = (margins, sectionProps, settings) => {
  const gutter = Math.max(0, twipsToPixels(sectionProps?.gutter ?? 0));
  if (gutter === 0) {
    return margins;
  }
  if (settings?.gutterAtTop === true) {
    return {
      ...margins,
      top: margins.top < 0 ? margins.top - gutter : margins.top + gutter
    };
  }
  return sectionProps?.rtlGutter === true ? { ...margins, right: margins.right + gutter } : { ...margins, left: margins.left + gutter };
};
var getMargins = (sectionProps, settings) => withGutter({
  top: twipsToPxOr(sectionProps?.marginTop, DEFAULT_MARGINS.top),
  right: twipsToPxOr(sectionProps?.marginRight, DEFAULT_MARGINS.right),
  bottom: twipsToPxOr(sectionProps?.marginBottom, DEFAULT_MARGINS.bottom),
  left: twipsToPxOr(sectionProps?.marginLeft, DEFAULT_MARGINS.left),
  header: twipsToPxOr(sectionProps?.headerDistance, DEFAULT_HEADER_FOOTER_DISTANCE_PX),
  footer: twipsToPxOr(sectionProps?.footerDistance, DEFAULT_HEADER_FOOTER_DISTANCE_PX)
}, sectionProps, settings);
var getPageNumbering = (sectionProps) => {
  const pageNumbering = sectionProps?.pageNumbering;
  const format = pageNumbering?.format;
  if (pageNumbering?.start === undefined) {
    return format === undefined ? { type: "continue" } : { type: "continue", format };
  }
  return format === undefined ? { type: "restart", start: pageNumbering.start } : { type: "restart", start: pageNumbering.start, format };
};
export {
  DEFAULT_BODY_MARGIN_PX,
  DEFAULT_HEADER_FOOTER_DISTANCE_PX,
  DEFAULT_PAGE_HEIGHT_PX,
  DEFAULT_PAGE_WIDTH_PX,
  getMargins,
  getPageNumbering,
  getPageSize,
  twipsToPixels,
  twipsToPxOr,
  withGutter
};
