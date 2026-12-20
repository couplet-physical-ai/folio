import { type TaggedErrorClass } from "better-result";
import type { Node as PMNode } from "prosemirror-model";
import { type SequencedBatch } from "@stll/docx-core/ops";
import { type CanonicalRoomBase } from "../canonical/canonicalRoomBase.js";
import type { ResolvedFinalSection, SectionReferences } from "../compare/headerFooterPresence.js";
import { type InlineAtomRefusal, matchInlineAtomsOnModel } from "../compare/inline-atoms-model.js";
import { type InlineProvenanceTargetOptions } from "../compare/inline-provenance.js";
import { type TargetStyleReferences } from "../compare/inserted-paragraph-content.js";
import { type ImportReferencedStyleDefinitionsResult } from "../compare/style-resources.js";
import { type FolioDocumentOperationBatchInput, type FolioDocumentOperationResult, type FolioDocumentOperationUndoHandle, type FolioDocumentOperationUndoResult } from "../document-operations.js";
import { type HeadlessReviewerSession } from "../types/canonicalCapabilities.js";
import type { Document, NumberingDefinitions, SectionProperties } from "../types/document.js";
import type { FolioReplacementBackground, FolioRevisionStamp, FolioWordDiffOptions } from "./applyTypes.js";
import { type NumberingStyleLink } from "./numberingStyleLinks.js";
import { type FolioPendingSuggestionLoadResult, type FolioPendingSuggestionRecord } from "./pending-suggestions.js";
import { type FolioReviewChange, type FolioReviewChangeKind, type FolioReviewResolution } from "./read.js";
import { type FolioStoryTable } from "./snapshot.js";
import { type TableGeometryPairing } from "./table-geometry.js";
import { type FolioTableTemplates } from "./table-template.js";
import type { FolioAIBlock, FolioAIEditApplyMode, FolioAIEditApplyResult, FolioAIEditOperation, FolioAIEditSnapshot } from "./types.js";
import type { FolioUndefinedReferencePolicy } from "./undefinedReferences.js";
/**
 * How many document-operation batches a reviewer can step back through.
 * Each entry holds the story's state before and after its batch; older
 * entries are dropped, as an editor's undo history drops its oldest steps.
 */
export declare const FOLIO_DOCUMENT_OPERATION_UNDO_LIMIT = 100;
/** Options for {@link FolioDocxReviewer.fromBuffer}. */
export type FolioDocxReviewerOptions = {
    /** Default author for tracked changes and comments. (default: `"AI"`) */
    author?: string;
    /** Password for Agile-encrypted .docx files (Office 2010+). */
    password?: string | undefined;
    /**
     * The engine the document is held in: the canonical session the editors
     * run. Every read, operation, undo, resolution, resolved view and save runs
     * on it; what the session cannot express throws a `CanonicalSessionError`.
     */
    session?: HeadlessReviewerSession;
    /**
     * Revision ids a host still references from earlier review sessions.
     * Automatic batch allocation skips these and ids already issued in this
     * session. An explicit revisionStamp remains caller-controlled.
     */
    reservedRevisionIds?: readonly number[];
};
/** Options for {@link FolioDocxReviewer.applyOperations}. */
export type FolioApplyOperationsOptions = {
    /** Required policy for undefined style and numbering references. */
    undefinedReferences: FolioUndefinedReferencePolicy;
    /** `"tracked-changes"` (default) produces ins/del redlines; `"direct"` edits in place. */
    mode?: FolioAIEditApplyMode;
    /**
     * The snapshot the `operations`' block ids were built against. Omit to
     * snapshot the reviewer's current state — correct for the common flow of
     * `snapshot()` -> build ops -> `applyOperations()` on the same reviewer.
     */
    snapshot?: FolioAIEditSnapshot;
    /** Omit to stamp revisions from the wall clock and the shared id cursor. */
    revisionStamp?: FolioRevisionStamp;
    /** Token size a replacement's redline is cut at. Word-level by default. */
    wordDiff?: FolioWordDiffOptions;
};
/** Options for {@link FolioDocxReviewer.applyDocumentOperations}. */
export type FolioApplyDocumentOperationsOptions = Omit<FolioApplyOperationsOptions, "mode">;
/**
 * Why a save rewrote the whole package instead of patching the edited
 * paragraphs into the original: `structuralChange` (paragraphs added or
 * removed, or styles, headers, footers or final section properties staged),
 * `untrackedChange` (an edit the change tracker cannot key to a paragraph), or
 * `selectiveDeclined` (the patch could not express the edit safely).
 */
export type FolioReviewerRepackReason = "structuralChange" | "untrackedChange" | "selectiveDeclined";
/** Options for {@link FolioDocxReviewer.save}. */
export type FolioReviewerSaveOptions = {
    /**
     * `"allow"` (default) falls back to a full repack when the selective patch
     * does not apply; `"refuse"` reports the reason and writes nothing.
     */
    repack?: "allow" | "refuse";
    /**
     * `"keep"` (default) writes the markup folio reads to undo a decision
     * exactly; `"omit"` leaves it out, for a file that goes to someone else,
     * and rejects as {@link removeReviewHistory} does. The reviewer keeps it
     * either way.
     */
    reviewHistory?: "keep" | "omit";
};
/** Result of {@link FolioDocxReviewer.save}. */
export type FolioReviewerSaveResult = {
    type: "selective";
    buffer: ArrayBuffer;
} | {
    type: "full-repack";
    reason: FolioReviewerRepackReason;
    buffer: ArrayBuffer;
} | {
    type: "repackRefused";
    reason: FolioReviewerRepackReason;
};
/** Options for {@link FolioDocxReviewer.getContentAsText}. */
export type FolioGetContentAsTextOptions = {
    /**
     * Render tracked changes and comment anchors inline as `<ins>` / `<del>` /
     * `<comment>` tags instead of the default flattened, post-tracked-changes
     * text. (default: `false`)
     */
    annotated?: boolean;
};
export declare const FOLIO_REVIEWED_VIEWS: readonly [
    "original",
    "current-markup",
    "final"
];
export type FolioReviewedView = (typeof FOLIO_REVIEWED_VIEWS)[number];
export declare const FOLIO_RESOLVED_REVIEWED_VIEWS: readonly ["original", "final"];
export type FolioResolvedReviewedView = (typeof FOLIO_RESOLVED_REVIEWED_VIEWS)[number];
export type FolioDocumentStoryHandle = {
    type: "main";
} | {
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
export type FolioEditableDocumentStoryHandle = FolioDocumentStoryHandle;
/**
 * One numbering level as a reader meets it: which list, which depth, and the
 * format and template that produce the label.
 */
export type FolioNumberingLevel = {
    numId: number;
    level: number;
    format: string;
    levelText: string;
    start?: number;
};
export type FolioDocumentStory = {
    handle: FolioDocumentStoryHandle;
    text: string;
};
export type FolioReadReviewedStoryOptions = {
    story?: FolioEditableDocumentStoryHandle;
    view?: FolioReviewedView;
};
/** What {@link FolioDocxReviewer.matchStoryTableGeometry} needs to move a table's properties. */
export type FolioMatchStoryTableGeometryOptions = {
    story?: FolioEditableDocumentStoryHandle;
    /** The other document's tables, by the index its snapshot numbers them with. */
    targetTables: ReadonlyMap<number, PMNode>;
    /** Base cells and the target cells they were aligned with. */
    pairings: readonly TableGeometryPairing[];
    revisionStamp: FolioRevisionStamp;
};
export type FolioResolveReviewedStoryOptions = {
    story?: FolioEditableDocumentStoryHandle;
    view: FolioResolvedReviewedView;
};
export type FolioReviewedStory = {
    story: FolioEditableDocumentStoryHandle;
    view: FolioReviewedView;
    snapshot: FolioAIEditSnapshot;
    text: string;
    changes: FolioReviewChange[];
};
declare const UnsupportedFolioReviewedViewErrorBase: TaggedErrorClass<"UnsupportedFolioReviewedViewError">;
export declare class UnsupportedFolioReviewedViewError extends UnsupportedFolioReviewedViewErrorBase<{
    message: string;
    receivedView: unknown;
}> {
}
declare const FolioRoomJournalErrorBase: TaggedErrorClass<"FolioRoomJournalError">;
/**
 * Why a reviewer could not replay a room's journal. `revisionGap`: a batch is
 * not the one after the last the reviewer applied.
 */
export declare class FolioRoomJournalError extends FolioRoomJournalErrorBase<{
    message: string;
    reason: "revisionGap";
    expectedRevision: number;
    receivedRevision: number | undefined;
}> {
}
declare const FolioDocumentStoryNotFoundErrorBase: TaggedErrorClass<"FolioDocumentStoryNotFoundError">;
export declare class FolioDocumentStoryNotFoundError extends FolioDocumentStoryNotFoundErrorBase<{
    message: string;
    story: FolioEditableDocumentStoryHandle;
}> {
}
export type FolioApplyDocumentOperationsToStoryOptions = FolioApplyDocumentOperationsOptions & {
    story: FolioEditableDocumentStoryHandle;
    batch: FolioDocumentOperationBatchInput;
    /**
     * Tables and rows an `insertTable` / `insertTableRow` in the batch places
     * verbatim, by operation id. A caller copying a table it already holds —
     * `compareDocx` placing the target document's table — hands it over whole
     * instead of letting the operation rebuild it from its cell texts and lose
     * every table, row and cell property on the way.
     */
    tableTemplates?: FolioTableTemplates;
    /**
     * What a replacement in the batch does with a highlight or `w:shd` the text
     * it replaces carries. Clearing it is the authoring default; a caller that
     * states the replacement's own run properties — `compareDocx` reproducing
     * the target document — keeps them instead.
     */
    replacementBackground?: FolioReplacementBackground;
};
export type { FolioRevisionStamp };
type FolioHeaderFooterStoryHandle = Extract<FolioEditableDocumentStoryHandle, {
    type: "header" | "footer";
}>;
type FolioDocxComparisonProjectionMode = "with-revision-census" | "without-revision-census";
type FolioDocxComparisonStoryProjection = {
    handle: FolioDocumentStoryHandle;
    snapshot: FolioAIEditSnapshot | null;
};
type FolioDocxComparisonProjection = {
    stories: readonly FolioDocxComparisonStoryProjection[];
    revisions: {
        ids: readonly number[];
        present: boolean;
    };
};
type MatchStoryInlineProvenanceOptions = InlineProvenanceTargetOptions & {
    story: FolioEditableDocumentStoryHandle;
    targetReviewer: FolioDocxReviewer;
    targetStory: FolioEditableDocumentStoryHandle;
};
type StoryInlineProvenanceResult = {
    status: "matched";
    nextRevisionId: number;
    changedTargetBlockIds: readonly string[];
    rangeCount: number;
    documentChanged: boolean;
} | {
    status: "unalignable";
    detail?: string;
} | {
    status: "budget-exceeded";
};
type ModelInlineAtomOptions = Parameters<typeof matchInlineAtomsOnModel>[0];
type MatchStoryInlineAtomsOptions = Omit<ModelInlineAtomOptions, "document" | "story" | "target" | "author" | "noteReferenceLabels"> & Partial<Pick<ModelInlineAtomOptions, "noteReferenceLabels">> & {
    targetSnapshot: FolioAIEditSnapshot;
    story: FolioEditableDocumentStoryHandle;
    targetReviewer: FolioDocxReviewer;
    targetStory: FolioEditableDocumentStoryHandle;
};
type WriteStoryInsertedParagraphContentOptions = Pick<MatchStoryInlineAtomsOptions, "story" | "targetReviewer" | "targetStory" | "targetSnapshot" | "revisionStamp" | "originalRevisionIdSeed"> & {
    styleReferences?: TargetStyleReferences;
};
type StoryInlineAtomsResult = {
    status: "matched";
    nextRevisionId: number;
    changedTargetBlockIds: readonly string[];
    rangeCount: number;
    documentChanged: boolean;
} | {
    status: "unalignable";
    refusal: InlineAtomRefusal;
} | {
    status: "budget-exceeded";
};
type StageTargetNumberingResult = {
    status: "unchanged";
} | {
    status: "staged";
    /** Style links the staged numbering waits on the style import for. */
    styleLinks: readonly NumberingStyleLink[];
} | {
    status: "conflict";
};
type StageTargetStylesOptions = {
    source: FolioDocxReviewer;
    snapshots: readonly FolioAIEditSnapshot[];
    importedHeaderFooterSnapshots: readonly FolioAIEditSnapshot[];
    numberingReferenceMap?: ReadonlyMap<number, number>;
    /** Style links the staged numbering detached, restored with the styles. */
    numberingStyleLinks?: readonly NumberingStyleLink[];
};
/**
 * What the empty story a comparison makes for a part only the other side has
 * goes on to receive: the source part's content, which then crosses packages,
 * or nothing, as when the source's content is only tracked as removed.
 */
export declare const COMPARISON_STORY_CONTENT: {
    readonly SOURCE: "source-content";
    readonly NONE: "nothing";
};
type ComparisonHeaderFooterOptions = {
    source: FolioDocxReviewer;
    story: FolioHeaderFooterStoryHandle;
    receives: (typeof COMPARISON_STORY_CONTENT)[keyof typeof COMPARISON_STORY_CONTENT];
};
type FolioDocxComparisonAccess = {
    stageTerminalTableReviewCarrier: (target: PMNode) => boolean;
    stageTargetStyles: (options: StageTargetStylesOptions) => ImportReferencedStyleDefinitionsResult;
    createComparisonHeaderFooter: (options: ComparisonHeaderFooterOptions) => Promise<FolioHeaderFooterStoryHandle | null>;
    matchInlineAtoms: (options: MatchStoryInlineAtomsOptions) => StoryInlineAtomsResult;
    writeInsertedParagraphContent: (options: WriteStoryInsertedParagraphContentOptions) => {
        nextRevisionId: number;
        documentChanged: boolean;
    };
    matchInlineProvenance: (options: MatchStoryInlineProvenanceOptions) => StoryInlineProvenanceResult;
    projectStories: (mode: FolioDocxComparisonProjectionMode) => FolioDocxComparisonProjection;
    snapshotReviewedStory: (options?: FolioReadReviewedStoryOptions) => FolioAIEditSnapshot | null;
    numberingDefinitions: () => NumberingDefinitions | null | undefined;
    styleDefinitions: () => Document["package"]["styles"];
    planTargetNumberingReferences: (target: NumberingDefinitions | null | undefined, references: readonly {
        numId: number;
        level: number;
    }[]) => ReadonlyMap<number, number> | null;
    stageTargetNumbering: (target: NumberingDefinitions | null | undefined, references: readonly {
        numId: number;
        level: number;
    }[], remappedNumIds: ReadonlyMap<number, number>) => StageTargetNumberingResult;
    finalSectionProperties: () => SectionProperties | undefined;
    /** The final section of the document every change resolved to `view`. */
    resolvedFinalSection: (view: FolioResolvedReviewedView) => ResolvedFinalSection;
    /** Name these header and footer parts from the final section, untracked. */
    writeFinalSectionReferences: (references: SectionReferences) => boolean;
    stageFinalSectionProperties: (options: {
        target: SectionProperties;
        previous: SectionProperties;
        revision: FolioRevisionStamp;
    }) => boolean;
    stageMappedSectionBoundaries: (options: {
        target: PMNode;
        originalRevisionIdSeed: number;
        maxRanges: number;
        revision: FolioRevisionStamp;
        mapTargetProperties: (args: {
            kind: "inserted" | "retained";
            current: SectionProperties | undefined;
            target: SectionProperties;
        }) => {
            kind: "inserted";
            target: SectionProperties;
        } | {
            kind: "retained";
            previous: SectionProperties;
            target: SectionProperties;
        } | null;
    }) => {
        status: "matched";
        rangeCount: number;
        nextRevisionId: number;
        documentChanged: boolean;
    } | {
        status: "unalignable";
        detail: string;
    } | {
        status: "budget-exceeded";
    };
};
type OpenForComparison = (buffer: ArrayBuffer, options: FolioDocxReviewerOptions) => Promise<FolioDocxReviewer>;
export declare const isFolioReviewedView: (value: unknown) => value is FolioReviewedView;
export declare const isFolioResolvedReviewedView: (value: unknown) => value is FolioResolvedReviewedView;
export type { FolioAbsorbedBlock, FolioReviewChange, FolioReviewChangeKind, FolioReviewResolution, FolioReviewResolutionSkip, } from "./read.js";
/** Filter for {@link FolioDocxReviewer.getChanges}. */
export type FolioReviewChangeFilter = {
    author?: string;
    type?: FolioReviewChangeKind;
};
export type FolioReviewCommentReply = {
    id: number;
    author: string;
    date: string | null;
    text: string;
};
/** How {@link FolioDocxReviewer.rejectChange} and `rejectAll` reject a change. */
export declare const FOLIO_REJECT_MODES: Readonly<{
    readonly DIRECT: "direct";
    readonly TRACKED: "tracked";
}>;
export type FolioRejectMode = (typeof FOLIO_REJECT_MODES)[keyof typeof FOLIO_REJECT_MODES];
/** Options for {@link FolioDocxReviewer.rejectChange} and `rejectAll`. */
export type FolioRejectOptions = {
    mode?: typeof FOLIO_REJECT_MODES.DIRECT;
    date?: never;
} | {
    mode: typeof FOLIO_REJECT_MODES.TRACKED;
    /** `w:date` of the reversing changes; now when omitted. */
    date?: string;
};
/** Input for {@link FolioDocxReviewer.reauthorChanges}. */
export type FolioReauthorInput = {
    author: string;
    /** `w:date` the changes take; now when omitted. */
    date?: string;
};
/** Input for {@link FolioDocxReviewer.replyTo}. */
export type FolioReviewReplyInput = {
    /** Reply body text. */
    text: string;
    /** Reply author; defaults to the reviewer's author. */
    author?: string;
    initials?: string;
    /** ISO-8601 reply date; defaults to the wall clock. */
    date?: string;
};
/** A comment thread discovered in the document. */
export type FolioReviewComment = {
    id: number;
    author: string;
    date: string | null;
    /** The comment body text, its paragraphs joined by newlines. */
    text: string;
    /** The document text the comment is anchored to, or `""` when unanchored. */
    anchoredText: string;
    /**
     * Stable id of the anchored block, or `null` when the anchor is absent. The
     * id is the one {@link FolioDocxReviewer.snapshotStory} gives the block in
     * {@link FolioReviewComment.story}.
     */
    blockId: string | null;
    /**
     * The story holding the anchor — the body, a header or footer, a footnote or
     * an endnote — or `null` when the anchor is absent.
     */
    story: FolioDocumentStoryHandle | null;
    replies: FolioReviewCommentReply[];
    /** Whether the comment is marked resolved / done. */
    done: boolean;
};
/** Filter for {@link FolioDocxReviewer.getComments}. */
export type FolioReviewCommentFilter = {
    author?: string;
    done?: boolean;
};
/**
 * Headless `.docx` reviewer. Parse a buffer, read blocks, apply
 * `FolioAIEditOperation`s against the document model, and write the reviewed
 * `.docx` back out — no editor instance, no DOM.
 *
 * @example
 * ```ts
 * const reviewer = await FolioDocxReviewer.fromBuffer(buffer, { author: "AI" });
 * const { blocks } = reviewer.snapshot();
 * reviewer.applyOperations([
 *   { id: "1", type: "replaceInBlock", blockId: blocks[0].id, find: "$50k", replace: "$500k" },
 * ], { undefinedReferences: "refuse" });
 * const reviewed = await reviewer.toBuffer();
 * ```
 */
export declare class FolioDocxReviewer {
    /**
     * A state's snapshot. On the canonical session a paragraph with no id (the
     * filler of a content control its source leaves empty) is named by the
     * positional id the legacy engine mints for it, so both engines name it
     * alike; a legacy state already holds every id.
     */
    private snapshotOf;
    /** Default author for tracked changes and comments. */
    readonly author: string;
    /** The model the reviewer was opened on; the readers follow the session's. */
    private readonly loadedDocument;
    private readonly originalBuffer;
    private state;
    /** Comments the body anchored when it was loaded, read as the editor projects it. */
    private readonly loadedMainCommentIds;
    /**
     * Paragraph ids the canonical session's input minted for paragraphs the
     * package named none for: a snapshot reads them as positional, so nothing
     * pairs two documents' paragraphs by them.
     */
    private readonly positionalParaIds;
    private pendingSuggestions;
    /** Why the session refused to resolve a staged suggestion, by suggestion id. */
    private readonly suggestionRefusals;
    /** The last room revision {@link applyRoomJournal} applied. */
    private roomRevision;
    /** The resolved copies {@link resolvedSessionReader} last read, by view. */
    private readonly resolvedSessionReaders;
    private readonly engine;
    /** This document's comment ids: loaded, created, and never reissued. */
    private readonly commentIds;
    private readonly revisionHistory;
    private reserveRevisions;
    private constructor();
    private registerComparisonAccess;
    private stageTargetStyles;
    private stageTargetNumbering;
    private planTargetNumberingReferences;
    /**
     * A canonical room's revision 0, which its authority is seeded with: the
     * document an editor's canonical session reads from `buffer`, and the
     * DOCX's snapshot identity.
     */
    static openRoomBase(buffer: ArrayBuffer): Promise<CanonicalRoomBase>;
    /** Parse a `.docx` buffer into a reviewer. */
    static fromBuffer(buffer: ArrayBuffer, options?: FolioDocxReviewerOptions): Promise<FolioDocxReviewer>;
    /**
     * Load as a canonical editor does: the same input normalization (paragraph
     * and content control ids minted in the package), then the session over the
     * parsed document. A document the session cannot hold throws its refusal.
     *
     * The body is the session's projection. Headers, footers and notes are
     * still read by the legacy story converters, from the session's document;
     * they move to the session's own story projections with the secondary story
     * edits.
     */
    private static fromCanonicalBuffer;
    /**
     * The session and the editor's public operation compiler over it: the body
     * compiles against the reviewer's main state, another story against its
     * projection, and every commit publishes through {@link publishOnSession}.
     */
    private canonicalEngine;
    /**
     * A live, independent copy of the reviewer: the same document, stories,
     * comments and pending suggestions, which a DOCX save would drop. Edits to
     * either leave the other as it is. The copy's undo history starts empty.
     */
    fork(): FolioDocxReviewer;
    private canonicalComparisonAccess;
    private writeFinalSectionReferencesOnSession;
    private stageFinalSectionPropertiesOnSession;
    /** Resolve on an independent fork, then publish only the complete semantic projection. */
    private projectComparisonStoriesOnSession;
    private stagePackageResourcesOnSession;
    /**
     * Apply a canonical room's sequenced batches in revision order, as each
     * peer applies them. A reviewer opened on the room's base DOCX and given
     * its journal holds the room's document, which `toBuffer` saves.
     */
    applyRoomJournal(journal: readonly SequencedBatch[]): void;
    private commitOpsOnSession;
    private stageMappedSectionBoundariesOnSession;
    /** The model the readers read: the session's document after every commit. */
    private get baseDocument();
    /**
     * Publish a commit the session prepared on the reviewer's main state. The
     * state is then rebuilt from the session. A projection the state refuses
     * throws the session's refusal; nothing falls back to the legacy engine.
     */
    private publishOnSession;
    /**
     * Run a review resolution the session prepared. `false` when it changes
     * nothing or a content control's lock holds every change it names, as on
     * the legacy engine; any other refusal throws.
     */
    private resolveOnSession;
    /** A semantic operation for the final section, shared by staging and review resolution. */
    private finalSectionOperation;
    /** Classify every story before a held fragment keeps its whole proposal pending. */
    private storyResolutions;
    /** A story's snapshot as the compiler resolves operations against it. */
    private snapshotOnSession;
    /**
     * Apply a batch through the editor's canonical public operation compiler.
     * A suggested batch is recorded for {@link exportPendingSuggestions} as on
     * the legacy engine; the session holds its revisions and comments.
     */
    private applyDocumentOperationsOnSession;
    /**
     * Snapshot the current document into AI-facing blocks (id, kind, text) plus
     * the anchor map the apply layer resolves operations against.
     */
    snapshot(): FolioAIEditSnapshot;
    private pendingSuggestionIdsForStory;
    /** Every suggestion id the document's editable stories still carry. */
    private activeSuggestionIds;
    /** Export staged AI operations for storage by the host, outside the DOCX. */
    exportPendingSuggestions(): FolioPendingSuggestionRecord[];
    /**
     * A story as a save writes it, every pending suggestion rejected: what a
     * suggestion record's fingerprint describes. It is read from a session over
     * the document the save writes, so a reviewer reopened on the saved package
     * reads the same story.
     */
    private pendingSuggestionSource;
    /** Validate saved proposals against this document before restaging them. */
    loadPendingSuggestions(records: readonly unknown[]): FolioPendingSuggestionLoadResult[];
    /**
     * The package's numbering, flattened to what a reader sees: one entry per
     * numbering instance and level, with the format and level text that produce
     * its labels.
     *
     * Labels are rendered from these definitions rather than stored on the
     * paragraphs, so nothing in a block projection changes when a list is
     * renumbered — which is right for an insertion that renumbers the items
     * below it, and wrong for a list whose FORMAT changed. Sorted so two
     * packages can be compared entry by entry.
     *
     * Read for one story (the main one by default): a header, footer or note
     * starts its lists against the package alone, so the lists it started are
     * defined in its own reading, as its labels are, and in no other story's.
     */
    readNumberingDefinitions(): FolioNumberingLevel[];
    /** `null` when the document has no such story. */
    readNumberingDefinitions(story: FolioEditableDocumentStoryHandle): FolioNumberingLevel[] | null;
    /** Return parsed package metadata without exposing the mutable document model. */
    getDocumentProperties(): Readonly<NonNullable<Document["package"]["properties"]>> | null;
    /** Snapshot one editable story into stable, operation-ready blocks. */
    snapshotStory(story: FolioEditableDocumentStoryHandle): FolioAIEditSnapshot | null;
    private snapshotReviewedStoryInternal;
    /**
     * One story's tables, in the document order {@link snapshotStory} numbers
     * them with, read through a reviewed view.
     *
     * A block snapshot says which table a paragraph sits in and nothing about
     * the table itself. A caller that has to reproduce one — a comparison
     * copying the target's table into the base, or checking that accepting its
     * own redline reproduced it — needs the node: its `w:tblPr`, its `w:tblGrid`
     * widths, and every row's and cell's properties.
     */
    storyTables({ story, view, }?: FolioReadReviewedStoryOptions): readonly FolioStoryTable[];
    /**
     * Move the paired tables' own properties onto this story's tables, as
     * tracked property changes.
     *
     * `w:tblPr`, `w:trPr` and `w:tcPr` belong to no block, so no block operation
     * can carry them: a table that stayed in place while its widths, shading,
     * borders or header row changed reads as unedited. Each difference is
     * written as the target's property set plus a `w:tblPrChange` /
     * `w:trPrChange` / `w:tcPrChange` holding the previous one, which is what a
     * reject restores. A set that already agrees produces no revision.
     */
    matchStoryTableGeometry(input: FolioMatchStoryTableGeometryOptions): number;
    /**
     * Read one story through an immutable reviewed-view projection. A canonical
     * resolved view refuses when locks leave ordinary revisions pending.
     */
    readReviewedStory(options?: FolioReadReviewedStoryOptions): FolioReviewedStory | null;
    /**
     * Resolve one editable story to its original or final state, its staged
     * suggestions with its other changes. A suggestion that reaches another
     * story resolves only in this one: its part in the others stays pending,
     * for their own story resolution or the suggestion methods. A lock that
     * prevents any target change from resolving refuses before mutation.
     */
    resolveReviewedStory(input: FolioResolveReviewedStoryOptions): boolean;
    /**
     * Apply operations against the current state. Reuses the live-editor applier
     * verbatim via a headless `{ state, dispatch }` seam; the resulting state
     * (including any comments) is retained for {@link toBuffer}.
     */
    applyOperations(operations: FolioAIEditOperation[], options: FolioApplyOperationsOptions): FolioAIEditApplyResult;
    /**
     * Apply a versioned document-operation batch against the current state.
     * This is the contract entry point for serialized callers; the legacy
     * {@link applyOperations} method delegates here so both APIs keep identical
     * edit semantics.
     */
    applyDocumentOperations(batch: FolioDocumentOperationBatchInput, options: FolioApplyDocumentOperationsOptions): FolioDocumentOperationResult;
    /** Apply a versioned operation batch to one editable document story. */
    applyDocumentOperationsToStory(input: FolioApplyDocumentOperationsToStoryOptions): FolioDocumentOperationResult;
    /**
     * Undo the latest unchanged document-operation batch and its created
     * comments. Only the last {@link FOLIO_DOCUMENT_OPERATION_UNDO_LIMIT}
     * batches are kept; an older handle is `unknownHandle`.
     */
    undoDocumentOperations(undoHandle: FolioDocumentOperationUndoHandle): FolioDocumentOperationUndoResult;
    /**
     * The body blocks with their stable ids, in document order — the same
     * `FolioAIBlock` shape {@link snapshot} builds, reused verbatim so the ids
     * feed straight back into {@link applyOperations} and accept / reject.
     */
    getContent(): FolioAIBlock[];
    /**
     * The body as LLM-ready plain text: one line per block, each prefixed with
     * its stable block id (`[<blockId>] text`). Copyable verbatim into a prompt
     * without JSON quote-escaping.
     *
     * With `{ annotated: true }` each block's text is rendered redline-aware:
     * tracked insertions/deletions and comment anchors appear inline as
     * `<ins>` / `<del>` / `<comment>` tags (see {@link buildAnnotatedBlockText})
     * for prompt-embedding parity with a live editor's redline view. The default
     * (clean) output flattens tracked changes and is unchanged.
     */
    getContentAsText(options?: FolioGetContentAsTextOptions): string;
    /**
     * Header / footer and footnote / endnote text as labeled, LLM-ready lines,
     * one per non-empty part: `[header default] …`, `[footer default] …`,
     * `[footnote #N] …`, `[endnote #N] …`. Lines reflect in-memory edits. Empty
     * parts and separator notes are omitted.
     *
     * A header or footer is labelled with the role its section references give
     * it (`default`, `first`, `even`); in a document with several sections, also
     * with the sections that show it: `[header first (sections 1, 3)] …`.
     */
    getNotesAsText(): string;
    private listStoryHandlesInternal;
    /** Discover every readable document story through a typed, serializable handle. */
    listStories(): FolioDocumentStory[];
    /** Read one discovered story; returns null when its handle is no longer present. */
    readStory(handle: FolioDocumentStoryHandle): FolioDocumentStory | null;
    /**
     * The tracked changes present in the body, including inline and structural
     * revisions. Each carries the revision id {@link acceptChange} /
     * {@link rejectChange} resolve against. Related revision sites fold into one
     * entry where the document model identifies them as one authored change.
     */
    getChanges(filter?: FolioReviewChangeFilter): FolioReviewChange[];
    /**
     * The comment threads in the document — comments parsed from the package plus
     * any the reviewer authored — with their anchored text and containing block
     * id. Only run text is read from a comment body; richer comment content
     * (nested tracked changes, hyperlinks) is out of scope.
     */
    getComments(filter?: FolioReviewCommentFilter): FolioReviewComment[];
    /**
     * Delete comments by numeric id or exact author, with every dependent reply.
     * Returns the deleted ids in ascending order.
     */
    deleteComments(selector: {
        ids: readonly number[];
        author?: never;
    } | {
        author: string;
        ids?: never;
    }): {
        deleted: number[];
    };
    private currentCommentDefinitions;
    /**
     * Add a reply to a comment thread. Pass a {@link FolioReviewComment} from
     * {@link getComments} or its id; the reply threads under that comment's root
     * (Word threads are flat). On {@link toBuffer} the reply is written as a real
     * Word reply — linked via `commentsExtended.xml` and given its own
     * `commentRange` markers + reference anchored on the parent's range. The
     * live document carries the same anchor. Returns
     * the created reply, or `null` when the target comment is absent.
     */
    replyTo(target: FolioReviewComment | number, input: FolioReviewReplyInput): FolioReviewCommentReply | null;
    /**
     * Mark a comment thread resolved, or reopen a previously resolved one. Pass
     * the id from {@link getComments} / {@link FolioReviewComment.id}. Applies
     * only to the target comment id, not cascaded to its replies: Word keys the
     * resolved marker off the comment's own `w15:commentEx` entry
     * (`commentSerializer.ts`'s `buildCommentExtendedEntries` reads only
     * `comment.done` for the id it is building an entry for), so resolving the
     * thread root is sufficient and reply entries need no `done` flag of their
     * own. On {@link toBuffer} the state is written to `commentsExtended.xml`
     * (`w15:done`) through the same channel `replyTo`-created comments use.
     * Returns `false` when no comment with that id exists.
     */
    resolveComment(commentId: string, options?: {
        resolved?: boolean;
    }): boolean;
    /** Run a semantic comment command as one session commit, as the editor does. */
    private commitCommentOnSession;
    /**
     * A reply on the session: a comment anchored as a reply to `parentId`,
     * which the session threads under the parent's root and anchors on its
     * range, as the editor's reply does.
     */
    private replyOnSession;
    /** Resolve or reopen one comment through the session's comment record. */
    private resolveCommentOnSession;
    /**
     * Where each header and footer part is shown, as the live section
     * references state it: its role (`w:type`) and the 1-based section, in
     * section order. A part's own `hdrFtrType` holds one role, and one part can
     * serve several sections, in different roles.
     */
    private headerFooterPlacements;
    private currentFinalSectionProperties;
    /**
     * Accept an existing tracked change, keeping its text and dropping the
     * redline. Pass a {@link FolioReviewChange} from {@link getChanges} or its
     * revision id. Reuses the editor's own accept command headlessly, so the
     * resolved state persists on {@link toBuffer}. Returns `false` when the
     * revision is no longer present (already resolved, or never existed), or
     * when a content control's lock holds it: accepting would change a
     * content-locked control's content or remove a control locked against
     * removal. A held change stays pending as it is.
     */
    acceptChange(target: FolioReviewChange | number): boolean;
    /**
     * Reject an existing tracked change: an insertion's text is removed, a
     * deletion's text is restored. See {@link acceptChange} for targeting.
     *
     * With `mode: "tracked"`, the change is instead resolved and replaced by a
     * tracked change of the reviewer's author that reverses it (see
     * {@link FolioRejectOptions}). A change by the reviewer's own author is
     * rejected as without the option. Throws when the change has no tracked
     * reversal, such as a table row or section change, or a change inside
     * another author's tracked change.
     */
    rejectChange(target: FolioReviewChange | number, options?: FolioRejectOptions): boolean;
    /**
     * Reject several existing tracked changes, as {@link rejectChange} rejects
     * one. With `mode: "tracked"` they are reversed together in one step, so
     * both ends of a move can be named; `false` then means nothing changed,
     * because a change is no longer present or a content control's lock holds
     * one. Without it each is rejected in turn, and `false` means at least one
     * was not.
     */
    rejectChanges(targets: readonly (FolioReviewChange | number)[], options?: FolioRejectOptions): boolean;
    /** Convert one pending suggestion into an ordinary tracked change. */
    acceptSuggestion(suggestionId: string, options?: {
        author?: string;
    }): boolean;
    /** Remove one pending suggestion without applying it. */
    rejectSuggestion(suggestionId: string): boolean;
    /**
     * Accept every ordinary tracked change in the package. Pending suggestions
     * remain staged until {@link acceptSuggestion} is called. Returns the number
     * of ordinary changes present before the sweep.
     *
     * Every story, not just the body: a revision in a header or a footnote is
     * one a reviewer meant to resolve, and leaving it behind means an accepted
     * document still carries a redline nobody can see from the body.
     *
     * A change a content control's lock holds (see {@link acceptChange}) stays
     * pending as it is and is listed in `skipped`; `resolved` counts the
     * ordinary changes resolved.
     */
    acceptAll(): FolioReviewResolution;
    /**
     * Reject every tracked change in the package. See {@link acceptAll}.
     *
     * With `mode: "tracked"`, every other author's change is reversed by a
     * tracked change of the reviewer's author, as {@link rejectChange} does,
     * and the reviewer's own changes are rejected, in one commit. Pending
     * suggestions stay staged. Throws, changing nothing, when any change has no
     * tracked reversal.
     */
    rejectAll(options?: FolioRejectOptions): FolioReviewResolution;
    /**
     * Attribute pending changes to another author: every record of each
     * change takes `author` and `date` (now when omitted), keeping its id and
     * content, in whichever story it sits. Pass {@link FolioReviewChange}s from
     * {@link getChanges} or their ids. Returns `false`, changing nothing, when
     * a change is no longer present or a content control's lock holds it. A
     * move's range markers keep the attribution they had. Throws for a pending
     * suggestion, which is attributed when it is accepted.
     */
    reauthorChanges(targets: readonly (FolioReviewChange | number)[], input: FolioReauthorInput): boolean;
    /** {@link rejectChanges} in tracked mode. */
    private counterRejectChanges;
    /** {@link rejectAll} in tracked mode. */
    private counterRejectAll;
    /**
     * One commit reversing `targets` as tracked changes of the reviewer's
     * author and rejecting `rejected` and the final section's changes
     * outright, notes before the body.
     */
    private commitCounterRejection;
    /**
     * One change of the body, resolved by the session's review intent: every
     * revision of the change (one a comment or a hyperlink splits carries
     * several ids) resolves together, as the editor resolves it.
     */
    private resolveChangeOnSession;
    /**
     * One pending suggestion through the session's suggestion intent: rejected
     * with the comments it proposes, or adopted as ordinary tracked changes by
     * `author`. All stories belonging to the proposal publish together, or
     * only its part in `story`.
     */
    private resolveSuggestionOnSession;
    /**
     * Every reviewable change in the package in one session commit. A change a
     * content control's lock holds stays pending as it is and is listed in
     * `skipped`, as on the legacy engine.
     */
    private resolveAllOnSession;
    /** Resolve ordinary revisions on a detached in-memory document. */
    toResolvedDocument(decision: "accept" | "reject"): Document;
    /**
     * A detached reviewer holding the document with every change resolved to
     * `view`, which every resolved-view reader reads. Both engines resolve
     * through docx-core's revision resolution: a second session resolved that
     * way, or a legacy reviewer over the model that resolution returns.
     */
    private resolvedCopy;
    /** The {@link resolvedCopy} a reader takes one story of. */
    private resolvedReader;
    /**
     * The {@link resolvedSessionCopy} a reader takes one story of: the stories
     * of one document share it until a commit replaces the document. Held
     * weakly, so a reviewer does not keep the copy's session alive.
     */
    private resolvedSessionReader;
    /**
     * A reviewer on a second session over the current document, as a reviewer
     * reopened on it would hold it, with every change resolved to `view`. This
     * reviewer's session and journal are left as they are; what the session
     * cannot resolve yet refuses as `acceptAll` and `rejectAll` do.
     */
    private resolvedSessionCopy;
    /**
     * Turn every staged suggestion into an ordinary tracked change, so that
     * accepting every change accepts the suggestions too.
     */
    private promoteSuggestionsOnSession;
    /**
     * A story holding staged suggestions resolved to `view`: its suggestions
     * resolve with its other changes, on a fork, and the fork's operations
     * land here as one commit, so a refusal leaves this reviewer as it was. A
     * suggestion that reaches another story resolves here only in this story:
     * its records in the others stay pending.
     */
    private resolveStoryWithSuggestions;
    /**
     * Resolve one story's changes to `view` in one session commit: the body's
     * through the review intent, another story's as its resolution operation.
     */
    private resolveStoryOnSession;
    /** The current document model with edits merged back in. */
    toDocument(): Document;
    private savedDocument;
    /**
     * Serialise the reviewed document to a new `.docx` buffer. Tries a selective
     * patch first (only changed paragraphs are rewritten; every other byte of the
     * original package is preserved), falling back to a full repack for
     * structural edits — the same two-tier path the editor's save uses.
     */
    toBuffer(): Promise<ArrayBuffer>;
    /**
     * Serialise like {@link toBuffer} and report which path wrote the package.
     * With `repack: "refuse"`, a save the selective patch cannot express
     * returns the reason instead of rewriting every part.
     */
    save(input?: FolioReviewerSaveOptions): Promise<FolioReviewerSaveResult>;
    /**
     * The editor's canonical save of the session's committed snapshot: the
     * selective patch of the loaded package when it applies, a repack
     * otherwise. Pending suggestions are written as rejected, as the editor
     * writes them.
     */
    private saveOnSession;
    private getEditableStoryState;
    /**
     * A secondary story as its editable state holds it: the loaded state's
     * document once an operation has loaded it, otherwise the conversion loading
     * performs — with the same deterministic block ids — without retaining a
     * state for a story nothing edits.
     */
    private readSecondaryStoryDoc;
    private secondaryStorySource;
    /**
     * On either engine a secondary story is converted from the reviewer's
     * model. A canonical reviewer's model is the session's document, so its
     * headers, footers and notes are read from the session but not through the
     * session's story projections yet.
     */
    private secondaryStoryDoc;
    private getHeaderFooterStory;
    private createComparisonHeaderFooter;
    private canImportHeaderFooterContent;
    private getNoteStory;
    /**
     * A loaded story's blocks, so its text comes from the same walk an unloaded
     * one uses.
     *
     * The two used to be separate walks and disagreed: the model walk separates
     * paragraphs, joins table cells with a tab and reads the accepted
     * tracked-change view, while the editor walk concatenated text nodes and saw
     * none of that. The same note therefore read one way before it was loaded and
     * another after. This is the conversion the save path already performs on the
     * same states, so the text now describes exactly what a save would write.
     */
    private getHeaderFooterStoryText;
    private getNoteStoryText;
    private getStoryText;
    /**
     * `comments` without the threads an edit left anchored nowhere: anchored in
     * a story when it was loaded (or created anchored by this reviewer), and
     * anchored in no story now. See `comment-lifecycle.ts`.
     */
    private keptCommentThreads;
    /**
     * Map each anchored comment id to its anchored text, its containing block id
     * and the story holding it. A comment can be anchored in any story, so every
     * story is read, not only the body.
     */
    private commentAnchors;
}
/**
 * @internal A reviewer a comparison writes: its session admits every change
 * as a comparison, which content-control locks do not hold
 * (`CANONICAL_ADMISSION.comparison`). Every other reviewer edits under them.
 */
export declare const openComparisonReviewer: OpenForComparison;
/** @internal Comparison-only access to atomic and fresh reviewer projections. */
export declare const getFolioDocxComparisonAccess: (reviewer: FolioDocxReviewer) => FolioDocxComparisonAccess;
/** Options for {@link applyFolioAIEditsToBuffer}. */
export type ApplyFolioAIEditsToBufferOptions = {
    /** Default author for tracked changes and comments. (default: `"AI"`) */
    author?: string;
    /** `"tracked-changes"` (default) produces ins/del redlines; `"direct"` edits in place. */
    mode?: FolioAIEditApplyMode;
    /**
     * The snapshot the `operations`' block ids were built against. Omit to
     * snapshot the freshly parsed buffer. Pass it when the ids were derived in a
     * separate process (e.g. server-side `@stll/folio-core/server` block ids) so
     * anchor resolution matches exactly.
     */
    snapshot?: FolioAIEditSnapshot;
    /** The engine the review runs on; see {@link FolioDocxReviewerOptions.session}. */
    session?: HeadlessReviewerSession;
};
/** Result of {@link applyFolioAIEditsToBuffer}. */
export type ApplyFolioAIEditsToBufferResult = FolioAIEditApplyResult & {
    /** The reviewed `.docx` as a new buffer. */
    buffer: ArrayBuffer;
};
/**
 * One-shot headless review: parse `buffer`, apply `operations`, and return the
 * reviewed `.docx` buffer alongside the applied / skipped breakdown. Convenience
 * wrapper over {@link FolioDocxReviewer} for callers that already hold the
 * operations to run.
 */
export declare const applyFolioAIEditsToBuffer: (buffer: ArrayBuffer, operations: FolioAIEditOperation[], options?: ApplyFolioAIEditsToBufferOptions) => Promise<ApplyFolioAIEditsToBufferResult>;
