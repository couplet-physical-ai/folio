/**
 * Justified-line fitting: the per-paragraph fit strategy, how far a justified
 * line may compress its spaces, and when shrinking beats wrapping.
 */
import type { ParagraphBlock } from "../types.js";
import type { FontStyle } from "./measureTypes.js";
import type { LineState } from "./paragraphMeasureShared.js";
export declare function uppercaseLetterRatio(text: string): number;
type JustifyFitStrategy = {
    type: "rounding";
} | {
    type: "space";
    ratio: number;
} | {
    type: "width";
    ratio: number;
};
export type JustificationProfile = {
    hasTabRuns: boolean;
    uppercaseRatio: number;
};
export declare function resolveJustifyFitStrategy(block: ParagraphBlock, isFirstLine: boolean, profile: JustificationProfile): JustifyFitStrategy;
export declare function compressibleSpaceWidth(text: string, style: FontStyle): number;
/**
 * Content being fitted onto a justified line: the line width with it added,
 * and the width of spaces inside it that stay on the line (an atomic field
 * result). A word's own trailing space hangs instead, so it is not counted.
 */
type JustifyCandidate = {
    width: number;
    innerSpaceWidth: number;
};
export declare function justifyFitTolerance(line: LineState, strategy: JustifyFitStrategy, candidateSpaceWidth: number, candidate?: JustifyCandidate): number;
export {};
