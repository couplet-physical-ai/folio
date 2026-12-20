import type { BorderStyle, FlowBlock, Fragment, ParagraphBlock, ParagraphBorders, ParagraphFragment } from "../layout-engine/types.js";
export type ParagraphGroupNeighbor = {
    readonly block: ParagraphBlock;
    /** Vertical gap between this neighbor's fragment edge and the current fragment edge, in pixels. */
    readonly gapPx?: number;
};
export type ParagraphBoxEdges = {
    /** Physical inset from the left content-area edge, in pixels. */
    readonly leftPx: number;
    /** Physical inset from the right content-area edge, in pixels. */
    readonly rightPx: number;
};
/**
 * Resolve the physical horizontal box edges of a paragraph, accounting for
 * hanging indents (ECMA-376 §17.3.1.12, §17.3.1.24).
 */
export declare const resolveParagraphBoxEdges: (block: ParagraphBlock) => ParagraphBoxEdges;
/**
 * Check whether two paragraphs share the same horizontal box edges in whole
 * twips (ECMA-376 §17.3.1.24).
 */
export declare const paragraphBoxEdgesMatch: (a: ParagraphBlock, b: ParagraphBlock) => boolean;
/** Check if two individual border definitions are equal. */
export declare const bordersEqual: (a?: BorderStyle, b?: BorderStyle) => boolean;
/**
 * Check if two ParagraphBorders form a group (ECMA-376 §17.3.1.24).
 */
export declare const bordersFormGroup: (a?: ParagraphBorders, b?: ParagraphBorders) => boolean;
/**
 * Check if two adjacent paragraphs form a single border group: matching border
 * definitions and matching horizontal box edges in whole twips.
 */
export declare const paragraphsFormBorderGroup: (a?: ParagraphBlock, b?: ParagraphBlock) => boolean;
type BorderAdvances = {
    readonly top: number;
    readonly bottom: number;
    readonly group: ParagraphFragment["borderGroup"];
};
export declare function paragraphBorderAdvances(blocks: readonly FlowBlock[], index: number): BorderAdvances;
export declare function lineBorderAdvance(borders: BorderAdvances, index: number, count: number): number;
export declare function fragmentBorderEdges(fragment: Pick<ParagraphFragment, "borderGroup" | "continuesFromPrev" | "continuesOnNext">, borders: ParagraphBorders): ParagraphBorders;
/**
 * Check if two adjacent paragraphs belong to a matching shaded group.
 */
export declare const paragraphsShareShadingGroup: (a?: ParagraphBlock, b?: ParagraphBlock) => boolean;
/**
 * Resolve the top offset (relative to the lower paragraph's top edge) of a
 * `w:between` border (ECMA-376 §17.3.1.7), placed below the upper paragraph's
 * `spaceAfter` with `w:space` separation.
 */
export declare const resolveBetweenBorderTopOffsetPx: ({ between, gapPx, prevSpaceAfterPx, }: {
    readonly between: BorderStyle;
    readonly gapPx?: number;
    readonly prevSpaceAfterPx?: number;
}) => number;
export type ParagraphBorderVerticalOffsets = {
    /** Offset from `fragment.y` to the top of the border box (typically <= 0). */
    readonly topOffsetPx: number;
    /** Extension below `fragment.y + fragment.height` to the bottom of the border box (>= 0). */
    readonly bottomExtendPx: number;
};
/**
 * Resolve vertical border-box offsets for a paragraph within a border group,
 * keeping side borders continuous across inter-paragraph spacing and placing
 * `w:between` below the upper paragraph's `spaceAfter`.
 */
export declare const resolveParagraphBorderVerticalOffsets: ({ block, borders, groupedWithPrev, groupedWithNext, prevParagraph, nextParagraph, }: {
    readonly block: ParagraphBlock;
    readonly borders: ParagraphBorders;
    readonly groupedWithPrev: boolean;
    readonly groupedWithNext: boolean;
    readonly prevParagraph?: ParagraphGroupNeighbor;
    readonly nextParagraph?: ParagraphGroupNeighbor;
}) => ParagraphBorderVerticalOffsets;
/**
 * Resolve how far upward paragraph shading should extend to fill spacing
 * between consecutive paragraphs in a matching shaded group.
 */
export declare const resolveParagraphShadingGapTopPx: ({ block, prevParagraph, }: {
    readonly block: ParagraphBlock;
    readonly prevParagraph?: ParagraphGroupNeighbor;
}) => number;
/**
 * Build a `ParagraphGroupNeighbor` from an adjacent page fragment when both
 * fragments are paragraphs in the same column.
 */
export declare const adjacentParagraphNeighbor: (current: ParagraphFragment, neighborFragment: Fragment | undefined, neighborBlock: FlowBlock | undefined, side: "prev" | "next") => ParagraphGroupNeighbor | undefined;
export {};
