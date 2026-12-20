import type { Run } from "../types.js";
import type { AutomaticTextSpacingPolicy, FontStyle } from "./measureTypes.js";
export declare const hasAutomaticTextSpacingCandidates: (text: string) => boolean;
type AutomaticTextGapOptions = {
    before: {
        character: string;
        style: FontStyle;
    };
    after: {
        character: string;
        style: FontStyle;
    };
    policy: AutomaticTextSpacingPolicy;
};
export declare const automaticTextGap: ({ before, after, policy, }: AutomaticTextGapOptions) => number;
export declare const automaticTextSpacingGaps: (text: string, style: FontStyle) => {
    offset: number;
    advancePx: number;
}[];
export declare const automaticGapCodeUnitAdvances: (text: string, gaps: readonly {
    offset: number;
    advancePx: number;
}[]) => Map<number, number>;
type AutomaticTextBoundaryOptions = {
    beforeText: string;
    beforeStyle: FontStyle;
    afterText: string;
    afterStyle: FontStyle;
    beforeEnd?: number;
    afterStart?: number;
};
export declare const automaticTextBoundaryGap: ({ beforeText, beforeStyle, afterText, afterStyle, beforeEnd, afterStart, }: AutomaticTextBoundaryOptions) => number;
export declare const automaticRunGap: (before: Run | undefined, after: Run | undefined) => number;
export {};
