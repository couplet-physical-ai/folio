/**
 * zoomScrollAnchor
 *
 * Framework-agnostic viewport-center anchoring math for zoom changes. The React
 * `useZoomAndPageInfo` hook captures an anchor before a zoom change and restores
 * the scroll position after the layout reflows so the document does not jump.
 */
export type ViewportCenterZoomAnchor = {
    offsetY: number;
    scaledY: number;
    zoom: number;
};
type CaptureViewportCenterZoomAnchorParams = {
    clientHeight: number;
    scrollTop: number;
    zoom: number;
};
type GetViewportCenterZoomAnchorForZoomChangeParams = {
    clientHeight: number;
    currentZoom: number;
    nextZoom: number;
    pendingAnchor: ViewportCenterZoomAnchor | null;
    scrollTop: number;
};
export declare const captureViewportCenterZoomAnchor: ({ clientHeight, scrollTop, zoom, }: CaptureViewportCenterZoomAnchorParams) => ViewportCenterZoomAnchor;
export declare const getViewportCenterZoomAnchorForZoomChange: ({ clientHeight, currentZoom, nextZoom, pendingAnchor, scrollTop, }: GetViewportCenterZoomAnchorForZoomChangeParams) => ViewportCenterZoomAnchor | null;
export declare const getScrollTopForZoomAnchor: (anchor: ViewportCenterZoomAnchor, nextZoom: number) => number;
export {};
