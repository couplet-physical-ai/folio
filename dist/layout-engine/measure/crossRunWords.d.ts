import type { FieldTextValues, ParagraphBlock, TextRun } from "../types.js";
import type { FontStyle } from "./measureTypes.js";
import type { NoBreakSpaceJoins } from "./noBreakSpaceJoins.js";
/**
 * Width of the unbreakable text glued to the end of each run.
 * A run boundary is not itself a wrap opportunity: adjacent note markers,
 * format-only word splits and a field result after a no-break space must
 * wrap as one cluster. A field result is one unbreakable box, as the
 * measurer places it.
 */
export declare function computeTrailingGlueWidths(block: ParagraphBlock, fieldValues: FieldTextValues, joins?: NoBreakSpaceJoins): readonly number[];
/**
 * First character of the text that follows each run, looking through empty
 * text runs and into a field's result; undefined before another non-text run
 * or at the paragraph end.
 */
export declare function computeFollowingTextLeads(block: ParagraphBlock, fieldValues: FieldTextValues): readonly (string | undefined)[];
export declare function computeProtectedCrossRunGlueWidths(block: ParagraphBlock): readonly number[];
type CrossRunWordSegment = {
    runIndex: number;
    startChar: number;
    text: string;
    run: TextRun;
    style: FontStyle;
};
type CrossRunWord = {
    text: string;
    width: number;
    breaks: number[];
    segments: CrossRunWordSegment[];
};
type CollectCrossRunWordOptions = {
    block: ParagraphBlock;
    startRunIndex: number;
    startChar: number;
};
/** Collect one lexical word continued through adjacent formatting runs. */
export declare function collectCrossRunWord({ block, startRunIndex, startChar, }: CollectCrossRunWordOptions): CrossRunWord | undefined;
export type CrossRunPrefix = {
    width: number;
    endRunIndex: number;
    endChar: number;
    hyphenStyle: FontStyle;
    segments: CrossRunWordSegment[];
};
export declare function measureCrossRunPrefix(word: CrossRunWord, breakOffset: number): CrossRunPrefix | undefined;
export {};
