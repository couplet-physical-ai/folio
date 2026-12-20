/**
 * Splits a paragraph at its page- and column-break runs into paragraph
 * fragments and break blocks.
 */
import type { ColumnBreakBlock, PageBreakBlock, ParagraphBlock } from "../../layout-engine/types.js";
import type { FlowBreakRunProjection } from "./paragraphRuns.js";
type SplitParagraphAtBreaksOptions = {
    breaks: readonly FlowBreakRunProjection[];
    paragraph: ParagraphBlock;
    splitPageBreakAndParagraphMark: boolean;
};
/** A paragraph split at its breaks, in flow order. */
export type ParagraphBreakProjection = (ParagraphBlock | PageBreakBlock | ColumnBreakBlock)[];
export declare function splitParagraphAtBreaks({ breaks, paragraph, splitPageBreakAndParagraphMark, }: SplitParagraphAtBreaksOptions): ParagraphBreakProjection;
export {};
