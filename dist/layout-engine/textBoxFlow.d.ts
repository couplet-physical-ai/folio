/**
 * Floating text-box band geometry. Ported from eigenpal docx-editor #474/#694.
 *
 * The floating-box predicates (`isFloatingTextBoxBlock`,
 * `floatingTextBoxWrapsText`, `floatingTextBoxReservesBand`) and the
 * `TextBoxFlowAttrs` type are pure data and live in the model layer
 * (`./types`); this module holds the page-anchor band geometry that depends on
 * pixel/EMU unit conversion.
 */
import type { ImageRunPosition } from "./types.js";
type VerticalRelativeTo = NonNullable<ImageRunPosition["vertical"]>["relativeTo"];
/**
 * `true` when a vertical anchor pins the box to a fixed position on the page
 * (page body, text margin, or a margin strip) rather than to the surrounding
 * text flow. A `topAndBottom` box with such an anchor reserves a full-width
 * band; `paragraph`/`line` anchors keep folio's in-flow handling. Exhaustive
 * over the OOXML `ST_RelFromV` set so a new relativeFrom value forces a decision
 * here instead of silently falling through. eigenpal #694.
 */
export declare function isPageFrameRelativeAnchor(relativeTo: VerticalRelativeTo): boolean;
/** Page geometry needed to resolve a band box's vertical anchor. */
export type BandVerticalGeometry = {
    pageHeight: number;
    marginTop: number;
    marginBottom: number;
    boxHeight: number;
};
/**
 * Content-area top Y (px) of a `topAndBottom` band box's reserved band, resolved
 * from its OOXML vertical anchor. Shared by the measure pass
 * (`extractFloatingZones`) and the layout pass (`layoutTextBox`) so the reserved
 * band and the painted box land at the same Y. Within the anchor's frame an
 * explicit `posOffset` wins, then `align` (top/center/bottom/inside/outside);
 * otherwise the box sits at the frame top. The result is content-relative
 * (0 = content top), so a page/margin-strip frame is converted by subtracting
 * the top margin. Ported from eigenpal #694.
 */
export declare function bandTopContentY(vertical: ImageRunPosition["vertical"], geometry: BandVerticalGeometry): number;
/** Page geometry needed to resolve a band box's horizontal anchor. */
export type BandHorizontalGeometry = {
    pageWidth: number;
    marginLeft: number;
    marginRight: number;
    activeColumnLeft: number;
    activeColumnWidth: number;
    boxWidth: number;
};
/**
 * Page-absolute left X (px) of a `topAndBottom` band box, resolved from its
 * OOXML horizontal anchor. Picks the anchor's frame (page, content box, or a
 * left/right margin strip), then within it an explicit `posOffset` wins, else
 * `align` (left/center/right/inside/outside); otherwise the box sits at the
 * frame's left edge. The band itself is always full-width, so this only shifts
 * where the box paints, not the reserved vertical space. Ported from eigenpal
 * #694.
 */
export declare function bandFragmentX(horizontal: ImageRunPosition["horizontal"], geometry: BandHorizontalGeometry): number;
export {};
