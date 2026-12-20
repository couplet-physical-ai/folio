import type { MeasuredLine } from "./types.js";
export declare function measuredLineBaseline({ lineHeight, textHeight, ascent, descent, }: Pick<MeasuredLine, "lineHeight" | "textHeight" | "ascent" | "descent">, lineTop?: number): number;
export declare function measuredLineAdvance(line: MeasuredLine): number;
export declare function measuredLineRangeHeight(lines: readonly MeasuredLine[], fromLine: number, toLine: number): number;
export declare function measuredLineContentOffset(lines: readonly MeasuredLine[], fromLine: number, lineIndex: number): number;
