/**
 * Find ProseMirror position from a click using DOM-based detection.
 *
 * @param container - The pages container element
 * @param clientX - Client X coordinate from mouse event
 * @param clientY - Client Y coordinate from mouse event
 * @param zoom - Current zoom level (default 1)
 * @returns ProseMirror position, or null if not found
 */
export declare function clickToPositionDom(container: HTMLElement, clientX: number, clientY: number, zoom?: number): number | null;
/**
 * Find exact position within a text span. Defers to the
 * browser's own hit-tester (`caretPositionFromPoint` /
 * `caretRangeFromPoint`) — that's what every native text
 * editor uses, and it correctly handles bidi runs, kerning,
 * variable fonts, sub-pixel rendering, and line wrap. Falls
 * back to a per-glyph rect scan when the browser API is
 * unavailable or returns a point outside this span (e.g. the
 * caret API resolved to a sibling text node at the same y).
 */
export declare function findPositionInSpan(spanEl: HTMLElement, clientX: number, clientY: number): number | null;
/**
 * Get selection rectangles for a PM range using DOM-based detection.
 *
 * @param container - The pages container element
 * @param from - Start PM position
 * @param to - End PM position
 * @param overlayRect - Bounding rect of the selection overlay
 * @returns Array of selection rectangles in overlay coordinates
 */
export type DomSelectionRect = {
    x: number;
    y: number;
    width: number;
    height: number;
    pageIndex: number;
};
/** Page shells survive virtualization. Search their vertical order before
 * touching any text, including when a large selection starts off screen. */
export declare function visibleSelectionPages(container: HTMLElement): Map<number, HTMLElement> | undefined;
export declare function getSelectionRectsFromDom(container: HTMLElement, from: number, to: number, overlayRect: DOMRect, pages?: Map<number, HTMLElement> | undefined): DomSelectionRect[];
/**
 * Get caret position from DOM for a PM position.
 *
 * @param container - The pages container element
 * @param pmPos - ProseMirror position
 * @param overlayRect - Bounding rect of the selection overlay
 * @returns Caret position in overlay coordinates, or null
 */
export type DomCaretPosition = {
    x: number;
    y: number;
    height: number;
    pageIndex: number;
};
export type CollapsedLineEdgeCaretGeometry = {
    left: number;
    top: number;
    /** Viewport height of the visual anchor. Full-line caret painters retain
     * their own line-height policy instead of using this glyph-box height. */
    height: number;
};
/**
 * Resolve viewport geometry for a line-edge space span that the painter keeps
 * addressable but collapses to zero font size. Browser ranges inside those
 * spans report their zero-height baseline as `top`, which makes a caret appear
 * below the line until visible text is typed. Anchor the caret to the nearest
 * painted sibling instead; an all-whitespace line falls back to its line box.
 */
export declare function getCollapsedLineEdgeCaretGeometry(spanEl: HTMLElement, pmPos?: number): CollapsedLineEdgeCaretGeometry | null;
export type CollapsedLineEdgeCaretTarget = {
    span: HTMLElement;
    geometry: CollapsedLineEdgeCaretGeometry;
};
/**
 * Prefer a collapsed line-edge span when multiple painted spans share the PM
 * position. Generic text runs use inclusive endpoints, so DOM order alone
 * cannot decide which span owns a boundary.
 */
export declare function findCollapsedLineEdgeCaretTarget(spans: readonly HTMLElement[], pmPos: number): CollapsedLineEdgeCaretTarget | null;
/**
 * Map an unpainted inline position inside a paragraph to the nearest painted
 * span boundary. Inline metadata and folded fields occupy ProseMirror
 * positions without emitting glyphs; their carets belong at the adjacent text
 * slot, not at the paragraph box's physical edge.
 */
export declare function findParagraphGapCaretTarget(container: ParentNode, pmPos: number): CollapsedLineEdgeCaretTarget | null;
export declare function getCaretPositionFromDom(container: HTMLElement, pmPos: number, overlayRect: DOMRect): DomCaretPosition | null;
