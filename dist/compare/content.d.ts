/**
 * Pure comparison of two ordered, representation-neutral content snapshots.
 *
 * Every event carries exact base and revised block tuples. Concatenating the
 * base tuples reconstructs the base snapshot; concatenating the revised tuples
 * reconstructs the revised snapshot. This remains true for moves, paragraph
 * splits/merges, and table-column changes whose cells are not contiguous.
 */
import { Result, type TaggedErrorClass } from "better-result";
import { createWordDiffSession, type WordDiffGranularity } from "../ai-edits/word-diff.js";
import { type FolioContentAlignmentStep, type FolioContentAlignmentWorkSession } from "./content-alignment.js";
import type { FolioContentBlock, FolioContentBlockIdentity, FolioContentFormatRange, FolioContentIdStability, FolioContentParagraphIndentation, FolioContentParagraphSpacing, FolioContentSnapshot, FolioContentStatedNumbering } from "./content-types.js";
export type { FolioContentFormatRange } from "./content-types.js";
/** Hard resource ceilings for one representation-neutral comparison. */
export declare const FOLIO_CONTENT_COMPARISON_LIMITS: Readonly<{
    readonly blocksPerSnapshot: 100000;
    readonly changes: 10000;
    readonly blockCodeUnits: 1048576;
    readonly textCodeUnitsPerSnapshot: 8000000;
    readonly previewRunsPerBlock: 65536;
    readonly previewRunsPerSnapshot: 1000000;
    readonly containerDepth: 64;
    readonly containerEntriesPerSnapshot: 1000000;
    readonly attributeCodeUnits: 16384;
    readonly attributeCodeUnitsPerSnapshot: 8000000;
}>;
export type FolioContentComparisonLimit = keyof typeof FOLIO_CONTENT_COMPARISON_LIMITS;
declare const InvalidFolioContentComparisonErrorBase: TaggedErrorClass<"InvalidFolioContentComparisonError">;
export declare class InvalidFolioContentComparisonError extends InvalidFolioContentComparisonErrorBase<{
    message: string;
    input: "options" | "base" | "revised";
    blockIndex?: number;
    field: string;
}> {
}
declare const FolioContentComparisonLimitErrorBase: TaggedErrorClass<"FolioContentComparisonLimitError">;
export declare class FolioContentComparisonLimitError extends FolioContentComparisonLimitErrorBase<{
    message: string;
    input: "base" | "revised" | "result";
    limit: FolioContentComparisonLimit;
    maximum: number;
    actual: number;
    blockIndex?: number;
    field?: string;
}> {
}
declare const FolioContentInlinePresentationProjectionErrorBase: TaggedErrorClass<"FolioContentInlinePresentationProjectionError">;
export declare class FolioContentInlinePresentationProjectionError extends FolioContentInlinePresentationProjectionErrorBase<{
    message: string;
    side: "base" | "revised" | "both";
    baseBlockId: string;
    revisedBlockId: string;
}> {
}
/** Errors returned by {@link compareContent}. */
export type FolioContentComparisonError = InvalidFolioContentComparisonError | FolioContentComparisonLimitError | FolioContentInlinePresentationProjectionError;
/** One Folio word-diff segment with JavaScript-slice-compatible offsets. */
export type FolioContentTextSegment = {
    type: "equal" | "del" | "ins";
    text: string;
    baseStart: number;
    baseEnd: number;
    revisedStart: number;
    revisedEnd: number;
};
/** Target-side paragraph properties that differ from the base block. */
export type FolioContentParagraphFormattingPatch = {
    styleId?: string | null;
    outlineLevel?: FolioContentBlock["directOutlineLevel"] | null;
    numbering?: FolioContentStatedNumbering;
    alignment?: FolioContentBlock["directAlignment"] | null;
    spacing?: FolioContentParagraphSpacing | null;
    indentation?: FolioContentParagraphIndentation | null;
};
/** Authored outline identity, including the distinction between heading and body text. */
export declare const sameFolioContentOutlineLevel: (left: FolioContentBlock["directOutlineLevel"], right: FolioContentBlock["directOutlineLevel"]) => boolean;
/** Presentation differences for one text-aligned block pair. */
export type FolioContentFormattingChange = {
    paragraph?: FolioContentParagraphFormattingPatch;
    ranges: readonly FolioContentFormatRange[];
};
/** Non-presentation block fields that changed on a paired block. */
export type FolioContentBlockProperty = "kind" | "headingLevel" | "displayLabel";
type PairedEvent<Block extends FolioContentBlockIdentity> = {
    baseBlocks: readonly [Block];
    revisedBlocks: readonly [Block];
};
type BaseOnlyEvent<Block extends FolioContentBlockIdentity> = {
    baseBlocks: readonly [Block];
    revisedBlocks: readonly [];
};
type RevisedOnlyEvent<Block extends FolioContentBlockIdentity> = {
    baseBlocks: readonly [];
    revisedBlocks: readonly [Block];
};
/**
 * One item in the complete comparison stream. Tuple cardinality is fixed by
 * the discriminator, making both document projections mechanically exact.
 */
export type FolioContentComparisonEvent<Block extends FolioContentBlockIdentity = FolioContentBlock> = ({
    type: "unchanged";
} & PairedEvent<Block>) | ({
    type: "modified";
    segments: readonly FolioContentTextSegment[];
    changedProperties: readonly FolioContentBlockProperty[];
    formatting?: FolioContentFormattingChange;
} & PairedEvent<Block>) | ({
    type: "formatting";
    formatting: FolioContentFormattingChange;
} & PairedEvent<Block>) | ({
    type: "inserted";
    structuralChangeId?: number;
} & RevisedOnlyEvent<Block>) | ({
    type: "deleted";
    structuralChangeId?: number;
} & BaseOnlyEvent<Block>) | ({
    type: "movedFrom";
    moveId: number;
} & BaseOnlyEvent<Block>) | ({
    type: "movedTo";
    moveId: number;
    baseBlockId: string;
    segments?: readonly FolioContentTextSegment[];
    changedProperties?: readonly FolioContentBlockProperty[];
    formatting?: FolioContentFormattingChange;
} & RevisedOnlyEvent<Block>) | {
    type: "split";
    baseBlocks: readonly [Block];
    revisedBlocks: readonly [Block, Block];
    offset: number;
    separator: string;
} | {
    type: "merge";
    baseBlocks: readonly [Block, Block];
    revisedBlocks: readonly [Block];
    separator: string;
};
type BaseStructuralChange = {
    id: number;
    baseBlockIds: readonly string[];
};
type RevisedStructuralChange = {
    id: number;
    revisedBlockIds: readonly string[];
};
/** A grouped table operation referenced by its block-granular stream events. */
export type FolioContentStructuralChange = ({
    type: "table-delete";
    tableIndex: number;
} & BaseStructuralChange) | ({
    type: "table-insert";
    tableIndex: number;
} & RevisedStructuralChange) | ({
    type: "table-row-delete";
    tableIndex: number;
    rowIndex: number;
} & BaseStructuralChange) | ({
    type: "table-row-insert";
    tableIndex: number;
    rowIndex: number;
} & RevisedStructuralChange) | ({
    type: "table-column-delete";
    tableIndex: number;
    columnIndex: number;
} & BaseStructuralChange) | ({
    type: "table-column-insert";
    tableIndex: number;
    columnIndex: number;
} & RevisedStructuralChange);
/** Result of one representation-neutral story comparison. */
export type FolioContentComparison<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    events: readonly FolioContentComparisonEvent<Block>[];
    structuralChanges: readonly FolioContentStructuralChange[];
};
/** Inputs to {@link compareContent}. */
export type CompareContentOptions<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    base: FolioContentSnapshot<Block>;
    revised: FolioContentSnapshot<Block>;
    /** Token size for modified-block segments; defaults to `"word"`. */
    granularity?: WordDiffGranularity;
};
export type FolioContentComparisonWorkSession = {
    alignment: FolioContentAlignmentWorkSession;
    remainingMoveComparisons: number;
    remainingMoveTokenLookups: number;
    diffText: ReturnType<typeof createWordDiffSession>["diff"];
};
export declare const createContentComparisonWorkSession: (granularity?: WordDiffGranularity) => FolioContentComparisonWorkSession;
export declare const changedFolioContentParagraphFormatting: (base: FolioContentBlockIdentity, revised: FolioContentBlockIdentity) => FolioContentParagraphFormattingPatch | null;
type ParagraphMarkPlan<Block extends FolioContentBlockIdentity> = {
    type: "split";
    baseBlock: Block;
    revisedBlocks: readonly [Block, Block];
    offset: number;
    separator: string;
} | {
    type: "merge";
    baseBlocks: readonly [Block, Block];
    revisedBlock: Block;
    separator: string;
};
/** Plans keyed by their first step; each consumes the step after it. */
export declare const detectFolioContentParagraphMarkPlans: <Block extends FolioContentBlockIdentity>(steps: readonly FolioContentAlignmentStep<Block>[]) => ReadonlyMap<number, ParagraphMarkPlan<Block>>;
type MovePair<Block extends FolioContentBlockIdentity> = {
    baseBlock: Block;
    revisedBlock: Block;
};
export declare const detectFolioContentMoves: <Block extends FolioContentBlockIdentity>({ steps, consumedStepIndexes, workSession, idStability, }: {
    steps: readonly FolioContentAlignmentStep<Block>[];
    consumedStepIndexes: ReadonlySet<number>;
    workSession: FolioContentComparisonWorkSession;
    idStability?: (block: Block) => FolioContentIdStability;
}) => readonly MovePair<Block>[];
type CompareAlignedContentOptions<Block extends FolioContentBlockIdentity> = {
    baseBlocks: readonly Block[];
    revisedBlocks: readonly Block[];
    steps: readonly FolioContentAlignmentStep<Block>[];
    workSession: FolioContentComparisonWorkSession;
    maxChanges: number;
    idStability?: (block: Block) => FolioContentIdStability;
};
export declare const compareAlignedFolioContent: <Block extends FolioContentBlockIdentity>({ baseBlocks, revisedBlocks, steps, workSession, maxChanges, idStability, }: CompareAlignedContentOptions<Block>) => Result<FolioContentComparison<Block>, FolioContentComparisonLimitError | FolioContentInlinePresentationProjectionError>;
/** Compare two representation-neutral ordered content snapshots. */
export declare const compareContent: <Block extends FolioContentBlockIdentity = FolioContentBlock>(options: CompareContentOptions<Block>) => Result<FolioContentComparison<Block>, FolioContentComparisonError>;
