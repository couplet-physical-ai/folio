import type { LineBreakPolicy } from "./lineBreakProvider.js";
/**
 * Indices in `text` where a line may end. Latin text breaks after
 * whitespace or hyphen; CJK text can break after every ideograph so a
 * partial line is filled instead of pushing the whole run to the next line.
 */
export declare const findWordBreaks: (text: string, policy?: LineBreakPolicy) => number[];
export declare const findGraphemeBreaks: (text: string, policy?: LineBreakPolicy) => number[];
export declare const findHyphenationBreaks: (text: string, policy?: LineBreakPolicy) => number[];
export declare const isHangingPunctuation: (text: string, policy?: LineBreakPolicy) => boolean;
export declare function isBreakChar(char: string | undefined): boolean;
/**
 * Whether a line may break at a run boundary, between the last character of
 * one run and the first character of the text that follows it.
 */
export declare function isBreakBetween(previous: string | undefined, next: string | undefined): boolean;
