import type { ParagraphBlock, ParagraphMeasure, TableBlock, TableMeasure } from "../types.js";
export type TextBoxContentPlacement = {
    leadingSpacing: number;
    contentHeight: number;
};
export type TextBoxContentLayout = {
    placements: TextBoxContentPlacement[];
    totalHeight: number;
};
type TextBoxContentBlock = ParagraphBlock | TableBlock;
type TextBoxContentMeasure = ParagraphMeasure | TableMeasure;
/**
 * Lay out a text box's block story as one unpaginated flow. Adjacent paragraph
 * before/after spacing collapses to the larger value, matching body flow.
 */
export declare function layoutTextBoxContent(blocks: readonly TextBoxContentBlock[], measures: readonly TextBoxContentMeasure[]): TextBoxContentLayout;
export {};
