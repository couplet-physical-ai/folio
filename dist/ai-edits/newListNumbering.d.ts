/**
 * Operations that start a new list (`numbering: { kind: "newList", format }`)
 * resolved to the numbering instance each one defines.
 *
 * The instance is minted against the document's numbering (the package's
 * definitions plus every instance its paragraphs already define), so its id
 * collides with nothing, and against the instances earlier operations in the
 * batch minted, so two operations start two lists. The paragraphs the
 * operation numbers then carry the instance's rendering, which is what
 * defines it in the saved package (see `docx/listNumberingInstances.ts`).
 */
import type { NewListInstance } from "@stll/docx-core/ops";
import type { FolioContentStatedNumbering } from "../compare/content-types.js";
import { type NewListDefinition } from "../docx/listNumberingInstances.js";
import { type NumberingIdsInUse } from "../docx/numberingIds.js";
import { type NumberingMap } from "../docx/numberingParser.js";
import type { Document } from "../types/document.js";
import type { FolioAIEditOperation, FolioAIListNumbering, FolioAINewListReference, FolioAIResolvedEditOperation } from "./types.js";
/** Whether `numbering` asks for a new list rather than naming an instance. */
export declare const isFolioAINewListReference: (numbering: FolioAIListNumbering) => numbering is FolioAINewListReference;
type ResolvedNewLists = {
    operations: FolioAIResolvedEditOperation[];
    numbering: NumberingMap | null;
};
type DeferredNewListReference = {
    kind: "deferredNewList";
    allocation: NewListDefinition;
    level: number;
};
/** Start a list discovered while compiling one insertion. */
export declare const deferInsertedList: (kind: NewListDefinition["kind"]) => DeferredNewListReference;
export type FolioAIStagedEditOperation = FolioAIEditOperation<FolioContentStatedNumbering | DeferredNewListReference>;
export declare function assertNewListsAllocated(operation: FolioAIStagedEditOperation): asserts operation is FolioAIResolvedEditOperation;
/** Make requests structurally plannable without allocating document resources. */
export declare const stageNewListOperations: (operations: readonly FolioAIEditOperation[]) => FolioAIStagedEditOperation[];
/**
 * Replace every new-list request with a reference to an instance minted for
 * its operation, shared by paragraphs requesting the same definition. `numbering` is the map
 * the batch applies against; the result's map adds the minted instances.
 * `elsewhere` holds the ids the package's other stories define, which no
 * minted instance takes.
 */
export declare const resolveNewListOperations: (operations: readonly FolioAIStagedEditOperation[], numbering: NumberingMap | null, elsewhere: NumberingIdsInUse) => ResolvedNewLists;
/** A list one operation starts: its instance id and the definitions it adds. */
export type MintedList = {
    numId: number;
    newList: NewListInstance;
};
/**
 * Mints new lists for one batch of a canonical session, each after the ones
 * before it. The document is read at the first mint, so a batch that starts
 * no list never reads it.
 */
export declare const createBatchListMinter: (document: () => Document) => (request: FolioAINewListReference) => MintedList;
export {};
