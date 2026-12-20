/**
 * Floating exclusion zones — shared between floating images and anchored
 * text boxes. Ported from eigenpal docx-editor #474 to extract per-object
 * zone construction out of the page renderer so text-box anchors can
 * contribute exclusion rects through the same pipeline.
 *
 * Folio adds `clampFloatingWrapMargins` (near-full-width float guard) on top
 * of the upstream conversion; without it, body text after a wide float
 * collapses to ~1 glyph per line.
 */
export type WrapTextDirection = "bothSides" | "left" | "right" | "largest";
/**
 * A single floating object's exclusion rectangle in content-area coordinates.
 * Produced from images and anchored text boxes; consumed by
 * `rectsToFloatingZones` to derive per-line wrap margins.
 */
export type FloatingExclusionRect = {
    /** Which side the object is on for simple one-sided wrapping. */
    side: "left" | "right";
    /** X position relative to the content area. */
    x: number;
    /** Y position relative to the content area. */
    y: number;
    width: number;
    height: number;
    distTop: number;
    distBottom: number;
    distLeft: number;
    distRight: number;
    wrapText?: WrapTextDirection;
    wrapType?: string;
};
/**
 * Per-object exclusion zone in the measurement coordinate space. Each rect
 * becomes its own zone so lines at different Y positions get independently
 * correct widths.
 */
export type FloatingImageZone = {
    /** The exclusion is produced by an anchored table rather than a drawing. */
    source?: "floatingTable";
    /** Left margin reduction (pixels from left edge). */
    leftMargin: number;
    /** Right margin reduction (pixels from right edge). */
    rightMargin: number;
    /** Top Y coordinate of the exclusion zone. */
    topY: number;
    /** Bottom Y coordinate of the exclusion zone. */
    bottomY: number;
    /** Optional split segments for centered both-sides wrapping. */
    segments?: FloatingLineSegmentZone[];
    /**
     * Full-width vertical band (OOXML `topAndBottom` wrap): no text fits beside
     * it, so any line overlapping `[topY, bottomY]` is pushed below the band
     * (via `findClearLineY`). Ported from eigenpal docx-editor #694.
     */
    fullWidthBlock?: boolean;
};
export type FloatingLineSegmentZone = {
    leftOffset: number;
    availableWidth: number;
};
export type FloatingLineMargins = {
    leftMargin: number;
    rightMargin: number;
    segments?: FloatingLineSegmentZone[];
};
/**
 * Convert floating exclusion rectangles to per-object zones for the
 * measurement system. Mirrors eigenpal #474.
 *
 * `wrapText` controls which side(s) text flows on:
 *   - `right`     → text only on right → object blocks left side (leftMargin)
 *   - `left`      → text only on left  → object blocks right side (rightMargin)
 *   - `bothSides` → ideally splits the line into two segments when the
 *                   object is centered in the column; folio currently falls
 *                   back to the wider side because split-segment rendering
 *                   is not yet plumbed through the painter (see comment in
 *                   the function body).
 *   - `largest`   → pick whichever side has more remaining room and reduce
 *                   the line to that single side (no split).
 */
export declare function rectsToFloatingZones(rects: FloatingExclusionRect[], contentWidth: number): FloatingImageZone[];
/**
 * Effective horizontal text width for a line under the given margins.
 * When the zone provides split segments (centered both-sides wrap), each
 * segment is clipped against `leftMargin`/`rightMargin` so a side float
 * overlapping vertically with the centered float still reduces the budget.
 * Otherwise falls back to `baseWidth - leftMargin - rightMargin`.
 */
export declare function getFloatingAvailableWidth(margins: FloatingLineMargins, baseWidth: number): number;
/**
 * Calculate width reduction for a line based on floating object zones.
 * Returns the left and right margins (plus optional segments) that apply
 * at this vertical position.
 */
export declare function getFloatingMargins(lineY: number, lineHeight: number, zones: FloatingImageZone[] | undefined, paragraphYOffset: number): FloatingLineMargins;
export declare function largestSideMargins(rectLeft: number, rectRight: number, contentWidth: number): Pick<FloatingLineMargins, "leftMargin" | "rightMargin">;
