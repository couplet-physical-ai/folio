/**
 * Line-fitting helpers: character-level fit search, the hyphenation zone,
 * final-candidate admission, and the trailing whitespace, letter-spacing and
 * hanging-punctuation widths a line break may exclude.
 */
import type { MeasuredLine, ParagraphBlock, Run } from "../types.js";
import type { LineBreakPolicy } from "./lineBreakProvider.js";
import type { FontStyle } from "./measureTypes.js";
import type { LineState } from "./paragraphMeasureShared.js";
/** Find the longest fitting prefix in UTF-16 units for a single line. */
export declare function findMaxFittingLength(text: string, style: FontStyle, maxWidth: number, forceMin?: boolean, policy?: LineBreakPolicy): number;
/** Return successive absolute UTF-16 ends, keeping whole graphemes together. */
export declare function createWordChunker(text: string, style: FontStyle, policy?: LineBreakPolicy): (maxWidth: number, forceMin: boolean) => number;
export declare function exceedsHyphenationZone(line: LineState, zoneTwips: number): boolean;
export declare const isIgnorableFinalTailRun: (run: Run) => boolean;
export declare function isFinalTextCandidate(block: ParagraphBlock, runIndex: number, nextBreak: number): boolean;
type TextCandidateFit = {
    type: "ordinary";
    tolerancePx: number;
} | {
    type: "final-contraction-admitted";
    tolerancePx: number;
    paint: NonNullable<MeasuredLine["justificationPaint"]>;
};
/**
 * Fit of a text candidate on a justified line: the paragraph's final word may
 * be admitted by shrinking spaces, which then needs a paint plan.
 */
export declare function resolveTextCandidateFit(isFinalCandidate: boolean, candidateWidth: number, availableWidth: number, tolerancePx: number): TextCandidateFit;
export declare function trimLineEndWhitespace(text: string): string;
export declare function measureWordWithTrailingWhitespace(word: string, style: FontStyle): {
    measuredWord: string;
    wordWidth: number;
    fullWordWidth: number;
};
/**
 * Character spacing still owed after the last character placed on the line,
 * or 0 when the line has no preceding character at `charIndex` of `runIndex`.
 * Within a run it is the run's own spacing; at a boundary between two text
 * runs it is the preceding run's spacing on its final character.
 */
export declare function precedingLetterSpacing({ block, line, runIndex, charIndex, runStyle, }: {
    block: ParagraphBlock;
    line: LineState;
    runIndex: number;
    charIndex: number;
    runStyle: FontStyle;
}): number;
export declare function trailingHangingPunctuationWidth(text: string, style: FontStyle, policy: LineBreakPolicy, enabled: boolean): number;
export {};
