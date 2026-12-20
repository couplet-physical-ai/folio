/** Character-aligned inline-formatting comparison of two text-equal blocks. */
import type { FolioContentBlockIdentity, FolioContentInlineComparisonResult } from "./content-types.js";
type InlineFormattingSegmentsOptions = {
    baseBlock: FolioContentBlockIdentity;
    targetBlock: FolioContentBlockIdentity;
    maxSegments: number;
};
/** Malformed run streams take precedence over the output budget. */
export declare const inlineFormattingSegments: ({ baseBlock, targetBlock, maxSegments, }: InlineFormattingSegmentsOptions) => FolioContentInlineComparisonResult;
export {};
