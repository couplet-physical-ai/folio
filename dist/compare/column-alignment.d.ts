import type { FolioContentBlock, FolioContentBlockIdentity, FolioContentTableLocation } from "./content-types.js";
export type TableColumnAlignmentStep<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    type: "baseColumn";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
    columnIndex: number;
} | {
    type: "revisedColumn";
    blocks: readonly Block[];
    location: FolioContentTableLocation;
    columnIndex: number;
    anchor: {
        blockId: string;
        position: "after" | "before";
    };
};
export type TableColumnAlignment<Block extends FolioContentBlockIdentity = FolioContentBlock> = {
    steps: TableColumnAlignmentStep<Block>[];
    baseBlocks: Block[];
    revisedBlocks: Block[];
    baseColumnKeys: ReadonlyMap<number, number>;
    revisedColumnKeys: ReadonlyMap<number, number>;
};
export declare const alignTableColumns: <Block extends FolioContentBlockIdentity>(baseBlocks: readonly Block[], revisedBlocks: readonly Block[]) => TableColumnAlignment<Block> | null;
