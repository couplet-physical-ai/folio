/**
 * The CSS one `w:textDirection` flow renders as.
 *
 * `ST_TextDirection` spells each of its six flows twice — a Strict spelling
 * and a Transitional one — so rendering is decided per flow and read through
 * `TEXT_DIRECTION_FLOW_BY_TOKEN`. Both CSS projections, the editor's inline
 * style and `tableCellToStyle`, read this one map: a cell written `tbRl` and
 * its Strict twin written `rl` cannot render differently in one and the same
 * in the other.
 */
import { type TextDirection } from "@stll/docx-core/model";
export type TextFlowCss = {
    /** `horizontal-tb` needs no declaration; the others are written out. */
    writingMode: "horizontal-tb" | "vertical-lr" | "vertical-rl";
    /**
     * CSS has no writing mode for a bottom-to-top flow, so the nearest one is
     * turned upside down.
     */
    rotateDegrees?: 180;
};
/** The CSS a `w:textDirection` token renders as, through the flow it names. */
export declare const textFlowCss: (direction: TextDirection) => TextFlowCss;
