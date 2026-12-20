/**
 * The transaction meta the paragraph change tracker reads, and the state it
 * keeps. Commands state what an edit did through these setters; only the
 * tracker plugin (`ParagraphChangeTrackerExtension`) reads them.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { EditorState, Plugin, PluginKey, Transaction } from "prosemirror-state";
import type { RemovedSectionReference, TrackedSectionEndpointRemoval } from "../internal/sectionEndpointResolution.js";
import type { SectionProperties } from "../types/document.js";
export declare const paragraphChangeTrackerKey: Readonly<{
    key: string;
    createKey: () => PluginKey<InternalParagraphChangeTrackerState>;
    owns: (plugin: Plugin<InternalParagraphChangeTrackerState>) => boolean;
    get: (state: EditorState) => Plugin<InternalParagraphChangeTrackerState> | undefined;
    getState: (state: EditorState) => InternalParagraphChangeTrackerState | undefined;
}>;
export declare const CLEAR_META = "clear";
export declare const IGNORE_META = "ignore";
export declare const STRUCTURAL_META = "structural";
export declare const CHANGED_PARAGRAPH_RANGES_META = "folioChangedParagraphRanges";
export declare const SECTION_ENDPOINT_REMOVAL_META = "folioSectionEndpointRemoval";
export type ChangedParagraphRangeBatch = {
    ranges: readonly {
        from: number;
        to: number;
    }[];
    mappingFrom: number;
    replacesStepMapAt?: number;
};
type ChangedParagraphRangesMeta = {
    type: "changed-paragraph-ranges";
    batches: readonly ChangedParagraphRangeBatch[];
};
export declare const isChangedParagraphRangesMeta: (value: unknown) => value is ChangedParagraphRangesMeta;
export declare const isTrackedSectionEndpointRemoval: (value: unknown) => value is TrackedSectionEndpointRemoval;
type TrackedSectionEndpointRemovalMeta = {
    type: "tracked-section-endpoint-removal-meta";
    authorization: TrackedSectionEndpointRemoval;
};
export declare const isTrackedSectionEndpointRemovalMeta: (value: unknown) => value is TrackedSectionEndpointRemovalMeta;
export type ParagraphChangeTrackerState = {
    /** Set of paraIds that were modified since last clear */
    changedParaIds: Set<string>;
    /** Whether paragraph order, membership, or block structure changed. */
    structuralChange: boolean;
    /** Whether edited paragraphs still lack IDs or source identity was unavailable. */
    hasUntrackedChanges: boolean;
    /** Paragraph count in the current tracked document. */
    paragraphCount: number;
    /** Cached section-endpoint count used to invalidate stale save authorization. */
    sectionEndpointCount: number;
    /** Exact endpoint owners and properties used to invalidate count-neutral changes. */
    sectionEndpointFingerprint: string;
    /** Exact tracked-resolution transition that may reduce the saved section count. */
    sectionEndpointRemoval: TrackedSectionEndpointRemoval | null;
};
export type InternalParagraphChangeTrackerState = ParagraphChangeTrackerState & {
    /** Edited paragraph positions retained across allocator-only transactions. */
    affectedParagraphPositions: Set<number>;
    /** Editing an already unidentified source paragraph cannot become selective. */
    hasUntrackedSourceChanges: boolean;
    blockStructureFingerprint: string;
    /** The section records themselves, by identity. */
    sectionRecords: ReadonlySet<SectionProperties>;
};
export declare const referencesOf: (records: readonly SectionProperties[]) => RemovedSectionReference[];
type MarkTrackedSectionEndpointRemovalOptions = {
    sourceDoc: PMNode;
    removedEndpointCount: number;
    removedReferences: readonly RemovedSectionReference[];
};
/** Record only a complete, internally consistent endpoint-removal transition. */
export declare function markTrackedSectionEndpointRemoval(tr: Transaction, { sourceDoc, removedEndpointCount, removedReferences, }: MarkTrackedSectionEndpointRemovalOptions): Transaction;
/**
 * Record that `tr` removed section breaks on purpose: a command whose job is
 * to remove the break (not to delete its paragraph mark, which the tracker
 * reads for itself). Only a plain removal is recorded, with the records it
 * restated to keep a following section's headers and footers (`restated`,
 * each new record mapped to the one it replaced); a transaction that adds or
 * replaces any other record is left as it is. A reference a restated record
 * still names is not removed.
 */
export declare function markSectionBreakRemoval(tr: Transaction, sourceDoc: PMNode, restated?: ReadonlyMap<SectionProperties, SectionProperties>): Transaction;
/**
 * Create a transaction that clears the change tracker
 */
export declare function clearTrackedChanges(state: EditorState): Transaction;
export declare function ignoreTrackedChanges(tr: Transaction): Transaction;
export declare function markStructuralChange(tr: Transaction): Transaction;
type MarkChangedParagraphRangesOptions = {
    ranges: readonly {
        from: number;
        to: number;
    }[];
    mappingFrom: number;
    replacesStepMapAt?: number;
};
/** Record mark-only paragraph changes whose replacement step has a granular map. */
export declare function markChangedParagraphRanges(tr: Transaction, batch: MarkChangedParagraphRangesOptions): Transaction;
export {};
