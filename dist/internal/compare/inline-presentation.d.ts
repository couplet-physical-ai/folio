/**
 * Canonical interpretation of the inline presentation carried by comparison
 * snapshots.
 *
 * Effective and explicitly authored values are separate facts. Every caller
 * compares them through the descriptor grammar below, so adding a supported
 * property cannot update redline planning while leaving verification behind.
 */
import type { FolioContentBlock, FolioContentInlineComparisonResult, FolioContentInlineFormatting } from "../../compare/content-types.js";
type InlineFormattingProperty = keyof FolioContentInlineFormatting;
/**
 * Derived from the descriptor grammar; tests use it to prove full coverage.
 *
 * Annotated, against the usual rule, for the reason given on
 * `DISPLAY_PRIMITIVE_KINDS`: the inferred union's member order is not stable
 * across declaration builds, and naming the alias keeps the emitted `.d.ts`
 * reproducible.
 */
export declare const CANONICAL_INLINE_PRESENTATION_PROPERTIES: readonly InlineFormattingProperty[];
type InlinePresentationBlock = Pick<FolioContentBlock, "previewRuns" | "text">;
type CanonicalInlinePresentationSegmentsOptions = {
    baseBlock: InlinePresentationBlock;
    revisedBlock: InlinePresentationBlock;
    maxSegments: number;
    presentationBasis?: "full" | "authored";
};
/**
 * Collect coalesced canonical presentation differences in character order.
 * Invalid run streams take precedence over the segment budget, so malformed
 * content cannot change meaning as the caller's remaining budget changes.
 */
export declare const canonicalInlinePresentationSegments: ({ baseBlock, revisedBlock, maxSegments, presentationBasis, }: CanonicalInlinePresentationSegmentsOptions) => FolioContentInlineComparisonResult;
/** Effective and authored presentation equality, independent of run splits. */
export declare const sameCanonicalInlinePresentation: (baseBlock: InlinePresentationBlock, revisedBlock: InlinePresentationBlock) => boolean;
export {};
