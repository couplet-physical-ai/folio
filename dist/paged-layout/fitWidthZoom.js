// src/paged-layout/fitWidthZoom.ts
var FIT_TO_WIDTH_PADDING_PX = 16;
var FIT_TO_WIDTH_MIN_ZOOM = 0.1;
var FIT_TO_WIDTH_MAX_ZOOM = 1;
var fitWidthZoom = ({
  offsetWidth,
  clientWidth,
  pageWidth,
  reservedEdge
}) => {
  const edge = Math.max(reservedEdge, offsetWidth - clientWidth);
  const available = offsetWidth - edge - FIT_TO_WIDTH_PADDING_PX;
  if (available <= 0 || pageWidth <= 0) {
    return { zoom: null, reservedEdge: edge };
  }
  const zoom = Math.min(FIT_TO_WIDTH_MAX_ZOOM, Math.max(FIT_TO_WIDTH_MIN_ZOOM, Math.round(available / pageWidth * 100) / 100));
  return { zoom, reservedEdge: edge };
};
export {
  FIT_TO_WIDTH_MAX_ZOOM,
  FIT_TO_WIDTH_MIN_ZOOM,
  FIT_TO_WIDTH_PADDING_PX,
  fitWidthZoom
};
