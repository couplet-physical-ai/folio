import { EditorState } from "prosemirror-state";
import { type OpStory } from "@stll/docx-core/ops";
import { type ApplyFolioDocumentOperationsOptions, type FolioDocumentOperationResult, type FolioDocumentOperationUndoHandle, type FolioDocumentOperationUndoResult } from "../document-operations.js";
import type { CanonicalCommit, CanonicalSession } from "./canonicalSession.js";
/** A new public kind cannot bypass a canonical compiler/refusal decision. */
export declare const CANONICAL_PUBLIC_OPERATION_DISPOSITIONS: {
    readonly replaceInBlock: "compile";
    readonly replaceRange: "compile";
    readonly replaceBlock: "compile";
    readonly splitBlock: "compile";
    readonly formatRange: "compile";
    readonly mergeBlockWithNext: "compile";
    readonly setBlockParagraphProperties: "compile";
    readonly insertAfterBlock: "compile";
    readonly insertBeforeBlock: "compile";
    readonly deleteBlock: "compile";
    readonly commentOnBlock: "compile";
    readonly commentOnRange: "compile";
    readonly insertTable: "compile";
    readonly insertSignatureTable: "compile";
    readonly deleteTable: "compile";
    readonly insertTableRow: "compile";
    readonly deleteTableRow: "compile";
    readonly insertTableColumn: "compile";
    readonly deleteTableColumn: "compile";
    readonly mergeTableCells: "compile";
    readonly splitTableCell: "compile";
    readonly deleteNote: "compile";
};
export type CanonicalPublicOperationOptions = Omit<ApplyFolioDocumentOperationsOptions, "view" | "createUndoHandle" | "createCommentId">;
type CanonicalPublicOperationsOptions = {
    /** A reviewer retains issued revision ids across decisions and undo. */
    revisionHistory?: {
        readonly next: number;
        readonly ids: ReadonlySet<number>;
    };
    session: CanonicalSession;
    getState: (story: OpStory) => EditorState | null;
    publish: (commit: CanonicalCommit) => boolean;
    /** How many batches stay undoable; older handles are `unknownHandle`. */
    undoLimit: number;
};
/** Handles address isolated journal groups; no second document or PM history is retained. */
export declare class CanonicalPublicOperations {
    private readonly options;
    private readonly handles;
    private nextHandle;
    private readonly handleNamespace;
    constructor(options: CanonicalPublicOperationsOptions);
    apply(options: CanonicalPublicOperationOptions): FolioDocumentOperationResult;
    undo(handle: FolioDocumentOperationUndoHandle): FolioDocumentOperationUndoResult;
    /**
     * A whole paragraph removed as the editor removes a selection of it with
     * its paragraph mark: from its start to the start of the paragraph after
     * it, or, for the paragraph that ends its block list, from the end of the
     * paragraph before it, whose mark then ends the list. Tracked, the text and
     * the mark are marked deleted.
     */
    private resolveBlockDeletion;
    /**
     * An operation resolved against its story. One naming the filler of a
     * block the source leaves empty is first restated beside that block.
     */
    private resolve;
    /**
     * `operation`, or, where it names the filler of a block the source leaves
     * empty (`emptyControlOfFiller`), the same insertion beside that block,
     * with the start of its list where that is where it goes; any other
     * operation on the filler is refused, as is one whose precondition the
     * filler, which holds no words, does not meet.
     */
    private restatedBesideEmptyControl;
    private resolveOperation;
}
export {};
