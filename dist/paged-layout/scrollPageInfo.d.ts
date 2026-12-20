/**
 * scrollPageInfo
 *
 * Framework-agnostic page-indicator state for the scrollable editor: the
 * current/total page derivation and the total-count clamp. The React
 * `useZoomAndPageInfo` hook owns the React state and the scroll/layout DOM
 * reads; this module owns the pure geometry.
 */
export type ScrollPageInfo = {
    currentPage: number;
    totalPages: number;
    visible: boolean;
};
export declare const updateScrollPageTotal: (previous: ScrollPageInfo, totalPages: number) => ScrollPageInfo;
export type ScrollPageMetrics = {
    /** Unscaled page heights or the layout pages themselves to avoid a per-scroll array. */
    pageHeights: readonly number[] | readonly {
        size: {
            h: number;
        };
    }[];
    /** Current scroll offset of the container (scaled by zoom). */
    scrollTop: number;
    /** Visible height of the scroll container. */
    clientHeight: number;
    /** Current zoom factor. */
    zoom: number;
    /** Padding above the first page in the scroll container. */
    viewportPaddingTop: number;
    /** Gap rendered between consecutive pages. */
    pageGap: number;
};
/**
 * Derive the current page (the one under the viewport center) and total page
 * count from the laid-out pages or heights and the live scroll position. Returns
 * null when there are no pages to measure.
 */
export declare const computeScrollPageInfo: ({ pageHeights, scrollTop, clientHeight, zoom, viewportPaddingTop, pageGap, }: ScrollPageMetrics) => {
    currentPage: number;
    totalPages: number;
} | null;
