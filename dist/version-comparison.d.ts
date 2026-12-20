/**
 * Document version-diff engine: compare two `.docx` buffers block by block
 * and produce a structured, LLM-summarizable diff.
 *
 * Both buffers are parsed through {@link FolioDocxReviewer} — the same
 * headless parsing + clean-text path `read_document` / `read_changes` use —
 * so the comparison runs over each document's AS-ACCEPTED view: any pending
 * tracked changes already present in EITHER buffer count as applied before
 * the two are compared. Two documents that agree once their own pending
 * redlines are accepted report as unchanged, even if the underlying
 * tracked-change history differs.
 *
 * ## Alignment
 *
 * Compatible body and table/container segments are aligned by the neutral
 * comparison core. Quadratic structural candidate alignment shares bounded
 * cell and token budgets across the comparison. Within each compatible
 * segment, blocks are paired in four confidence-ordered passes:
 *
 * 1. **Stable-id pairing.** Blocks whose ids are equal and whose snapshot
 *    provenance marks those ids stable become the highest-confidence
 *    monotone anchor candidates. A source `w14:paraId` is stable identity
 *    independent of text, so an equal-id pair with different text is a genuine
 *    edit (`modified`). Deterministically synthesized ids and `seq-NNNN`
 *    fallbacks are positional instead: the adapter preserves that provenance
 *    so an ordinal shift falls through to exact-text alignment rather than
 *    becoming a false identity match.
 * 2. **Exact-text pairing.** Within each stable-id gap, nonblank text that is
 *    unique on both sides becomes an exact anchor. An O(n log n) increasing-
 *    subsequence selection keeps those anchors ordered; repeated or blank
 *    text is deliberately not treated as identity evidence.
 * 3. **Residual-id continuity.** Within the stable-plus-exact gaps, a unique
 *    id whose provenance changed between positional and stable may pair. This
 *    preserves identity across serialize-and-reopen boundaries without
 *    letting weaker evidence cross an established correspondence.
 * 4. **Positional fallback.** Whatever remains is split into the gaps between
 *    the confidence-ordered anchors; within each gap the shorter side is
 *    zipped positionally against the longer one (`modified`), and any excess
 *    on either side is reported as `added` / `deleted`.
 *
 * ## Move detection
 *
 * Relocated content would otherwise report as an unrelated `deleted` +
 * `added` pair (the monotone alignment passes drop crossing matches by
 * design). The neutral comparison core re-classifies eligible exact and
 * closely edited pairs as `movedFrom` / `movedTo` entries sharing a
 * `moveGroupId`. Candidate counts and similarity work share bounded budgets
 * across every story in the package comparison.
 *
 * ## Format-only changes
 *
 * A paired block whose text is byte-equal but whose run-level formatting
 * (bold, italic, underline, strike, font family, font size, color) differs
 * reports as `formatChanged` with the set of properties that differ, instead
 * of silently counting as `unchanged`. Detection walks the two blocks'
 * preview runs character-aligned; when a block carries non-text inline
 * content that makes the preview texts disagree, detection backs off to
 * `unchanged` rather than misattribute properties.
 */
import { type TaggedErrorClass } from "better-result";
import { type FolioDocumentStoryHandle } from "./ai-edits/headless.js";
import type { FolioAIBlock } from "./ai-edits/types.js";
import type { WordDiffSegment } from "./ai-edits/word-diff.js";
import { type FolioContentAlignedBlockEvent, type FolioContentAlignmentWorkSession } from "./compare/content-alignment.js";
import { FOLIO_DOCUMENT_METADATA_PROPERTIES, type FolioDocumentMetadataProperty, type FolioDocumentPrivacyOptions, type FolioDocumentPrivacyReport, type FolioDocumentPrivacyTransform } from "./docx/metadataPrivacy.js";
import type { HeadlessReviewerSession } from "./types/canonicalCapabilities.js";
/** One word-level diff segment within a `modified` block. Mirrors {@link WordDiffSegment}. */
export type FolioVersionDiffSegment = WordDiffSegment;
/** Independently selectable comparison scopes. */
export declare const FOLIO_VERSION_COMPARISON_SCOPES: readonly [
    "text",
    "formatting",
    "metadata"
];
export type FolioVersionComparisonScope = (typeof FOLIO_VERSION_COMPARISON_SCOPES)[number];
export declare const isFolioVersionComparisonScope: (value: unknown) => value is FolioVersionComparisonScope;
export type FolioCompareDocxVersionsOptions = {
    /** Selected scopes; defaults to text and formatting. */
    include?: readonly FolioVersionComparisonScope[];
    /** Optional output-only privacy transforms. Source buffers are never mutated. */
    privacy?: FolioVersionDiffPrivacyOptions;
    /** The engine both documents are read on, as a reviewer's `session` names it. */
    session?: HeadlessReviewerSession;
};
declare const InvalidFolioVersionComparisonOptionsErrorBase: TaggedErrorClass<"InvalidFolioVersionComparisonOptionsError">;
export declare class InvalidFolioVersionComparisonOptionsError extends InvalidFolioVersionComparisonOptionsErrorBase<{
    message: string;
    option: "include" | "privacy.transforms";
    receivedValue: unknown;
}> {
}
export { FOLIO_DOCUMENT_METADATA_PROPERTIES };
export type { FolioDocumentMetadataProperty };
export type FolioDocumentMetadataValue = string | number | null;
export type FolioMetadataDiff = {
    property: FolioDocumentMetadataProperty;
    baseValue: FolioDocumentMetadataValue;
    revisedValue: FolioDocumentMetadataValue;
};
export declare const FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS: readonly [
    "remove-attribution",
    "remove-timestamps",
    "remove-descriptive-metadata"
];
export type FolioVersionComparisonPrivacyTransform = FolioDocumentPrivacyTransform;
export declare const isFolioVersionComparisonPrivacyTransform: (value: unknown) => value is FolioVersionComparisonPrivacyTransform;
export type FolioVersionDiffPrivacyOptions = FolioDocumentPrivacyOptions;
export type FolioVersionDiffPrivacyReport = FolioDocumentPrivacyReport;
/** Inline formatting properties compared for `formatChanged` detection. */
declare const INLINE_FORMAT_PROPERTIES: {
    readonly bold: true;
    readonly italic: true;
    readonly underline: true;
    readonly strike: true;
    readonly fontFamily: true;
    readonly fontSizePt: true;
    readonly color: true;
};
declare const PARAGRAPH_FORMAT_PROPERTIES: {
    readonly indentation: true;
    readonly styleId: true;
    readonly outlineLevel: true;
    readonly numbering: true;
    readonly alignment: true;
    readonly spacing: true;
};
declare const BLOCK_PROPERTIES: {
    readonly kind: true;
    readonly headingLevel: true;
    readonly displayLabel: true;
};
/** A presentation property that can differ in a `formatChanged` block. */
export type FolioFormatProperty = keyof typeof INLINE_FORMAT_PROPERTIES | keyof typeof PARAGRAPH_FORMAT_PROPERTIES;
/** A non-presentation block property retained on composite content changes. */
export type FolioBlockProperty = keyof typeof BLOCK_PROPERTIES;
/** One content or presentation property attached to a modified or moved block. */
export type FolioVersionChangeProperty = FolioBlockProperty | FolioFormatProperty;
/** Stable location of one compared block within its source document. */
export type FolioVersionBlockHandle = {
    story: FolioDocumentStoryHandle;
    blockId: string;
};
/** One block-level change between two document versions, in revised-side document order. */
export type FolioBlockDiff = {
    type: "added";
    blockId: string;
    kind: string;
    text: string;
    revisedHandle: FolioVersionBlockHandle;
} | {
    type: "deleted";
    blockId: string;
    kind: string;
    text: string;
    baseHandle: FolioVersionBlockHandle;
} | {
    type: "modified";
    blockId: string;
    kind: string;
    segments: FolioVersionDiffSegment[];
    changedProperties?: FolioVersionChangeProperty[];
    baseHandle: FolioVersionBlockHandle;
    revisedHandle: FolioVersionBlockHandle;
} | {
    type: "formatChanged";
    blockId: string;
    kind: string;
    text: string;
    changedProperties: FolioFormatProperty[];
    baseHandle: FolioVersionBlockHandle;
    revisedHandle: FolioVersionBlockHandle;
} | {
    type: "movedFrom";
    blockId: string;
    kind: string;
    text: string;
    moveGroupId: number;
    baseHandle: FolioVersionBlockHandle;
} | {
    type: "movedTo";
    blockId: string;
    kind: string;
    text: string;
    moveGroupId: number;
    segments?: FolioVersionDiffSegment[];
    changedProperties?: FolioVersionChangeProperty[];
    revisedHandle: FolioVersionBlockHandle;
};
export type FolioVersionDiffSummaryCounts = {
    added: number;
    deleted: number;
    modified: number;
    formatChanged: number;
    moved: number;
    metadataChanged: number;
    unchanged: number;
};
/** Changes within one matched, added, or deleted document story. */
export type FolioStoryDiff = {
    baseStory: FolioDocumentStoryHandle | null;
    revisedStory: FolioDocumentStoryHandle | null;
    changes: FolioBlockDiff[];
    summaryCounts: FolioVersionDiffSummaryCounts;
};
/** Result of {@link compareDocxVersions}. */
export type FolioVersionDiff = {
    /** Every changed block, in revised-side document order (deletions and move sources slotted where they sat). */
    changes: FolioBlockDiff[];
    /** Per-story results in base order followed by stories added in the revised document. */
    stories: FolioStoryDiff[];
    /** Changed package metadata fields in stable property order. */
    metadataChanges: FolioMetadataDiff[];
    /** Applied privacy policy and the fields it removed from this result. */
    privacyReport: FolioVersionDiffPrivacyReport;
    /** Counts across every paired/unpaired block, including the unchanged blocks `changes` omits. `moved` counts pairs, not entries. */
    summaryCounts: FolioVersionDiffSummaryCounts;
};
export declare const exceedsLcsBudget: (baseCount: number, revisedCount: number) => boolean;
export type FolioVersionComparisonLcsBudget = {
    remainingCells: number;
};
export type FolioAlignedBlockEvent = FolioContentAlignedBlockEvent<FolioAIBlock>;
/**
 * Compatibility adapter for the DOCX snapshot comparison surface.
 *
 * Older snapshots encode id stability in the id shape, so the adapter resolves
 * that policy while the representation-neutral core can treat caller ids as
 * stable by default.
 */
export declare const alignFolioBlocks: (baseBlocks: readonly FolioAIBlock[], revisedBlocks: readonly FolioAIBlock[], lcsBudget?: FolioVersionComparisonLcsBudget) => FolioAlignedBlockEvent[];
export type AlignFolioBlocksInSessionOptions = {
    baseBlocks: readonly FolioAIBlock[];
    revisedBlocks: readonly FolioAIBlock[];
    /** Shared by every story of one comparison, so stories draw on one allowance. */
    workSession: FolioContentAlignmentWorkSession;
};
/** {@link alignFolioBlocks} drawing on a caller-owned work session. */
export declare const alignFolioBlocksInSession: ({ baseBlocks, revisedBlocks, workSession, }: AlignFolioBlocksInSessionOptions) => FolioAlignedBlockEvent[];
/** Apply auditable, output-only privacy transforms to a structured version diff. */
export declare const applyFolioVersionDiffPrivacy: (diff: FolioVersionDiff, options: FolioVersionDiffPrivacyOptions) => FolioVersionDiff;
/**
 * Compare two `.docx` buffers and return a structured, block-level diff.
 * See the module doc comment for the as-accepted comparison semantics, the
 * three-pass alignment algorithm, move detection, and format-only change
 * detection.
 */
export declare const compareDocxVersions: (base: ArrayBuffer, revised: ArrayBuffer, options?: FolioCompareDocxVersionsOptions) => Promise<FolioVersionDiff>;
