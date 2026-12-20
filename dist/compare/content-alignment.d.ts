/**
 * Pure alignment for representation-neutral content snapshots.
 *
 * The block walk is split by structural container before any textual
 * alignment runs. Body blocks are compared with body blocks; tables are
 * aligned table by table, then row by row and cell by cell. All quadratic
 * structural candidate alignment in one caller-owned work session shares
 * one hard budget; block exact-text anchors are gap-local and non-quadratic.
 */
import { type TableColumnAlignmentStep } from "./column-alignment.js";
import type { FolioContentBlock, FolioContentBlockIdentity, FolioContentIdStability, FolioContentTableLocation } from "./content-types.js";
export type FolioContentAlignmentWorkSession = {
    remainingLcsCells: number;
    remainingStructuralTokenLookups: number;
};
export type CreateFolioContentAlignmentWorkSessionOptions = {
    /** @internal A lower allowance used by focused boundary tests. */
    lcsCells?: number;
    /** @internal A lower allowance used by focused boundary tests. */
    structuralTokenLookups?: number;
};
export declare const createFolioContentAlignmentWorkSession: (options?: CreateFolioContentAlignmentWorkSessionOptions) => FolioContentAlignmentWorkSession;
export declare const exceedsFolioContentLcsBudget: (baseCount: number, revisedCount: number) => boolean;
export type FolioContentBlockPair = {
    baseIndex: number;
    revisedIndex: number;
};
type IncreasingPairOptions = {
    priority?: (pair: FolioContentBlockPair) => number;
    tieBreak?: "earliest" | "minimum-tail";
};
/**
 * Longest strictly increasing subsequence by revised index.
 *
 * The Fenwick tree stores the earliest end index for equal-length candidates,
 * preserving the historical deterministic tie break while reducing the
 * stable-anchor pass from quadratic to O(n log n).
 */
export declare const longestIncreasingFolioContentPairs: (pairs: readonly FolioContentBlockPair[], options?: IncreasingPairOptions) => FolioContentBlockPair[];
export type FolioContentAlignedBlockEvent<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    type: "pair";
    baseBlock: Block;
    revisedBlock: Block;
} | {
    type: "baseOnly";
    block: Block;
} | {
    type: "revisedOnly";
    block: Block;
};
export type AlignFolioContentBlocksOptions<Block extends FolioContentBlockIdentity> = {
    workSession?: FolioContentAlignmentWorkSession;
    /** Let an already-aligned structural slot outrank differing authored IDs. */
    stableIdMismatch?: "pair" | "separate";
    /** @internal Compatibility hook for adapters whose source model predates `idStability`. */
    idStability?: ((block: Block) => FolioContentIdStability) | undefined;
};
export declare const alignFolioContentBlocks: <Block extends FolioContentBlockIdentity>(baseBlocks: readonly Block[], revisedBlocks: readonly Block[], options?: AlignFolioContentBlocksOptions<Block>) => FolioContentAlignedBlockEvent<Block>[];
export type FolioContentAlignmentStep<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    type: "pair";
    baseBlock: Block;
    revisedBlock: Block;
} | {
    type: "baseOnly";
    block: Block;
    moveScope: FolioContentMoveScope;
} | {
    type: "revisedOnly";
    block: Block;
    moveScope: FolioContentMoveScope;
} | {
    type: "baseRow";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
} | {
    type: "revisedRow";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
} | {
    type: "baseTable";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
} | {
    type: "revisedTable";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
} | TableColumnAlignmentStep<Block>;
/** @internal Legal move bucket and alignment gap for one unpaired block. */
export type FolioContentMoveScope = {
    readonly bucket: number;
    readonly gap: number;
};
export declare const groupFolioContentTableRows: <Block extends FolioContentBlockIdentity>(blocks: readonly Block[]) => Block[][];
export type AlignFolioContentStructureOptions<Block extends FolioContentBlockIdentity> = {
    baseBlocks: readonly Block[];
    revisedBlocks: readonly Block[];
    workSession?: FolioContentAlignmentWorkSession;
    wholeTableReplacement?: "allow" | "avoid";
    /** Let a structurally aligned slot outrank different stable identifiers. */
    stableIdMismatch?: "pair" | "separate";
    /** @internal Compatibility hook for adapters whose source model predates `idStability`. */
    idStability?: ((block: Block) => FolioContentIdStability) | undefined;
};
export declare const alignFolioContentStructure: <Block extends FolioContentBlockIdentity>({ baseBlocks, revisedBlocks, workSession, wholeTableReplacement, stableIdMismatch, idStability, }: AlignFolioContentStructureOptions<Block>) => FolioContentAlignmentStep<Block>[];
export declare const contentBlocksShareContainer: (left: FolioContentBlockIdentity, right: FolioContentBlockIdentity) => boolean;
/** Whether two blocks of one document sit in the same table row. */
export declare const contentBlocksShareRow: (left: FolioContentBlockIdentity, right: FolioContentBlockIdentity) => boolean;
export {};
