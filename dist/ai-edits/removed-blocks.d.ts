import type { FolioDocumentOperation } from "../document-operations.js";
import type { FolioAIBlock } from "./types.js";
type BlockIdentity = Pick<FolioAIBlock, "id"> & {
    table?: FolioAIBlock["table"];
};
/**
 * The pre-batch block identities an operation removes from the accepted result.
 *
 * Batch operations all address this same block list. Keeping removal in block-id
 * coordinates prevents a structural operation from moving a later operation's
 * numeric position onto a different block.
 */
export declare const getFolioDocumentOperationRemovedBlockIds: (blocks: readonly BlockIdentity[], operation: FolioDocumentOperation) => ReadonlySet<string>;
export declare const getTrackedFolioDocumentOperationRemovedBlockIds: (blocks: readonly BlockIdentity[], operation: FolioDocumentOperation) => ReadonlySet<string>;
export declare const getTrackedFolioDocumentOperationCarrierBlockId: (blocks: readonly BlockIdentity[], operation: FolioDocumentOperation, previouslyRemovedBlockIds: {
    has(blockId: string): boolean;
}) => string | undefined;
export {};
