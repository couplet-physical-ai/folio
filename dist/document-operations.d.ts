import { type TaggedErrorClass } from "better-result";
import type { FolioAIEditView, FolioReplacementBackground, FolioRevisionStamp, FolioWordDiffOptions } from "./ai-edits/applyTypes.js";
import type { FolioTableTemplates } from "./ai-edits/table-template.js";
import type { FolioAIEditAppliedOperation, FolioAIEditApplyMode, FolioAIEditNormalization, FolioAIEditOperation, FolioAIEditPrecondition, FolioAIEditSkippedOperation, FolioAIEditSnapshot, FolioAINewListReference, FolioAITextRangeHandle } from "./ai-edits/types.js";
import type { FolioUndefinedReferencePolicy } from "./ai-edits/undefinedReferences.js";
import type { LineSpacingRule, ParagraphAlignment, TextFormatting } from "./types/document.js";
export declare const FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION: 1;
/** Direct paragraph-alignment values accepted by the operation contract. */
export declare const FOLIO_PARAGRAPH_ALIGNMENT_VALUES: readonly ParagraphAlignment[];
type HighlightColor = NonNullable<TextFormatting["highlight"]>;
/** Named `w:highlight` values accepted by the operation contract. */
export declare const FOLIO_HIGHLIGHT_COLOR_VALUES: readonly HighlightColor[];
/** `w:spacing/@w:lineRule` values accepted by the operation contract. */
export declare const FOLIO_LINE_SPACING_RULE_VALUES: readonly LineSpacingRule[];
/** `w:br/@w:clear` values accepted on an authored hard page break. */
export declare const FOLIO_PAGE_BREAK_CLEAR_VALUES: readonly [
    "none",
    "left",
    "right",
    "all"
];
export declare const FOLIO_DOCUMENT_OPERATION_TYPES: readonly [
    "replaceInBlock",
    "replaceRange",
    "commentOnRange",
    "formatRange",
    "insertAfterBlock",
    "insertBeforeBlock",
    "replaceBlock",
    "deleteBlock",
    "splitBlock",
    "mergeBlockWithNext",
    "setBlockParagraphProperties",
    "insertTable",
    "deleteTable",
    "commentOnBlock",
    "insertSignatureTable",
    "insertTableRow",
    "deleteTableRow",
    "insertTableColumn",
    "deleteTableColumn",
    "mergeTableCells",
    "splitTableCell",
    "deleteNote"
];
export declare const FOLIO_DOCUMENT_OPERATION_MODES: readonly [
    "direct",
    "tracked-changes",
    "suggested"
];
export declare const FOLIO_DOCUMENT_OPERATION_STORIES: readonly [
    "main",
    "header",
    "footer",
    "footnote",
    "endnote"
];
export declare const FOLIO_DOCUMENT_OPERATION_PRECONDITIONS: readonly [
    "blockTextHash"
];
/**
 * Batch-level preconditions. `documentVersion` is an opaque host token (an
 * entity version id, a collaboration checkpoint) pinning the document the
 * batch was authored against; whoever knows the live version (an agent
 * bridge, a host applying the batch itself) compares it and skips the whole
 * batch with `documentVersionMismatch` when it differs. The core apply path
 * preserves the token but has no version to compare it to.
 */
export declare const FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS: readonly [
    "documentVersion"
];
export declare const FOLIO_DOCUMENT_OPERATION_BATCH_MODES: readonly [
    "best-effort",
    "atomic"
];
export type FolioDocumentOperation = FolioAIEditOperation;
export type FolioDocumentOperationMode = FolioAIEditApplyMode;
export type FolioDocumentOperationPrecondition = FolioAIEditPrecondition;
export type FolioDocumentOperationType = FolioDocumentOperation["type"];
export declare const FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE: Readonly<{
    readonly replaceInBlock: readonly ["direct", "tracked-changes", "suggested"];
    readonly replaceRange: readonly ["direct", "tracked-changes", "suggested"];
    readonly commentOnRange: readonly ["direct", "tracked-changes"];
    readonly formatRange: readonly ["direct", "tracked-changes", "suggested"];
    readonly insertAfterBlock: readonly [
        "direct",
        "tracked-changes",
        "suggested"
    ];
    readonly insertBeforeBlock: readonly [
        "direct",
        "tracked-changes",
        "suggested"
    ];
    readonly replaceBlock: readonly ["direct", "tracked-changes", "suggested"];
    readonly deleteBlock: readonly ["direct", "tracked-changes", "suggested"];
    readonly splitBlock: readonly ["direct", "tracked-changes"];
    readonly mergeBlockWithNext: readonly ["direct", "tracked-changes"];
    readonly setBlockParagraphProperties: readonly ["direct", "tracked-changes"];
    readonly insertTable: readonly ["direct", "tracked-changes"];
    readonly deleteTable: readonly ["direct", "tracked-changes"];
    readonly commentOnBlock: readonly ["direct", "tracked-changes"];
    readonly insertSignatureTable: readonly ["direct", "suggested"];
    readonly insertTableRow: readonly ["direct", "tracked-changes", "suggested"];
    readonly deleteTableRow: readonly ["direct", "tracked-changes", "suggested"];
    readonly insertTableColumn: readonly [
        "direct",
        "tracked-changes",
        "suggested"
    ];
    readonly deleteTableColumn: readonly [
        "direct",
        "tracked-changes",
        "suggested"
    ];
    readonly mergeTableCells: readonly ["direct", "tracked-changes"];
    readonly splitTableCell: readonly ["direct", "tracked-changes"];
    readonly deleteNote: readonly ["direct", "tracked-changes"];
}>;
export type FolioDocumentOperationCapabilities = {
    readonly version: typeof FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
    readonly operationTypes: typeof FOLIO_DOCUMENT_OPERATION_TYPES;
    readonly modes: typeof FOLIO_DOCUMENT_OPERATION_MODES;
    readonly modesByOperationType: typeof FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE;
    readonly batchModes: typeof FOLIO_DOCUMENT_OPERATION_BATCH_MODES;
    readonly dryRun: true;
    readonly preconditions: typeof FOLIO_DOCUMENT_OPERATION_PRECONDITIONS;
    readonly batchPreconditions: typeof FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS;
    readonly stories: typeof FOLIO_DOCUMENT_OPERATION_STORIES;
};
export declare const getFolioDocumentOperationCapabilities: () => FolioDocumentOperationCapabilities;
export declare const isFolioDocumentOperationModeSupported: (operationType: FolioDocumentOperationType, mode: FolioDocumentOperationMode) => boolean;
export declare const isSupportedFolioDocumentOperationVersion: (value: unknown) => value is typeof FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
declare const UnsupportedFolioDocumentOperationVersionErrorBase: TaggedErrorClass<"UnsupportedFolioDocumentOperationVersionError">;
export declare class UnsupportedFolioDocumentOperationVersionError extends UnsupportedFolioDocumentOperationVersionErrorBase<{
    message: string;
    receivedVersion: unknown;
}> {
}
declare const InvalidFolioDocumentOperationBatchErrorBase: TaggedErrorClass<"InvalidFolioDocumentOperationBatchError">;
export declare class InvalidFolioDocumentOperationBatchError extends InvalidFolioDocumentOperationBatchErrorBase<{
    message: string;
    path: string;
    reason: string;
}> {
}
export declare const assertSupportedFolioDocumentOperationVersion: (value: unknown) => typeof FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
/** Batch-level guard; see {@link FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS}. */
export type FolioDocumentOperationBatchPrecondition = {
    readonly documentVersion: string;
};
export type FolioDocumentOperationBatch = {
    readonly version: typeof FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
    readonly operations: readonly FolioDocumentOperation[];
    readonly mode?: FolioDocumentOperationMode;
    readonly atomic?: boolean;
    readonly dryRun?: boolean;
    readonly precondition?: FolioDocumentOperationBatchPrecondition;
    /** Opt in to refusing edits that touch another author's pending revision. */
    readonly existingRevisions?: (typeof FOLIO_EXISTING_REVISION_POLICIES)[number];
};
export declare const FOLIO_EXISTING_REVISION_POLICIES: readonly [
    "allow",
    "refuse-cross-author"
];
type FolioMarkdownTableInput = Omit<Extract<FolioDocumentOperation, {
    type: "insertTable";
}>, "rows"> & {
    textFormat: "markdown";
    text: string;
    rows?: never;
};
/** Versioned input before parsing normalizes Markdown tables to cell rows. */
export type FolioDocumentOperationBatchInput = Omit<FolioDocumentOperationBatch, "operations"> & {
    readonly operations: readonly (FolioDocumentOperation | FolioMarkdownTableInput)[];
};
/** OOXML numbering formats accepted when defining a list. */
export declare const FOLIO_LIST_NUMBER_FORMAT_VALUES: readonly NonNullable<FolioAINewListReference["numFmt"]>[];
/**
 * Every property each operation type accepts on the wire; the parser
 * rejects any other key. Exported so a lenient front door (an LLM tool
 * decoder) can strip stray keys with the same knowledge instead of
 * guessing, and so tool schemas can be derived from the contract.
 */
export declare const FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE: Readonly<{
    readonly replaceInBlock: readonly string[];
    readonly replaceRange: readonly string[];
    readonly commentOnRange: readonly string[];
    readonly formatRange: readonly string[];
    readonly insertAfterBlock: readonly string[];
    readonly insertBeforeBlock: readonly string[];
    readonly replaceBlock: readonly string[];
    readonly deleteBlock: readonly string[];
    readonly splitBlock: readonly string[];
    readonly mergeBlockWithNext: readonly string[];
    readonly setBlockParagraphProperties: readonly string[];
    readonly insertTable: readonly string[];
    readonly deleteTable: readonly string[];
    readonly commentOnBlock: readonly string[];
    readonly insertSignatureTable: readonly string[];
    readonly insertTableRow: readonly string[];
    readonly deleteTableRow: readonly string[];
    readonly insertTableColumn: readonly string[];
    readonly deleteTableColumn: readonly string[];
    readonly mergeTableCells: readonly string[];
    readonly splitTableCell: readonly string[];
    readonly deleteNote: readonly string[];
}>;
export declare const parseFolioDocumentOperationBatch: (value: unknown) => FolioDocumentOperationBatch;
/**
 * `queued` is reported by a surface that routes the batch into a host-owned
 * review queue instead of applying it; the core apply path never produces it.
 */
export type FolioDocumentOperationStatus = "committed" | "previewed" | "rejected" | "queued";
export type FolioDocumentOperationRecovery = "refreshDocument" | "narrowMatch" | "changeMode" | "changeTarget" | "removeOperation" | "inspectBatch" | "resolveTrackedChange" | "retryLater";
export type FolioDocumentOperationIssue = {
    operationId: string;
    operationIndex: number;
    path: `$.operations[${number}]`;
    code: FolioAIEditSkippedOperation["reason"];
    retryable: boolean;
    recovery: FolioDocumentOperationRecovery;
    canonicalRefusal?: FolioAIEditSkippedOperation["canonicalRefusal"];
    /** The skip's detail, when it has one; see {@link FolioAIEditSkippedOperation.message}. */
    message?: string;
};
export type FolioDocumentOperationStory = "main" | {
    type: "header";
    relationshipId: string;
} | {
    type: "footer";
    relationshipId: string;
} | {
    type: "footnote";
    noteId: number;
} | {
    type: "endnote";
    noteId: number;
};
/** One typed target affected by a successfully applied document operation. */
export type FolioDocumentOperationAffectedTarget = {
    type: "block";
    story: FolioDocumentOperationStory;
    blockId: string;
    effect: "updated" | "deleted" | "commented";
} | {
    type: "textRange";
    range: FolioAITextRangeHandle;
    effect: "formatted" | "commented";
    story?: Exclude<FolioDocumentOperationStory, "main">;
} | {
    type: "insertion";
    story: FolioDocumentOperationStory;
    anchorBlockId: string;
    position: "before" | "after";
    content: "block" | "signatureTable" | "table" | "tableRow" | "tableColumn";
} | {
    type: "comment";
    commentId: number;
} | {
    type: "tableRow";
    story: FolioDocumentOperationStory;
    anchorBlockId: string;
    effect: "deleted";
} | {
    type: "tableColumn";
    story: FolioDocumentOperationStory;
    anchorBlockId: string;
    effect: "deleted";
} | ({
    type: "tableCells";
    story: FolioDocumentOperationStory;
    anchorBlockId: string;
    effect: "merged";
} & ({
    endAnchorBlockId: string;
    rowCount?: never;
} | {
    rowCount: number;
    endAnchorBlockId?: never;
})) | {
    type: "tableCell";
    story: FolioDocumentOperationStory;
    anchorBlockId: string;
    effect: "split";
};
/** Input-ordered effect receipt for one successfully applied operation. */
export type FolioDocumentOperationReceipt = {
    operationId: string;
    operationIndex: number;
    affected: FolioDocumentOperationAffectedTarget[];
    /** Existing comments whose whole anchor this operation removes on acceptance. */
    retiredCommentIds?: readonly number[];
};
/** Opaque handle for undoing one committed document-operation batch. */
export type FolioDocumentOperationUndoHandle = {
    type: "documentOperationUndo";
    id: string;
};
/**
 * Why an undo was rejected: the handle is unknown or not the latest batch's,
 * the document changed after the batch, the story the batch edited is not
 * open, the session could not stage the batch's inverse, or the host did not
 * take the undone document.
 */
export type FolioDocumentOperationUndoFailureReason = "unknownHandle" | "notLatest" | "documentChanged" | "storyUnavailable" | "inverseRefused" | "documentNotEditable";
export type FolioDocumentOperationUndoResult = {
    status: "undone";
    undoHandle: FolioDocumentOperationUndoHandle;
} | {
    status: "rejected";
    undoHandle: FolioDocumentOperationUndoHandle;
    reason: FolioDocumentOperationUndoFailureReason;
    /** What refused, when the session says (`inverseRefused`). */
    message?: string;
};
/** One operation a host surface accepted into its own review queue rather than applying. */
export type FolioDocumentOperationQueuedOperation = {
    id: string;
};
/**
 * What every operation result carries, whichever status it reports. Exported
 * so the public API report shows these fields rather than a name it cannot
 * resolve.
 */
export type FolioDocumentOperationResultBase = {
    version: typeof FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
    applied: FolioAIEditAppliedOperation[];
    skipped: FolioAIEditSkippedOperation[];
    issues: FolioDocumentOperationIssue[];
    /** Successful effects in input-operation order; skipped operations are omitted. */
    receipts: FolioDocumentOperationReceipt[];
    /** Present when at least one operation triggered an automatic input normalization. */
    normalizations?: FolioAIEditNormalization[];
    /** Present when the execution surface can undo this committed batch. */
    undoHandle: FolioDocumentOperationUndoHandle | null;
    /**
     * First revision id a following batch may allocate against this document:
     * one past the last id this batch used, or the seed it started from when it
     * allocated none. A caller writing several batches into one package — one
     * per document story — must seed each from the previous batch's value, or
     * two stories claim the same `w:id`.
     *
     * The in-process applier always reports it. A host bridge that delegates to
     * an editor it does not control omits it rather than guessing a number a
     * caller would seed the next batch from.
     */
    nextRevisionId?: number;
};
/**
 * Discriminated on `status`: only a host review-queue surface reports
 * `"queued"`, and only that branch carries the `queued` list, so a consumer
 * narrowing on the status can never meet a contradictory payload.
 */
export type FolioDocumentOperationResult = (FolioDocumentOperationResultBase & {
    status: "queued";
    /** Operations parked in the host review queue instead of applied. */
    queued: FolioDocumentOperationQueuedOperation[];
}) | (FolioDocumentOperationResultBase & {
    status: Exclude<FolioDocumentOperationStatus, "queued">;
    queued?: never;
});
export declare const getFolioDocumentOperationIssues: (operations: readonly FolioDocumentOperation[], skipped: readonly FolioAIEditSkippedOperation[]) => FolioDocumentOperationIssue[];
/** Build deterministic affected-target receipts from operations and their applied entries. */
export declare const getFolioDocumentOperationReceipts: (operations: readonly FolioDocumentOperation[], applied: readonly FolioAIEditAppliedOperation[]) => FolioDocumentOperationReceipt[];
type GetFolioDocumentOperationReceiptsForStoryOptions = {
    operations: readonly FolioDocumentOperation[];
    applied: readonly FolioAIEditAppliedOperation[];
    story: FolioDocumentOperationStory;
};
export declare const getFolioDocumentOperationReceiptsForStory: ({ operations, applied, story, }: GetFolioDocumentOperationReceiptsForStoryOptions) => FolioDocumentOperationReceipt[];
export type ApplyFolioDocumentOperationsOptions = {
    view: FolioAIEditView;
    snapshot: FolioAIEditSnapshot;
    batch: FolioDocumentOperationBatch;
    story?: FolioDocumentOperationStory;
    author?: string;
    createCommentId?: (text: string) => number;
    createUndoHandle?: () => FolioDocumentOperationUndoHandle;
    /** Omit to stamp revisions from the wall clock and the shared id cursor. */
    revisionStamp?: FolioRevisionStamp;
    /** Token size a replacement's redline is cut at. Word-level by default. */
    wordDiff?: FolioWordDiffOptions;
    /**
     * Tables and rows an `insertTable` / `insertTableRow` in the batch places
     * verbatim, by operation id. Outside the serialized batch because a table
     * node is not JSON: the contract still describes a table by its cell texts,
     * and an in-process caller that already holds the table — a comparison
     * copying the target document's — hands the whole thing over instead.
     */
    tableTemplates?: FolioTableTemplates;
    /**
     * What a replacement in the batch does with a highlight or `w:shd` the text
     * it replaces carries. Clearing it is the authoring default; a caller that
     * states the replacement's own run properties — a comparison reproducing the
     * revised document — keeps them instead.
     */
    replacementBackground?: FolioReplacementBackground;
    /** Required policy for undefined style and numbering references. */
    undefinedReferences: FolioUndefinedReferencePolicy;
    /**
     * Suggestion ids pending in the document's other stories. A suggested
     * operation without a `suggestionId` whose id names a pending suggestion
     * (in this story or one of these) gets a distinct suggestion id, reported
     * in its receipt, so it never folds into that earlier suggestion.
     */
    pendingSuggestionIds?: ReadonlySet<string>;
    /**
     * Keep every operation's suggestion id as given: the batch restages
     * suggestions that already carry their ids.
     */
    restagesSuggestions?: boolean;
};
/**
 * A suggested operation without a `suggestionId` is its own suggestion, named
 * by its id. An id a still pending suggestion already carries would fold the
 * two into one (accepted, rejected and exported together), so such an
 * operation gets a distinct id, and an operation of the batch grouping with it
 * by that id follows it.
 */
export declare const withDistinctSuggestionIds: (batch: FolioDocumentOperationBatch, pending: ReadonlySet<string>) => FolioDocumentOperationBatch;
export {};
