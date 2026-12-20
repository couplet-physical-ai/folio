// src/paged-layout/zoomScrollAnchor.ts
var captureViewportCenterZoomAnchor = ({
  clientHeight,
  scrollTop,
  zoom
}) => {
  const offsetY = clientHeight / 2;
  return {
    offsetY,
    scaledY: scrollTop + offsetY,
    zoom
  };
};
var getViewportCenterZoomAnchorForZoomChange = ({
  clientHeight,
  currentZoom,
  nextZoom,
  pendingAnchor,
  scrollTop
}) => {
  if (pendingAnchor?.zoom === nextZoom) {
    return null;
  }
  if (currentZoom === nextZoom) {
    return pendingAnchor;
  }
  if (pendingAnchor) {
    return pendingAnchor;
  }
  return captureViewportCenterZoomAnchor({
    clientHeight,
    scrollTop,
    zoom: currentZoom
  });
};
var getScrollTopForZoomAnchor = (anchor, nextZoom) => {
  if (anchor.zoom <= 0 || nextZoom <= 0) {
    return anchor.scaledY - anchor.offsetY;
  }
  return anchor.scaledY * (nextZoom / anchor.zoom) - anchor.offsetY;
};
export {
  captureViewportCenterZoomAnchor,
  getScrollTopForZoomAnchor,
  getViewportCenterZoomAnchorForZoomChange
};
