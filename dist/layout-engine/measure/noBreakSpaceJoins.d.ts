import type { FieldTextValues, ParagraphBlock } from "../types.js";
/**
 * The seams of `text` a no-break space closes; seam `p` lies between
 * `text[p - 1]` and `text[p]`. The two text edges never close.
 */
export declare function noBreakSpaceJoinSeams(text: string): Set<number>;
/** Closed seams of one paragraph, addressed by run and offset in its text. */
export type NoBreakSpaceJoins = {
    /**
     * Whether the seam at `offset` of run `runIndex` is closed. Offset 0 is the
     * seam with what precedes the run, its text length the seam with what
     * follows it.
     */
    closed: (runIndex: number, offset: number) => boolean;
};
/**
 * The paragraph's closed seams, or `undefined` when its document does not
 * join spaces to a no-break space or nothing in it joins.
 */
export declare function paragraphNoBreakSpaceJoins(block: ParagraphBlock, fieldValues: FieldTextValues): NoBreakSpaceJoins | undefined;
/** `breaks` of run `runIndex` without the seams a no-break space closes. */
export declare const openWordBreaks: (breaks: number[], joins: NoBreakSpaceJoins | undefined, runIndex: number) => number[];
