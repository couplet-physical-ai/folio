import type { EditorState } from "prosemirror-state";
import { type ParagraphAbsorption } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import type { FolioDocumentStoryHandle } from "./headless.js";
import type { FolioAIEditAppliedOperation, FolioAIEditApplyResult, FolioAIEditOperation, FolioAIEditSnapshot } from "./types.js";
export declare const FOLIO_PENDING_SUGGESTION_VERSION: 1;
/** A host-owned, JSON-serializable proposal. It is never written into the DOCX. */
export type FolioPendingSuggestionRecord = {
    version: typeof FOLIO_PENDING_SUGGESTION_VERSION;
    suggestionId: string;
    operation: FolioAIEditOperation;
    story: FolioDocumentStoryHandle;
    anchor: {
        blockId: string;
        paraId: string | null;
        originalTextHash: string;
        selectedTextHash?: string;
        startOffset?: number;
        endOffset?: number;
    };
    author: string;
    provenance: "suggested";
    sourceDocumentFingerprint: string;
    commentId?: number;
    /**
     * Set when the record no longer restages: a review resolution removed the
     * paragraph it names, and no paragraph a save holds keeps the suggestion's
     * words or place. The suggestion stays pending in this session; loading the
     * record reports it stale with this reason.
     */
    retired?: "anchorRemoved";
};
export type FolioPendingSuggestionStaleReason = "anchorRemoved" | "missingAnchor" | "ambiguousAnchor" | "textChanged" | "unsupportedVersion" | "documentChanged" | "invalidRecord" | "applyFailed";
export type FolioPendingSuggestionLoadResult = {
    status: "restaged";
    suggestionId: string;
} | {
    status: "stale";
    suggestionId: string | null;
    reason: FolioPendingSuggestionStaleReason;
};
type RecordAppliedOptions = {
    snapshot: FolioAIEditSnapshot;
    story: FolioDocumentStoryHandle;
    operations: readonly FolioAIEditOperation[];
    applied: readonly FolioAIEditAppliedOperation[];
    author: string;
    activeSuggestionIds: ReadonlySet<string>;
};
type ReplaceRestagedStoryOptions = {
    story: FolioDocumentStoryHandle;
    restaged: readonly {
        snapshot: FolioAIEditSnapshot;
        operation: FolioAIEditOperation;
        applied: FolioAIEditAppliedOperation;
        author: string;
    }[];
    activeSuggestionIds: ReadonlySet<string>;
};
type LoadPendingSuggestionsOptions = {
    records: readonly unknown[];
    snapshotForStory: (story: FolioDocumentStoryHandle) => FolioAIEditSnapshot | null;
    sourceSnapshotForStory: (story: FolioDocumentStoryHandle, commentIds: ReadonlySet<number>) => FolioAIEditSnapshot | null;
    apply: (record: FolioPendingSuggestionRecord, snapshot: FolioAIEditSnapshot) => FolioAIEditApplyResult;
    activeSuggestionIds: () => ReadonlySet<string>;
};
type PrepareAbsorptionOptions = {
    /** Absorbed paragraph id -> the paragraph that holds its content now. */
    survivors: ReadonlyMap<string, string>;
    activeSuggestionIds: ReadonlySet<string>;
    sourceSnapshotForStory: (story: FolioDocumentStoryHandle) => FolioAIEditSnapshot | null;
};
type AbsorptionStepOptions = {
    sourceSnapshotForStory: (story: FolioDocumentStoryHandle) => FolioAIEditSnapshot | null;
    /** The suggestions still live once the resolution publishes. */
    activeSuggestionIds: ReadonlySet<string>;
};
type AbsorptionStep = (options: AbsorptionStepOptions) => void;
type PlaceRemovedAnchorsOptions = {
    activeSuggestionIds: ReadonlySet<string>;
    stateForStory: (story: FolioDocumentStoryHandle) => EditorState | null;
    savedSource: (story: FolioDocumentStoryHandle) => FolioAIEditSnapshot | null;
    absorptionsForStory?: (story: FolioDocumentStoryHandle) => readonly ParagraphAbsorption[];
};
type ExportPendingSuggestionsOptions = {
    activeSuggestionIds: ReadonlySet<string>;
    stateForStory?: PlaceRemovedAnchorsOptions["stateForStory"];
    absorptionsForStory?: PlaceRemovedAnchorsOptions["absorptionsForStory"];
    snapshotForStory: (story: FolioDocumentStoryHandle, commentIds: ReadonlySet<number>) => FolioAIEditSnapshot | null;
};
/** The main story a save writes, with pending proposals and their comments removed. */
export declare const createPendingSuggestionSourceSnapshot: (document: Document, commentIds: ReadonlySet<number>) => FolioAIEditSnapshot;
/** Tracks only operations that successfully staged in `suggested` mode. */
export declare class FolioPendingSuggestionRegistry {
    private readonly records;
    private readonly sourceFingerprints;
    clear(): void;
    /** An independent registry holding the same records. */
    clone(): FolioPendingSuggestionRegistry;
    /** Every suggestion id a record names. */
    suggestionIds(): Set<string>;
    /**
     * Forget a story's records of suggestions resolved in that story alone.
     * Their records in other stories stay, and so does a record that is the
     * last one its suggestion has.
     */
    forgetStoryRecords({ story, suggestionIds, }: {
        story: FolioDocumentStoryHandle;
        suggestionIds: ReadonlySet<string>;
    }): void;
    /**
     * Anchor every live record whose paragraph is gone from its story, a
     * resolution or an edit having removed it, where a save keeps its
     * suggestion: a split at its own paragraph mark, text proposals over the
     * saved words their marks cover, and block insertions beside the
     * paragraphs they add ({@link placedRecord}). A record none of these
     * places is retired ({@link retiredRecord}): no record restages on a
     * removed or absorbed paragraph. Run after the change publishes.
     */
    placeRemovedAnchors({ activeSuggestionIds, stateForStory, savedSource, absorptionsForStory, }: PlaceRemovedAnchorsOptions): void;
    /**
     * Prepare re-anchoring for a resolution that absorbs paragraphs: a live
     * proposal anchored to an absorbed paragraph now lives in the survivor, so
     * its record must name the survivor, never the absorbed id; one anchored to
     * the survivor itself moves by the text absorbed before it. Call before the
     * resolution publishes, with snapshots of the story as it is; run the
     * returned step after, with snapshots as the resolution leaves it and the
     * suggestions still live then: a suggestion the same resolution ends (a
     * Reject All rejects proposals in the commit that absorbs their
     * paragraphs) has nothing to follow. `null` when no live record is
     * anchored to an absorbed paragraph.
     */
    prepareAbsorption({ survivors, activeSuggestionIds, sourceSnapshotForStory, }: PrepareAbsorptionOptions): AbsorptionStep | null;
    recordApplied({ snapshot, story, operations, applied, author, activeSuggestionIds, }: RecordAppliedOptions): void;
    /** Rebase records after ordinary revisions change their source story. */
    replaceRestagedStory({ story, restaged, activeSuggestionIds, }: ReplaceRestagedStoryOptions): void;
    exportPendingSuggestions({ activeSuggestionIds, snapshotForStory, stateForStory, absorptionsForStory, }: ExportPendingSuggestionsOptions): FolioPendingSuggestionRecord[];
    loadPendingSuggestions({ records, snapshotForStory, sourceSnapshotForStory, apply, activeSuggestionIds, }: LoadPendingSuggestionsOptions): FolioPendingSuggestionLoadResult[];
}
export {};
