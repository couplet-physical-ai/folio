import type { ParagraphBlock, ParagraphMeasure } from "./types.js";
export declare function getParagraphFragmentPmRange(block: ParagraphBlock, measure: ParagraphMeasure, fromLine: number, toLine: number): {
    pmStart?: number;
    pmEnd?: number;
};
