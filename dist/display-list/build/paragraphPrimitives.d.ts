/**
 * Paragraph fragments → primitives.
 *
 * This is where the display list earns its keep. The DOM painter never
 * computes a line's start x: it sets `text-align` on the fragment, a
 * `text-indent` on the first line, margins for float offsets, and lets the
 * browser place the glyphs (`renderParagraph.ts:2957` onwards). A PDF has no
 * such engine, so alignment, first-line and hanging indent, list-marker
 * footprint, float offsets and `floatSkipBefore` are all resolved here into one
 * number per line, and justification is resolved into the advances themselves
 * rather than deferred to a backend.
 *
 * Two cursors run side by side. `layoutX` is the measurer's content-area
 * coordinate, which is what tab stops are measured from and what line breaking
 * was decided on; `paintX` is where the glyphs actually land after alignment
 * moved the line. They differ by a constant per line, and conflating them would
 * put a right-aligned line's tabs on the wrong stops.
 */
import { type VisibleBand } from "../../layout-engine/measure/tableVisibleBand.js";
import type { ParagraphBlock, ParagraphBorders, ParagraphFragment, ParagraphMeasure } from "../../layout-engine/types.js";
import { type ParagraphGroupNeighbor } from "../../utils/paragraphGrouping.js";
import type { HorizontalClipViewport } from "../../utils/paragraphInlineLayout.js";
import { type BuildContext } from "./buildContext.js";
import type { PageComposer } from "./regions.js";
export type ParagraphPaintOptions = {
    /** Where the primitives and the regions over them are collected. */
    readonly composer: PageComposer;
    readonly fragment: ParagraphFragment;
    readonly block: ParagraphBlock;
    readonly measure: ParagraphMeasure;
    readonly context: BuildContext;
    readonly inlinePictureViewport?: HorizontalClipViewport;
    /** Vertical slice shown by an enclosing split-row clip, in page coordinates. */
    readonly visibleBand?: VisibleBand;
    /** Borders of the adjacent paragraphs, for ECMA-376 §17.3.1.24 border grouping. */
    readonly prevBorders?: ParagraphBorders;
    readonly nextBorders?: ParagraphBorders;
    /** Adjacent paragraphs and vertical gaps for box-edge grouping, shading fill, and `w:between`. */
    readonly prevParagraph?: ParagraphGroupNeighbor;
    readonly nextParagraph?: ParagraphGroupNeighbor;
};
/** Every primitive a paragraph fragment paints, back to front. */
export declare const paintParagraphFragment: (options: ParagraphPaintOptions) => void;
