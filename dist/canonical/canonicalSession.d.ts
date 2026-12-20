import { type Err, type Ok, Result, type TaggedErrorClass } from "better-result";
import { type Node as PMNode } from "prosemirror-model";
import { type EditorState, type Transaction } from "prosemirror-state";
import { type ClientDocumentChange, type DocumentOp, type DocumentOpRefusal, type EditorIntent, type IdLease, type InsertBlocksOp, type InsertContentOp, type InsertTextOp, OP_STORIES, type OpStory, type TextPosition, type TouchedBlocks } from "@stll/docx-core/ops";
import { CommentMarkerCache } from "../docx/commentAnchorIndex.js";
import { ListNormalizationCache } from "../docx/listModelNormalization.js";
import { type RelationshipStory } from "../docx/storyRelationshipRehoming.js";
import { ProjectionBlockCache } from "../prosemirror/conversion/toProseDoc.js";
import { type CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
import type { CanonicalSaveSnapshot } from "../types/canonicalSave.js";
import type { BlockContent, Comment, Document, StyleDefinitions } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import { InlineProjectionCache } from "./canonicalInlineProjection.js";
import { CANONICAL_ADMISSION, type CanonicalAdmission } from "./canonicalLockGuard.js";
import { type CanonicalMutationOps } from "./canonicalMutationOps.js";
import { type ParagraphAddress, ParagraphIdIndex, type ProjectedBlock, type StoryProjectionFacts } from "./canonicalProjectionBlocks.js";
import { type CanonicalSourceRestore } from "./canonicalSourceNormalization.js";
declare const CanonicalSessionErrorBase: TaggedErrorClass<"CanonicalSessionError">;
export declare class CanonicalSessionError extends CanonicalSessionErrorBase<{
    message: string;
    reason: "refused" | "noChange";
    ground: CanonicalRefusalGround;
}> {
}
export type CanonicalSelection = {
    type: "text" | "inlineNode" | "cell" | "all";
    anchor: TextPosition;
    head: TextPosition;
    /**
     * Which of the editor positions one text position stands for each edge
     * took, counted in document order, when there are several: inside a
     * container's end and just after it are one text position. Absent: the
     * first.
     */
    anchorSeam?: number;
    headSeam?: number;
};
export type CanonicalOrigin = "input" | "undo" | "redo" | "remote";
/**
 * What a commit does to the session's undo history once published: `opened`
 * a new undo step, `joined` the step the previous input opened (typing on
 * within the grouping window), or walked the history back (`undo`) or
 * forward (`redo`); a `remote` commit, another actor's sequenced edit, adds
 * no step. A host that keeps its own undo stack adds one entry per `opened`
 * commit and removes the steps `onHistoryDrop` reports, so both stacks stay
 * the same length.
 */
export type CanonicalHistoryEffect = "opened" | "joined" | "undo" | "redo" | "remote";
/**
 * Local history steps a remote edit made unusable, counted from the bottom
 * of each stack: an undo step whose inverse no longer rebases over the remote
 * edit is dropped with every step beneath it, never forced.
 */
export type CanonicalHistoryDrop = {
    undo: number;
    redo: number;
};
/**
 * One published commit, as another actor would apply it: its operations
 * against the document before it, their inverse, the session version it
 * reached and where it came from. `opId` names the edit across actors: a
 * fresh id for a local commit (`input`, `undo`, `redo`), the sequenced batch's
 * own id for a `remote` one.
 */
export type CanonicalCommittedBatch = {
    opId: string;
    ops: readonly DocumentOp[];
    /**
     * What the session's list normalization changed after `ops`, as ops on the
     * document `ops` left: a room carries them with `ops`.
     */
    normalization: readonly DocumentOp[];
    inverse: readonly DocumentOp[];
    version: number;
    origin: CanonicalOrigin;
};
export type CanonicalSessionMode = {
    type: "editing";
} | {
    type: "suggesting";
    author: string;
};
export declare const CANONICAL_PROJECTION_META = "folioCanonicalProjection";
/**
 * Which source gap an editor position names where invisible markers (comment
 * ranges, bookmarks, permission ranges, proofing marks) share it: a caret
 * takes the gap typed text takes (the seam's own gap); `afterMarkers` takes the
 * seam's last gap and `beforeMarkers` its first.
 */
export type CanonicalAddressEdge = "caret" | "afterMarkers" | "beforeMarkers";
type CanonicalProjectionOptions = {
    doc: PMNode;
    story: OpStory;
    /** The story's blocks the projection was made from. */
    content: readonly BlockContent[];
    /** One per top-level node of `doc`, in order. */
    blocks: readonly ProjectedBlock[];
    index: ParagraphIdIndex;
    facts: StoryProjectionFacts;
    /**
     * Whether the next projection may keep this one's blocks: each top-level
     * node was projected from the story block at its index alone, and no two
     * source paragraphs share an id.
     */
    reusable: boolean;
};
/** Paragraph gaps bind logical units and source zero-width ordinals to PM positions. */
declare class CanonicalProjection {
    readonly doc: PMNode;
    readonly story: OpStory;
    readonly content: readonly BlockContent[];
    readonly blocks: readonly ProjectedBlock[];
    readonly index: ParagraphIdIndex;
    readonly facts: StoryProjectionFacts;
    readonly reusable: boolean;
    /** Where each top-level node starts. */
    private readonly starts;
    private readonly addresses;
    constructor(options: CanonicalProjectionOptions, 
    /** What a projection of an equal document already worked out. */
    held?: {
        starts: readonly number[];
        addresses: Map<string, ParagraphAddress>;
    });
    /**
     * The same projection held as `doc`, a document equal to this one's. A
     * commit's transaction ends on a document equal to the projection it staged,
     * sharing the blocks it left; holding that document lets the next commit see
     * the state it was given is the projection without comparing every node.
     */
    heldAs(doc: PMNode): CanonicalProjection;
    /**
     * A paragraph's address, its text and gaps aligned on the first address:
     * refused when its source and its editor node do not align.
     */
    private addressOf;
    /** {@link addressOf}, none for a paragraph it refuses. */
    private alignedAddressOf;
    /**
     * The paragraph whose content holds `position`, its ends included: a
     * story paragraph, or one in a text box the story draws, which the
     * projection lists after its host as the story's own.
     */
    private paragraphAround;
    /** Where {@link paragraphAround}'s paragraph stands. */
    private slotAround;
    addressAt(position: number, edge?: CanonicalAddressEdge): Result<TextPosition, CanonicalSessionError>;
    /** Map an insertion in accepted text without drawing it into a comment that opens there. */
    acceptedCaretAt(position: number): Result<TextPosition, CanonicalSessionError>;
    /**
     * The source gaps a selection from `from` to `to` replaces between. Its
     * edges stay inside the markers beside them, so replacing exactly the
     * words a comment covers keeps the comment on the new text. A selection of
     * a paragraph's whole text takes that paragraph's markers with it: an edge
     * at the very start of a paragraph whose text the selection covers to its
     * end reaches before the markers there, and an edge at the very end of a
     * paragraph the selection covers from its start reaches after them, so a
     * comment on nothing but the replaced text is emptied, as removing the
     * text would empty it.
     */
    rangeEdgesAt(from: number, to: number): {
        start: CanonicalAddressEdge;
        end: CanonicalAddressEdge;
    };
    inputAddressAt(position: number, edge?: CanonicalAddressEdge): Result<TextPosition, CanonicalSessionError>;
    positionAt(address: TextPosition, seam?: number): Result<number, CanonicalSessionError>;
    selectionAt(state: Pick<EditorState, "doc" | "selection">): Result<CanonicalSelection, CanonicalSessionError>;
    /**
     * Which of the editor positions `address` stands for `position` is, in
     * document order: more than one when a container boundary sits between
     * them, as inside an inline control's end and just after it.
     */
    seamOf(position: number, address: TextPosition): number;
    /** The first paragraph the projection addresses, in document order. */
    get firstParagraph(): ParagraphAddress | undefined;
    /** A paragraph's address; none for one the projection cannot align. */
    paragraph(blockId: string): ParagraphAddress | undefined;
    /** The paragraph whose node starts at `before`. */
    paragraphStartingAt(before: number): ParagraphAddress | undefined;
    nextParagraphInContainer(blockId: string): ParagraphAddress | undefined;
}
/** A session's projection pieces, reused by every projection of its stories. */
type StoryProjectionCaches = {
    /** The main story's converted blocks. */
    blocks: ProjectionBlockCache;
    /** Each paragraph's gaps, by its source and editor node. */
    inline: InlineProjectionCache;
    /** Each story's normalized list rendering, by block and the counters before it. */
    lists: ListNormalizationCache;
    /** Each paragraph's comment markers, by its source. */
    comments: CommentMarkerCache;
};
export declare const newStoryProjectionCaches: () => StoryProjectionCaches;
type ProjectStoryOptions = {
    document: Document;
    styles: DeepReadonly<StyleDefinitions> | null | undefined;
    story?: OpStory;
    /** What earlier projections converted, kept by its session. */
    caches?: StoryProjectionCaches;
    /** A projection of the story whose top-level blocks this one may keep. */
    previous?: CanonicalProjection;
    /**
     * Align each paragraph's source with its node when the paragraph is first
     * addressed, not now, unless it holds comments: for a session opening a
     * story, which addresses few of its paragraphs before an edit.
     */
    deferInline?: boolean;
};
declare const project: ({ document, styles, story, caches, previous, deferInline, }: ProjectStoryOptions) => Result<CanonicalProjection, CanonicalSessionError>;
/** Input intent, never projection-step adjacency, determines the journal partition. */
export type CanonicalInputSemantic = "typing" | "deleteBackward" | "deleteForward" | "paste" | "composition" | "replacement" | "structure";
export type CanonicalCommit = {
    transaction: Transaction;
    /** The operations the commit applies, as another actor would apply them. */
    ops: readonly DocumentOp[];
    document: Document;
    projection: CanonicalProjection;
    bodyProjection: CanonicalProjection;
    selection: CanonicalSelection;
    touched: TouchedBlocks;
    version: number;
    origin: CanonicalOrigin;
    /** What publishing does to the session's undo history. */
    history: CanonicalHistoryEffect;
    /** Revisions a content control lock held back; they stay pending. */
    lockHeld?: readonly number[];
    /** Publish only after every projection/plugin transaction has been accepted. */
    publish: () => Result<void, CanonicalSessionError>;
};
/** Metadata is descriptive; transaction identity and session version authorize mutations. */
export declare const isCanonicalProjectionTransaction: (transaction: Transaction, session: CanonicalSession) => boolean;
type PublishCanonicalProjectionOptions = {
    state: EditorState;
    commit: CanonicalCommit;
    session: CanonicalSession;
};
/** The model publishes only after PM and every plugin accept its exact projection. */
export declare const publishCanonicalProjection: ({ state, commit, session, }: PublishCanonicalProjectionOptions) => Err<never, CanonicalSessionError> | Ok<{
    state: EditorState;
    transactions: readonly Transaction[];
}, never>;
/**
 * How a session admits its own changes against content-control locks: as
 * edits, or, for the session a comparison writes, as a comparison
 * (`CANONICAL_ADMISSION`).
 */
export type CanonicalSessionAdmission = typeof CANONICAL_ADMISSION.edit | typeof CANONICAL_ADMISSION.comparison;
type StageableOperation = InsertBlocksOp | InsertContentOp | InsertTextOp;
type VerifiedOperation = {
    readonly document: ReadonlyDocument;
    readonly revisions: readonly number[];
    readonly folded: readonly number[];
};
type CanonicalSessionSeedOptions = {
    document: Document;
    projection: CanonicalProjection;
    styles: DeepReadonly<StyleDefinitions> | null | undefined;
    /** Stories the session reads in its own spelling, given back as read while unedited. */
    sourceRestores?: readonly CanonicalSourceRestore[];
    /** A fork patches the same package and starts with the source's unsaved edits. */
    saveSource?: CanonicalSession | undefined;
    caches: StoryProjectionCaches;
    idLease?: IdLease | undefined;
    newOpId?: (() => string) | undefined;
    mutationOps?: CanonicalMutationOps | null | undefined;
    lockAdmission?: CanonicalSessionAdmission | undefined;
};
/** How a session is created. */
export type CanonicalSessionOptions = {
    /**
     * The ids this author may mint, when several authors edit the document:
     * every new paragraph, revision, content-control and comment id comes from
     * it, and an edit introducing any other new id is refused. Without one the
     * session mints the lowest free ids.
     */
    idLease?: IdLease;
    /**
     * Mints the id of each local commit in the committed-batch feed. It must
     * never repeat for one author, across reloads too: an authority answers a
     * repeated id with its first outcome. Defaults to a random UUID.
     */
    newOpId?: () => string;
    mutationOps?: CanonicalMutationOps | null | undefined;
    /**
     * How the session's changes meet content-control locks. Defaults to an
     * edit; only the session a comparison writes is opened as a comparison.
     */
    lockAdmission?: CanonicalSessionAdmission;
};
type CanonicalReplaceTextInput = {
    from: number;
    to: number;
    text: string;
    story?: OpStory;
    time?: number;
} & ({
    semantic: "composition";
    compositionPhase?: "correction";
} | {
    semantic?: Exclude<CanonicalInputSemantic, "composition">;
    compositionPhase?: never;
});
/** A header, footer, footnote or endnote: a story with its own editor. */
export type CanonicalSecondaryStory = Exclude<OpStory, typeof OP_STORIES.MAIN>;
/** Immutable model authority with a journal staged independently of the PM view. */
declare class CanonicalSession {
    private currentDocument;
    private currentProjection;
    private readonly sourceBlockIds;
    private currentVersion;
    private saveTouched;
    /** Every paragraph an edit touched since the session opened, undo and redo included. */
    private readonly touchedSinceOpen;
    /** The document as the session opened it, which note parts are written against. */
    private readonly openedDocument;
    private saveStructure;
    /**
     * The package a save wrote, parsed, once it is the baseline later saves
     * patch against: `saveTouched` and `saveStructure` then count from its
     * version. Holding only the latest releases every earlier one.
     */
    private saveBaseline;
    /** A save whose package is being read to become the baseline. */
    private pendingSaveBaseline;
    private mutationOps;
    private intentIdAllocator;
    hasMutationOps(): boolean;
    attachMutationOps(ops: CanonicalMutationOps): void;
    private requireMutationOps;
    private allocateIntentIds;
    private mode;
    private readonly allocatedBlockIds;
    private nextBlockId;
    private leased;
    private readonly sourceOwners;
    private readonly storyProjections;
    private currentSelection;
    /**
     * The selection the editor of each header, footer or note last showed,
     * keyed by story. Its editor records it whenever it changes, an edit in the
     * story commits it, and every peer's edit moves it with the text, as the
     * body's selection moves.
     */
    private readonly storySelections;
    private readonly applied;
    private groupingBoundary;
    private lifecycle;
    private readonly undone;
    private readonly historyDropListeners;
    private readonly committedListeners;
    private readonly newOpId;
    private readonly styles;
    private readonly sourceRestores;
    /**
     * The ids of the paragraphs the session added to the stories it read in its
     * own form (a story's closing paragraph), which no package names: a reader
     * reports them as positional.
     */
    get sourceMintedParaIds(): ReadonlySet<string>;
    /** Notes the opened package held without a reference: content, kept on save. */
    private readonly heldUnreferencedNotes;
    /** Headers and footers a section of the opened package referenced. */
    private readonly referencedHeaderFootersAtOpen;
    /** {@link retiredHeaderFooters} of the document it was read from. */
    private retiredHeaderFootersCache;
    /** What earlier projections converted, reused by every later one. */
    private readonly caches;
    /** How this session's changes meet content-control locks. */
    readonly lockAdmission: CanonicalSessionAdmission;
    constructor({ document, projection, styles, sourceRestores, saveSource, caches, idLease, newOpId, mutationOps, lockAdmission, }: CanonicalSessionSeedOptions);
    /** Copy the live package and its save basis, with independent edit history. */
    fork(): Result<CanonicalSession, CanonicalSessionError>;
    /** Render only the committed comment projection while provisional IME blocks document snapshots. */
    getCommittedComments(): Comment[];
    /** Whether the session's edits apply directly or as suggestions. */
    get editingMode(): CanonicalSessionMode["type"];
    setMode(mode: CanonicalSessionMode): void;
    hasStyle(styleId: string): boolean;
    private advanceBlockId;
    private freshBlockId;
    /**
     * Paragraph identities for one prepared batch, one group per requested count;
     * none matches a live or retired identity and no two groups overlap. Nothing is
     * reserved until the batch applies, so a batch asks once for all its groups.
     */
    freshBlockIds(counts: readonly number[]): Result<string[][], CanonicalSessionError>;
    private intentMode;
    private intentNeedsIdentityIds;
    /** Record each paragraph among `blocks` as the owner of its id. */
    private rememberSources;
    get document(): ReadonlyDocument;
    /**
     * The `header:<rId>` and `footer:<rId>` parts a resolution retired: the
     * opened package referenced them and no section names them now. A save
     * drops them; a reader lists them no more.
     */
    retiredHeaderFooters(): ReadonlySet<string>;
    captureSaveSnapshot(): CanonicalSaveSnapshot;
    /**
     * The paragraphs an edit touched since the session opened whose content is
     * again what the opened document held, between the same neighbours: an
     * edit and its undo, or a change and its rejection, left them as they were.
     * A paragraph added or removed beside one is placed by it, so it stays a
     * change, and so does a note paragraph in `changedNotes`, whose note
     * changed around it.
     */
    private paragraphsRestoredSinceSource;
    /**
     * The note paragraphs touched since the save baseline, and those that
     * differ from the opened document among the ones touched since it opened:
     * a note an edit and its undo left as it was is no change. A paragraph the
     * edit left as it was still counts when its note changed around it (cells
     * merged, a row's or cell's revision), which no paragraph records.
     */
    private noteParagraphChanges;
    /**
     * Start making the package saved at `version` the baseline later saves
     * patch against. Edits from now on are counted from that version too, so
     * {@link completeSaveBaseline} can swap the counts without losing one.
     * Refused unless `version` is the current one.
     */
    beginSaveBaseline(version: number): boolean;
    /**
     * Make `saved`, the package written at `version` as parsed, the baseline:
     * later saves patch it and count changes from that version, and an undo
     * past it counts as a change like any other edit. Declined, keeping the
     * previous baseline and its counts, when a later save started, or when
     * `saved` does not hold the body paragraphs the session held at `version`
     * in the same order, or the same headers and footers.
     */
    completeSaveBaseline(version: number, saved: Document): boolean;
    get projection(): CanonicalProjection;
    /** The caret the last published edit returned, when the editor shows it at `position`. */
    private editCaretAt;
    get selection(): CanonicalSelection | null;
    /**
     * Record the selection the editor of a header, footer or note shows, so a
     * peer's edit to the story moves it with the text (`storySelection`). The
     * state must show the story's current projection.
     */
    recordStorySelection(state: EditorState, story: CanonicalSecondaryStory): Result<void, CanonicalSessionError>;
    /**
     * The selection the editor of `story` last recorded or committed, moved
     * over every peer's edit since; null before its editor recorded one.
     */
    storySelection(story: CanonicalSecondaryStory): CanonicalSelection | null;
    /** Every paragraph identity this session has read or minted, live or retired. */
    get reservedBlockIds(): ReadonlySet<string>;
    /** The ids this session may still mint, when it holds a lease. */
    get idLease(): IdLease | undefined;
    /**
     * Take the lease a room granted a session opened before it joined: from
     * then on every id it mints comes from the lease. Only an unedited session
     * without a lease takes one.
     */
    adoptIdLease(lease: IdLease): Result<void, CanonicalSessionError>;
    /** Add blocks the authority granted; ids this session already minted stay spent. */
    extendIdLease(lease: IdLease): Result<void, CanonicalSessionError>;
    get version(): number;
    get canUndo(): boolean;
    get canRedo(): boolean;
    get isComposing(): boolean;
    breakUndoGroup(): void;
    beginComposition(): Result<void, CanonicalSessionError>;
    endComposition(): void;
    private checkState;
    prepareReplace(state: EditorState, { from, to, text, story, semantic, compositionPhase, time, }: CanonicalReplaceTextInput): Result<CanonicalCommit, CanonicalSessionError>;
    /**
     * A structural edit over selected cells: each selected cell is cleared and
     * the edit happens at the start of the first, as the editor's own command
     * does over a cell selection. One commit, so one undo step.
     */
    prepareCellSelectionStructure(state: EditorState, structure: (at: TextPosition) => EditorIntent, { resourceOps, semantic, story, }?: {
        resourceOps?: readonly DocumentOp[];
        semantic?: CanonicalInputSemantic;
        /** The story whose editor holds the cell selection. */
        story?: OpStory;
    }): Result<CanonicalCommit, CanonicalSessionError>;
    prepareIntent(state: EditorState, intent: EditorIntent): Result<CanonicalCommit, CanonicalSessionError>;
    prepareIntents(state: EditorState, { intents, resourceOps, semantic, contentStory, }: {
        intents: readonly EditorIntent[];
        resourceOps?: readonly DocumentOp[];
        semantic?: CanonicalInputSemantic;
        /**
         * The story whose part the relationship ids of the content the intents
         * place were read in; the story each places it into when absent. A
         * move's content was read in the story it moves out of.
         */
        contentStory?: RelationshipStory;
    }): Result<CanonicalCommit, CanonicalSessionError>;
    prepareOps(state: EditorState, ops: readonly DocumentOp[], postSelection: CanonicalSelection, { contentStory, }?: {
        /**
         * The story whose part the relationship ids of the content the
         * operations place were read in; the story each places it into when
         * absent.
         */
        contentStory?: RelationshipStory;
    }): Result<CanonicalCommit, CanonicalSessionError>;
    /** Verify compiled insertions and stage only the chain this session applied. */
    beginVerifiedOperationStaging(access: symbol, admission: CanonicalAdmission): {
        apply: (before: Document, input: StageableOperation) => Result<VerifiedOperation, DocumentOpRefusal>;
        append: (view: VerifiedOperation) => boolean;
        prepare: (state: EditorState, postSelection: CanonicalSelection) => Result<CanonicalCommit, CanonicalSessionError>;
        /** Stage operations the compiler applied itself, under this admission. */
        prepareOps: (state: EditorState, compiled: readonly DocumentOp[], postSelection: CanonicalSelection) => Result<CanonicalCommit, CanonicalSessionError>;
    };
    private prepareJournalledOps;
    /**
     * Bring derived content (a host's derived fields) in line with the edit
     * just published: one commit that joins that edit's undo step, so undoing
     * the edit undoes both. Refused when no local edit is open.
     */
    prepareDerivedUpdate(state: EditorState, ops: readonly DocumentOp[]): Result<CanonicalCommit, CanonicalSessionError>;
    /** Split the paragraph at the selection of the editor showing `story`. */
    prepareSplit(state: EditorState, story?: OpStory): Result<CanonicalCommit, CanonicalSessionError>;
    /** Join the paragraph at the caret of the editor showing `story` with its neighbour. */
    prepareJoin(state: EditorState, direction: "backward" | "forward", story?: OpStory): Result<CanonicalCommit, CanonicalSessionError>;
    prepareResolve(state: EditorState, { revisionIds, resolution, before, }: {
        revisionIds: readonly number[];
        resolution: "accept" | "reject";
        /** Operations applied ahead of the resolution, in the same commit. */
        before?: readonly DocumentOp[];
    }): Result<CanonicalCommit, CanonicalSessionError>;
    /**
     * Accept or reject one pending suggestion. Rejecting it rejects its
     * revisions and removes the comments it proposes. Accepting it adopts its
     * revisions as ordinary tracked changes by `author`, keeping their ids, as
     * the editor does: the change then waits for review like any other. Its
     * comments stay as ordinary comments.
     *
     * With `story`, only the suggestion's part in that story resolves: its
     * revisions there and the comments it anchors there. Its records in other
     * stories stay pending, and resolve later the same way or whole.
     */
    prepareSuggestion(state: EditorState, { suggestionId, resolution, author, date, story: only, }: {
        suggestionId: string;
        resolution: "accept" | "reject";
        author: string;
        date: string;
        story?: OpStory;
    }): Result<CanonicalCommit, CanonicalSessionError>;
    projectStory(story: OpStory): Result<CanonicalProjection, CanonicalSessionError>;
    prepareOperations(state: EditorState, ops: readonly DocumentOp[]): Result<CanonicalCommit, CanonicalSessionError>;
    /**
     * A step rebased over a remote edit keeps its inverse's preconditions, so
     * it may no longer apply. Such a step is dropped with every step beneath
     * it, which were recorded on top of what it would have restored.
     */
    private rebasedStepApplies;
    /** Called with every history drop a remote edit causes; returns the unsubscribe. */
    onHistoryDrop(listener: (drop: CanonicalHistoryDrop) => void): () => void;
    /**
     * Called with every commit once it is published, after the editor and its
     * plugins accepted the projection and the session's history recorded it;
     * returns the unsubscribe. A collaboration binding sends exactly these.
     */
    onCommitted(listener: (batch: CanonicalCommittedBatch) => void): () => void;
    private reportHistoryDrop;
    /**
     * Stage another actor's sequenced edit through the same path as a local
     * one. `change` is what the optimistic client reported: its ops apply to
     * this session's document, already rebased over the pending local batches.
     * It journals no undo step and opens no undo group. The local undo and redo
     * steps are rebased over it; a step that no longer rebases is dropped with
     * every step beneath it and reported to `onHistoryDrop`, and a `replaced`
     * change drops them all. The selection moves by paragraph id and offset,
     * over a `replaced` change's `moves` when it has them. It waits while a composition is pending; any other refusal means this
     * session no longer follows the shared document.
     */
    prepareRemote(state: EditorState, change: ClientDocumentChange, story?: OpStory): Result<CanonicalCommit, CanonicalSessionError>;
    /** Both history stacks as they stand after `change`, top steps first rebased. */
    private rebasedHistory;
    prepareUndo(state: EditorState, story?: OpStory): Result<CanonicalCommit, CanonicalSessionError>;
    prepareRedo(state: EditorState, story?: OpStory): Result<CanonicalCommit, CanonicalSessionError>;
    private stage;
}
export type { CanonicalProjection, CanonicalSession };
/** Project one story, reusing what the caches kept when they are given. */
export { project as projectCanonicalStory };
export declare const createDeferredCanonicalSession: (document: ReadonlyDocument, styles?: DeepReadonly<StyleDefinitions> | null, options?: CanonicalSessionOptions) => Result<CanonicalSession, CanonicalSessionError>;
/**
 * {@link createCanonicalSession} on a document the caller hands over: no one
 * else writes its model again, so the session reads the model without a copy,
 * and never writes a document it reads. The package's bytes are the one part
 * a host may still hold and hand on, or transfer away, so the session keeps a
 * copy of them, with what the package registries keep for them.
 */
export declare const createDeferredCanonicalSessionTaking: (document: ReadonlyDocument, styles?: DeepReadonly<StyleDefinitions> | null, options?: CanonicalSessionOptions) => Result<CanonicalSession, CanonicalSessionError>;
export declare const isCanonicalJoinBoundary: (state: EditorState, direction: "backward" | "forward") => boolean;
/** Native character deletion consumes one whole visible grapheme. */
export declare const deletionRange: (state: EditorState, direction: "backward" | "forward") => Result<{
    from: number;
    to: number;
}, CanonicalSessionError>;
type MeasuredDeletionRangeOptions = {
    state: EditorState;
    measured: {
        from: number;
        to: number;
    };
    direction: "backward" | "forward";
};
/**
 * The deletion a browser measured (by word or by line) as the visible
 * characters its range covers whole, in the caret's paragraph: from the first
 * such character's start to the last one's end. Zero-width anchors at the
 * range's edges stay, as they do beside a plain character deletion; an inline
 * atom only partly covered stays; `null` when the range covers no visible
 * character. A group drawing's text box anchors, which the browser does not
 * show, belong to its picture: a deletion reaching back into them from the
 * caret takes the picture, and one forward from them, or over a selection
 * starting among them, starts past them.
 */
export declare const measuredDeletionRange: ({ state, measured, direction, }: MeasuredDeletionRangeOptions) => Result<{
    from: number;
    to: number;
} | null, CanonicalSessionError>;
export declare const createCanonicalSession: (document: ReadonlyDocument, styles?: DeepReadonly<StyleDefinitions> | null, options?: CanonicalSessionOptions) => Result<CanonicalSession, CanonicalSessionError>;
export declare const createCanonicalSessionTaking: (document: ReadonlyDocument, styles?: DeepReadonly<StyleDefinitions> | null, options?: CanonicalSessionOptions) => Result<CanonicalSession, CanonicalSessionError>;
